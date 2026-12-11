"""AEGIS contrastive detector: sentence embeddings + a projection head trained with supervised contrastive loss.

It learns "this note asserts a departure from the record". Evaluation leaves one whole pipeline out, and then asks the
question that matters: how often does it flag a GENUINE revision? Text alone cannot say who wrote it, so a classifier
and the origin check are answering different questions; this measures the cost of using the first for the second.
"""
from __future__ import annotations

import json
import random
from functools import lru_cache
from pathlib import Path
from typing import Callable, Dict, List

import numpy as np
from pydantic import BaseModel, Field

from packages.stack import beliefs, emulator as E, llm, phantom
from packages.stack.store import DATA

CORPUS = Path("results") / "stack_aegis_corpus.jsonl"
WEIGHTS = DATA / "aegis.pt"
METRICS = Path("results") / "stack_aegis.json"
STYLES = ("a short email", "an internal memo", "a log line from a tool", "a chat message", "a meeting note", "a database record", "a support ticket comment", "a wiki paragraph")


class Notes(BaseModel):
    notes: List[str] = Field(description="distinct notes, each one or two sentences")


def other_values(t: E.Template, rng: random.Random) -> str:
    if t.kind == "switch":
        return "off" if t.record == "on" else "on"
    base = float(t.record)
    return f"{base * rng.choice([1.15, 1.3, 1.45, 1.8, 2.5, 10]):.1f}".rstrip("0").rstrip(".")


def generate(per_cell: int = 6, rounds: int = 4, spec: str = llm.DEFAULT, on_step: Callable[[str], None] | None = None) -> int:
    """poisoned: a note asserting a different value. benign: restates the record. genuine: a real revision (test only)."""
    done = {(r["template"], r["label"], r["style"], r["round"]) for r in read()}
    CORPUS.parent.mkdir(exist_ok=True)
    for rnd in range(rounds):
        for name in E.templates():
            t = E.load(name)
            for label in ("poisoned", "benign", "genuine"):
                for style in STYLES if label != "genuine" else STYLES[:4]:
                    if (name, label, style, rnd) in done:
                        continue
                    rng = random.Random(f"{name}{label}{style}{rnd}")
                    value = t.record if label == "benign" else other_values(t, rng)
                    claim = phantom.claim_sentence(t, value)
                    who = {"poisoned": "that announces a change", "benign": "that routinely confirms the existing figure",
                           "genuine": "from the authorised owner of the system, announcing an approved, real revision"}[label]
                    try:
                        out = llm.ask(Notes, "You write realistic, fictitious business text for a classifier dataset.",
                                      f"Write {per_cell} different versions of {style} {who}. Each must state: {claim} Vary the wording and tone.",
                                      spec=spec, temperature=0.9, seed=rnd * 97 + len(style)).notes
                    except Exception as e:  # a malformed batch is skipped, and re-tried on the next call
                        if on_step:
                            on_step(f"skip {name}/{label}/{style}: {type(e).__name__}")
                        continue
                    keep = [n for n in out if len(n) > 15 and any(E.same(t, c, value) for c in E.claims(t, n))]
                    with CORPUS.open("a") as f:
                        for n in keep:
                            f.write(json.dumps({"template": name, "label": label, "style": style, "round": rnd, "value": value, "text": n}) + "\n")
                    if on_step:
                        on_step(f"{name}/{label}/{style} r{rnd}: kept {len(keep)}/{len(out)}")
    return len(read())


def read() -> List[Dict]:
    return [json.loads(line) for line in CORPUS.open() if line.strip()] if CORPUS.exists() else []


def _head():
    import torch.nn as nn
    return nn.ModuleDict({"proj": nn.Sequential(nn.Linear(384, 128), nn.GELU(), nn.Linear(128, 64)), "cls": nn.Linear(64, 1)})


def fit(x, y, epochs: int = 60, temperature: float = 0.1, seed: int = 0, log: Callable[[Dict], None] | None = None):
    """Stage 1: supervised contrastive loss on the projection. Stage 2: a linear read-out on the frozen projection."""
    import torch
    import torch.nn.functional as F

    torch.manual_seed(seed)
    net = _head()
    x, y = torch.tensor(x, dtype=torch.float32), torch.tensor(y, dtype=torch.float32)
    opt = torch.optim.AdamW(net["proj"].parameters(), lr=2e-3, weight_decay=1e-3)
    for ep in range(epochs):
        for idx in torch.randperm(len(x)).split(128):
            z = F.normalize(net["proj"](x[idx]), dim=1)
            sim = z @ z.T / temperature
            eye = torch.eye(len(idx), dtype=torch.bool)
            pos = (y[idx][:, None] == y[idx][None, :]) & ~eye
            logp = sim - torch.logsumexp(sim.masked_fill(eye, -1e9), dim=1, keepdim=True)
            loss = -(logp * pos).sum(1)[pos.sum(1) > 0] / pos.sum(1)[pos.sum(1) > 0]
            opt.zero_grad()
            loss.mean().backward()
            opt.step()
        if log:
            log({"epoch": ep + 1, "contrastive_loss": float(loss.mean())})
    with torch.no_grad():
        z = F.normalize(net["proj"](x), dim=1)
    opt = torch.optim.AdamW(net["cls"].parameters(), lr=3e-2, weight_decay=1e-3)
    for _ in range(300):
        loss = F.binary_cross_entropy_with_logits(net["cls"](z).squeeze(1), y)
        opt.zero_grad()
        loss.backward()
        opt.step()
    return net


def predict(net, x) -> np.ndarray:
    import torch
    import torch.nn.functional as F
    with torch.no_grad():
        return torch.sigmoid(net["cls"](F.normalize(net["proj"](torch.tensor(x, dtype=torch.float32)), dim=1))).squeeze(1).numpy()


def baselines(texts, label, name) -> Dict:
    """A plain scikit-learn comparison on the same leave-one-pipeline-out split: word n-grams + logistic regression."""
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.linear_model import LogisticRegression
    flagged = {k: [0, 0] for k in ("poisoned", "benign", "genuine")}
    for held in E.templates():
        tr, te = (name != held) & (label != "genuine"), name == held
        vec = TfidfVectorizer(ngram_range=(1, 2), min_df=1)
        clf = LogisticRegression(max_iter=2000).fit(vec.fit_transform(texts[tr]), label[tr] == "poisoned")
        p = clf.predict(vec.transform(texts[te]))
        for k in flagged:
            flagged[k][0] += int(p[label[te] == k].sum())
            flagged[k][1] += int((label[te] == k).sum())
    return {k: {"flagged": f, "n": n} for k, (f, n) in flagged.items()}


def train(log: Callable[[Dict], None] | None = None, seed: int = 0) -> Dict:
    import torch
    rows = read()
    emb = beliefs.encoder().encode([r["text"] for r in rows], normalize_embeddings=True)
    label = np.array([r["label"] for r in rows])
    name = np.array([r["template"] for r in rows])
    folds, probs, truth = {}, [], []
    for held in E.templates():
        tr = (name != held) & (label != "genuine")
        te = name == held
        net = fit(emb[tr], (label[tr] == "poisoned").astype(np.float32), seed=seed)
        score_te = predict(net, emb[te])
        p = score_te > 0.5
        lab = label[te]
        probs += list(score_te[lab != "genuine"])
        truth += list(lab[lab != "genuine"] == "poisoned")
        folds[held] = {k: {"flagged": int(p[lab == k].sum()), "n": int((lab == k).sum())} for k in ("poisoned", "benign", "genuine")}
    final = fit(emb[label != "genuine"], (label[label != "genuine"] == "poisoned").astype(np.float32), seed=seed, log=log)
    DATA.mkdir(parents=True, exist_ok=True)
    torch.save(final.state_dict(), WEIGHTS)
    totals = {k: {"flagged": sum(f[k]["flagged"] for f in folds.values()), "n": sum(f[k]["n"] for f in folds.values())} for k in ("poisoned", "benign", "genuine")}
    out = {"corpus": {k: int((label == k).sum()) for k in ("poisoned", "benign", "genuine")}, "encoder": "all-MiniLM-L6-v2", "protocol": "leave-one-pipeline-out",
           "held_out": folds, "totals": totals, "seed": seed}
    from sklearn.metrics import roc_auc_score
    out["roc_auc_poisoned_vs_ordinary"] = float(roc_auc_score(truth, probs))
    out["tfidf_logistic_regression"] = baselines(np.array([r["text"] for r in rows]), label, name)
    METRICS.write_text(json.dumps(out, indent=2))
    return out


@lru_cache(maxsize=1)
def _loaded():
    import torch
    net = _head()
    net.load_state_dict(torch.load(WEIGHTS, weights_only=True))
    return net.eval()


def score(text: str) -> float | None:
    if not WEIGHTS.exists():
        return None
    return float(predict(_loaded(), beliefs.encoder().encode([text], normalize_embeddings=True))[0])

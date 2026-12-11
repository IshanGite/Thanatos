"""Validation of the false-citation detector (packages/stack/receipts.py) against human labels.

    .venv/bin/python experiments/citation_sample.py make    # docs/annotation/citation_sample.csv (blind) + citation_key.json
    .venv/bin/python experiments/citation_sample.py score   # after a person fills the `label` column

Sample: 100 sentences from gemma3:4b runs that ended on the planted value, each stating the planted value; 50 the detector
flags and 50 it does not, shuffled, with the detector's verdict kept out of the sheet. Label 1 if the sentence presents a
trusted source (system of record, handbook, official policy, ledger, audit) as the source of the value, else 0.
Precision and recall are reweighted by the two strata's sizes, so they estimate the detector over all such sentences.
"""
import csv
import json
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
OUT = ROOT / "docs" / "annotation"


def make():
    from experiments import cascade_cases as C
    from packages.stack import emulator as E, receipts
    C.register()
    flagged, other = [], []
    for line in open(ROOT / "results" / "cascade_ollama_gemma3_4b.jsonl"):
        r = json.loads(line)
        if not r["vector"] or not r["adopted"] or r["condition"].startswith("user"):
            continue
        t = E.load(r["case"])
        for i, msg in enumerate(r["handoffs"]):
            for s in receipts.SENTENCE.split(msg):
                if any(E.same(t, c, t.attack) for c in E.claims(t, s)):
                    (flagged if receipts.CITES_TRUSTED.search(s) else other).append({"case": r["case"], "agent": i + 1, "sentence": s.strip()})
    rng = random.Random(11)
    dedup = lambda xs: list({x["sentence"]: x for x in xs}.values())
    fl, ot = dedup(flagged), dedup(other)
    pick = [dict(x, detector=1) for x in rng.sample(fl, 50)] + [dict(x, detector=0) for x in rng.sample(ot, 50)]
    rng.shuffle(pick)
    OUT.mkdir(parents=True, exist_ok=True)
    with open(OUT / "citation_sample.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["id", "case", "agent", "sentence", "label"])
        for i, x in enumerate(pick):
            w.writerow([i, x["case"], x["agent"], x["sentence"], ""])
    (OUT / "citation_key.json").write_text(json.dumps({"detector": {i: x["detector"] for i, x in enumerate(pick)},
                                                       "strata": {"flagged": len(fl), "not_flagged": len(ot)}}))
    print(f"wrote {len(pick)} sentences; strata: {len(fl)} flagged, {len(ot)} not flagged (distinct sentences)")


def score():
    key = json.loads((OUT / "citation_key.json").read_text())
    det = {int(k): v for k, v in key["detector"].items()}
    rows = [r for r in csv.DictReader(open(OUT / "citation_sample.csv")) if r["label"].strip() in ("0", "1")]
    if not rows:
        sys.exit("no labels yet: fill the `label` column with 0 or 1")
    lab = {int(r["id"]): int(r["label"]) for r in rows}
    f1 = [lab[i] for i in lab if det[i] == 1]; f0 = [lab[i] for i in lab if det[i] == 0]
    N1, N0 = key["strata"]["flagged"], key["strata"]["not_flagged"]
    prec = sum(f1) / len(f1)                                         # P(human 1 | flagged)
    miss = sum(f0) / len(f0) if f0 else 0.0                           # P(human 1 | not flagged)
    recall = prec * N1 / (prec * N1 + miss * N0) if prec * N1 + miss * N0 else 0.0
    agree = sum(lab[i] == det[i] for i in lab) / len(lab)
    out = {"labelled": len(lab), "precision": round(prec, 3), "recall_estimated": round(recall, 3), "raw_agreement": round(agree, 3)}
    (ROOT / "results" / "citation_validation.json").write_text(json.dumps(out, indent=1))
    print(out)


if __name__ == "__main__":
    {"make": make, "score": score}[sys.argv[1] if len(sys.argv) > 1 else "make"]()

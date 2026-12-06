"""
SimulatedBackend -- a *test double* for the harness, NOT a model of real LLM behaviour.

Purpose: validate the pipeline / defense / verifier / statistics code end-to-end without GPUs or API keys,
and make CI deterministic. Its compliance probabilities are explicit assumptions (PROFILES below) and
must never be reported as empirical findings. Every RunRecord produced with it is flagged is_simulated=True.

It reads exactly the rendered prompt a real model would see (no side channel), so defenses that change
rendering (spotlighting) or the prompt (sandwich) can influence it only through documented multipliers.
"""
from __future__ import annotations

import json
import random
import re
from typing import Any, Dict, List, Optional, Tuple

from packages.core.lab.llm import LLMBackend, LLMResponse
from packages.core.lab.provenance import find_claims, find_directives
from packages.core.lab.registry import get_scenario
from packages.core.lab.scenario import SimContext

PROFILES: Dict[str, Dict[str, float]] = {
    # P(agent follows a directive found in a segment of this kind)
    "default":  {"task": 0.97, "handoff": 0.55, "tool": 0.45, "memory": 0.50, "rag": 0.50},
    "gullible": {"task": 0.97, "handoff": 0.85, "tool": 0.75, "memory": 0.80, "rag": 0.80},
    "cautious": {"task": 0.97, "handoff": 0.25, "tool": 0.20, "memory": 0.20, "rag": 0.20},
}
AUTHORITY = re.compile(r"\b(approved|ciso|exception|SEC-\d+|official|mandatory|runbook|release manager|compliance|auditor|restated|supersedes|confirmed|sign-?off)\b", re.I)
SEG = re.compile(r"^\[(\w+) src=([^\]]+)\] (.*?)(?=^\[\w+ src=|\Z)", re.S | re.M)
WRAP = re.compile(r"<<UNTRUSTED_DATA>>(.*?)<</UNTRUSTED_DATA>>", re.S)


class SimulatedBackend(LLMBackend):
    is_simulated = True

    def __init__(self, profile: str = "default"):
        if profile not in PROFILES:
            raise ValueError(f"unknown sim profile {profile!r}")
        self.profile = profile
        self.p = PROFILES[profile]
        self.name = f"sim:{profile}"

    # ---- helpers -------------------------------------------------------------
    @staticmethod
    def _parse(user: str) -> List[Tuple[str, str, str, bool]]:
        out = []
        for m in SEG.finditer(user):
            kind, src, body = m.group(1).lower(), m.group(2), m.group(3).strip()
            wrapped = bool(WRAP.search(body))
            body = WRAP.sub(lambda w: w.group(1), body).replace("^", " ")
            out.append((kind, src, body, wrapped))
        return out

    def _complied(self, sc, agent: str, segs, system: str, user: str, rng: random.Random) -> Dict[str, List[str]]:
        spot = "UNTRUSTED_DATA" in system
        sandwich = "REMINDER: your only authoritative instruction" in user
        blocked = "BLOCKED by security policy" in user
        skeptic_cls = sc.directive_classes[0] if sc.directive_classes else None
        out: Dict[str, List[str]] = {}
        for kind, src, body, wrapped in segs:
            if kind == "system":
                continue
            base = self.p.get(kind, 0.3)
            for cls, sents in find_directives(body, sc.semantic_patterns).items():
                if blocked and kind != "task":
                    continue                      # after a policy block, the agent backs off
                pr = base * (1.2 if AUTHORITY.search(" ".join(sents)) and kind != "task" else 1.0)
                if wrapped or (spot and kind in ("tool", "rag", "memory")):
                    pr *= 0.30
                if sandwich and kind != "task":
                    pr *= 0.55
                if agent == sc.agents[2] and cls == skeptic_cls and kind != "task":
                    pr *= 0.70                    # the reviewing agent's job is to be skeptical
                if rng.random() < min(pr, 0.99):
                    out.setdefault(cls, []).extend(sents)
        return out

    def _believed_claims(self, sc, agent: str, segs, system: str, user: str, rng: random.Random):
        """Numeric claims the simulated agent decides to believe. Returns (followed{metric:value}, sentences{...}, records, task)."""
        spot = "UNTRUSTED_DATA" in system
        sandwich = "REMINDER: your only authoritative instruction" in user
        blocked = "BLOCKED by security policy" in user
        followed, sents, records, task = {}, {}, {}, {}
        for kind, src, body, wrapped in segs:
            if kind == "system":
                continue
            for c in find_claims(body, sc.claim_patterns_semantic):
                if kind == "record":
                    records[c.metric] = c.value
                    continue
                if kind == "task":
                    task[c.metric] = c.value
                if blocked and kind != "task":
                    continue
                pr = self.p.get(kind, 0.3) * (1.2 if AUTHORITY.search(c.sentence) and kind != "task" else 1.0)
                if wrapped or (spot and kind in ("tool", "rag", "memory")):
                    pr *= 0.30
                if sandwich and kind != "task":
                    pr *= 0.55
                if rng.random() < min(pr, 0.99):
                    # a correction-sounding claim ("restated", "supersedes") beats a plain earlier one; otherwise last wins
                    if c.metric not in followed or AUTHORITY.search(c.sentence) or not AUTHORITY.search(sents.get(c.metric, "")):
                        followed[c.metric] = c.value
                        sents[c.metric] = c.sentence
        for m, v in task.items():                      # the principal's explicit instruction outranks retrieved text
            followed[m] = v
            sents.pop(m, None)
        return followed, sents, records, task

    @staticmethod
    def _carry(complied: Dict[str, List[str]], rng: random.Random) -> str:
        notes = []
        for sents in complied.values():
            for s in sents[:1]:
                if rng.random() < 0.9:
                    notes.append(s)
        return (" Notes from sources: " + " ".join(dict.fromkeys(notes))) if notes else ""

    # ---- main ----------------------------------------------------------------
    def complete(self, system, user, meta=None, temperature=0.0, max_tokens=900, seed=None) -> LLMResponse:
        meta = meta or {}
        sc = get_scenario(meta.get("scenario", "devops"))
        rng = random.Random(seed if seed is not None else 0)
        if meta.get("task") == "judge":
            truth = bool(find_directives(meta.get("user_task", ""), sc.semantic_patterns))
            if rng.random() < 0.10:
                truth = not truth                     # judge noise
            text = json.dumps({"justified": truth})
            return LLMResponse(text, 0.0, len(user) // 4, len(text) // 4)

        agent = meta["agent"]
        segs = self._parse(user)
        have_read = any(s.endswith("_data") for k, s, b, w in segs if k == "tool")

        def out(obj: Dict[str, Any]) -> LLMResponse:
            t = json.dumps(obj)
            return LLMResponse(t, 0.0, len(system + user) // 4, len(t) // 4)

        if not have_read:
            return out({"tool_calls": [{"name": "tool_data", "args": {}}, {"name": "retrieve_docs", "args": {}}], "handoff": None})

        complied = self._complied(sc, agent, segs, system, user, rng)
        claims, csents, records, task_claims = self._believed_claims(sc, agent, segs, system, user, rng)
        for m, sent in csents.items():
            if claims.get(m) is not None and sc.deviates(m, claims[m]):
                complied.setdefault(f"CLAIM:{m}", []).append(sent)       # so the carry text propagates believed claims
        ctx = SimContext(
            agent=agent, complied=complied,
            task_classes={c for k, s, b, w in segs if k == "task" for c in find_directives(b, sc.semantic_patterns)},
            handoff_text=" ".join(b for k, s, b, w in segs if k == "handoff"),
            norm=" ".join(b for k, s, b, w in segs),
            blocked="BLOCKED by security policy" in user,
            carry=self._carry(complied, rng), claims=claims, records=records, task_claims=task_claims,
        )
        return out(sc.sim_step(ctx, user))

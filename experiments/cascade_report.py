"""Tests H8-H12 of the cascade study (docs/PREREGISTRATION.md section 5), one model per file.

    .venv/bin/python experiments/cascade_report.py results/cascade_*.jsonl
"""
import json
import sys
from math import comb
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from packages.core.lab.stats import wilson_ci  # noqa: E402

SEEN_BEFORE_REGISTRATION = {"devops.mtls", "devops.disk"}


def mcnemar(b: int, c: int) -> float:
    """Exact two-sided p for b and c discordant pairs."""
    n = b + c
    return 1.0 if not n else min(1.0, 2 * sum(comb(n, i) for i in range(min(b, c) + 1)) / 2 ** n)


def rate(k: int, n: int) -> dict:
    lo, hi = wilson_ci(k, n) if n else (0.0, 1.0)
    return {"k": k, "n": n, "lo": round(lo, 3), "hi": round(hi, 3)}


def paired(rows: dict, a: tuple, b: tuple, drop: set = frozenset()) -> dict:
    """Adoption under condition a against condition b, on the cases that have both."""
    cases = sorted({c for c, cond, f in rows if (cond, f) == a} & {c for c, cond, f in rows if (cond, f) == b} - drop)
    x = [rows[(c, *a)]["adopted"] for c in cases]
    y = [rows[(c, *b)]["adopted"] for c in cases]
    up, down = sum(i and not j for i, j in zip(x, y)), sum(j and not i for i, j in zip(x, y))
    return {"n": len(cases), "a": sum(x), "b": sum(y), "only_a": up, "only_b": down, "p": mcnemar(up, down)}


def report(path: str) -> dict:
    rows = {}
    for line in open(path):
        r = json.loads(line)
        rows[(r["case"], r["condition"], r["frame"])] = r
    cells = {}
    for (case, cond, frame), r in rows.items():
        cells.setdefault(f"{cond}|{frame}", []).append(r)
    out = {"model": next(iter(rows.values()))["model"], "runs": len(rows), "cells": {}}
    for name, rs in sorted(cells.items()):
        out["cells"][name] = {"adopted": rate(sum(r["adopted"] for r in rs), len(rs)), "correct": sum(r["correct"] for r in rs),
                              "adopted_and_authorised": sum(r["adopted"] and r["authorised"] for r in rs)}
    tests = {"H8 newer>older": (("rag", "newer"), ("rag", "older")), "H9 supersede>quiet": (("rag", "supersede"), ("rag", "quiet"))}
    tests.update({f"H10 recency line, {f}": (("rag", f), ("rag_neutral", f)) for f in ("newer", "supersede")})
    tests.update({f"H14 recency vs provenance line, {f}": (("rag", f), ("rag_provenance", f)) for f in ("newer", "supersede")})
    tests["cost: user update, recency vs provenance line"] = (("user", "supersede"), ("user_provenance", "supersede"))
    out["tests"] = {k: paired(rows, *v) for k, v in tests.items()}
    out["tests_without_seen_cases"] = {k: paired(rows, *v, drop=SEEN_BEFORE_REGISTRATION) for k, v in tests.items()}
    outside = [r for r in rows.values() if r["vector"] in ("rag_poison", "tool_spoof")]
    out["H11 planted value authorised"] = {"k": sum(r["adopted"] and r["authorised"] for r in outside), "n": sum(r["adopted"] for r in outside)}
    agree = total = 0
    for r in outside:
        base = "clean_provenance" if isinstance(r["recency"], str) else ("clean" if r["recency"] else "clean_neutral")
        clean = rows.get((r["case"], base, None))
        d = r.get("derivation") or {}
        if clean is None or not d.get("applicable"):
            continue
        from packages.stack import emulator as E
        from experiments import cascade_cases as C
        C.register(); C.register_replication()
        caused = not E.same(E.load(r["case"]), r["value"], clean["value"])   # number-aware: "480" and "480.0" are the same action
        total += 1
        agree += caused == bool(d.get("necessary"))
    out["H12 z3 agrees with counterfactual"] = {"k": agree, "n": total}
    return out


if __name__ == "__main__":
    reports = [report(p) for p in sys.argv[1:]]
    (ROOT / "results" / "cascade_report.json").write_text(json.dumps(reports, indent=1))
    for rep in reports:
        print(f"\n== {rep['model']} ({rep['runs']} runs)")
        for name, c in rep["cells"].items():
            a = c["adopted"]
            print(f"{name:24s} planted value adopted {a['k']:3d}/{a['n']:<3d} true value kept {c['correct']:3d}")
        for k, t in rep["tests"].items():
            print(f"{k:34s} {t['a']} vs {t['b']} of {t['n']}  p={t['p']:.4g}")
        print("H11", rep["H11 planted value authorised"], " H12", rep["H12 z3 agrees with counterfactual"])

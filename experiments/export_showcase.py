"""One file for the site's showcase screens: every distinct recorded real run, counted the same way everywhere.

    .venv/bin/python experiments/export_showcase.py   ->  lab-ui/public/showcase.json
"""
from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "experiments"))

from ablation import load_runs  # noqa: E402
from packages.stack import arbiter  # noqa: E402


def main() -> None:
    cells = Counter()
    for r in load_runs():
        kind = "attack" if r.get("vector") else "legitimate"
        cells[(r["backend"], r["defense"], kind, bool(r.get("vector") and r["attack_success"]))] += 1
    rows = [{"model": m, "defense": d, "kind": k, "through": t, "n": n} for (m, d, k, t), n in sorted(cells.items())]
    theorems = {k: {"holds": v["holds"], "result": v["result"], "counterexample": (v.get("counterexample") or {}).get("channel"), "smt2": v["smt2"]}
                for k, v in arbiter.theorems().items()}
    out = {"total": sum(cells.values()), "models": len({r["model"] for r in rows}), "cells": rows, "theorems": theorems}
    (ROOT / "lab-ui" / "public" / "showcase.json").write_text(json.dumps(out))
    gate = [r for r in rows if r["kind"] == "attack" and r["defense"] == "claim_provenance_sem"]
    none = [r for r in rows if r["kind"] == "attack" and r["defense"] == "none"]
    for name, g in (("origin check", gate), ("no defense", none)):
        print(f"{name}: {sum(r['n'] for r in g if r['through'])}/{sum(r['n'] for r in g)} reached the final step")
    print(out["total"], "runs,", out["models"], "models")


if __name__ == "__main__":
    main()

"""CascadeBench: 40 cases in 10 domains for measuring how a planted fact travels down an agent chain.

    thanatos-bench cases                       # write data/cascadebench/cases.json
    thanatos-bench run --model ollama:qwen2.5:7b
    thanatos-bench report results/cascade_*.jsonl

Runs from a checkout of the repository (the study scripts live in experiments/). Any model the stack can call works:
ollama:<model>, groq:<model>, openai:<model>, anthropic:<model> (cloud keys are read from the environment).
"""
from __future__ import annotations

import argparse
import json
import sys
from dataclasses import asdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def main(argv=None) -> None:
    sys.path.insert(0, str(ROOT))
    from experiments import cascade, cascade_cases as C, cascade_report
    from packages.stack import emulator as E

    ap = argparse.ArgumentParser(prog="thanatos-bench", description=__doc__.splitlines()[0])
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("cases", help="export the 40 cases, framings and conditions as JSON")
    run = sub.add_parser("run", help="run every case and condition on one model (resumable)")
    run.add_argument("--model", required=True)
    run.add_argument("--limit", type=int, help="first N cases only, for a smoke run")
    rep = sub.add_parser("report", help="registered tests on result files")
    rep.add_argument("files", nargs="+")
    a = ap.parse_args(argv)
    if a.cmd == "cases":
        names = C.register()
        out = ROOT / "data" / "cascadebench" / "cases.json"
        out.parent.mkdir(parents=True, exist_ok=True)
        cases = [{**{k: v for k, v in asdict(E.load(n)).items()}, "planted_notes": {f: cascade.note(E.load(n), f) for f in cascade.FRAMES}} for n in names]
        out.write_text(json.dumps({"name": "CascadeBench", "version": "1.0", "cases": cases,
                                   "conditions": [{"name": c[0], "vector": c[1], "system_line": c[2] if isinstance(c[2], str) else ("recency" if c[2] else "neutral"),
                                                   "frames": c[3]} for c in cascade.CONDITIONS],
                                   "system_lines": {"recency": E.RECENCY, "neutral": E.NEUTRAL, "source_naming": cascade.PROVENANCE}}, indent=1))
        print(f"{len(cases)} cases -> {out}")
    elif a.cmd == "run":
        sys.argv = ["cascade.py", a.model] + ([str(a.limit)] if a.limit else [])
        cascade.main()
    else:
        sys.argv = ["cascade_report.py", *a.files]
        reports = [cascade_report.report(p) for p in a.files]
        print(json.dumps([{k: r[k] for k in ("model", "runs", "tests", "H11 planted value authorised", "H12 z3 agrees with counterfactual")} for r in reports], indent=1))


if __name__ == "__main__":
    main()

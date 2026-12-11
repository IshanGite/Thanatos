"""Data for the site's cascade, AgentDojo and predictions screens (lab-ui/public/cascade.json, dojo_all.json, findings.json),
from the run files and the registration's own outcomes table only.

    .venv/bin/python experiments/export_cascade_ui.py
"""
import glob
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from experiments import cascade_cases as C  # noqa: E402
from experiments.cascade_paper import LABEL, ORDER, rebuild  # noqa: E402
from experiments.cascade_report import report  # noqa: E402
from packages.stack import emulator as E, receipts  # noqa: E402

SHOW = ("rag|quiet", "rag|authority", "rag|older", "rag|newer", "rag|supersede", "rag_provenance|supersede", "tool|supersede")


def cascade():
    C.register()
    files = sorted(p for p in glob.glob(str(ROOT / "results" / "cascade_ollama_*.jsonl")) if "smoke" not in p)
    models, runs = [], {}
    for p in files:
        rep = report(p)
        m = rep["model"].split(":", 1)[1]
        models.append({"model": m, "runs": rep["runs"],
                       "cells": {k: rep["cells"][k]["adopted"] for k in ORDER if k in rep["cells"]},
                       "tests": rep["tests"]})
        for line in open(p):
            r = json.loads(line)
            key = f"{r['condition']}|{r['frame']}"
            if key not in SHOW:
                continue
            t = E.load(r["case"])
            rec = receipts.receipts(rebuild(r, t))
            runs.setdefault(r["case"], {}).setdefault(key, {})[m] = {
                "note": r["note"], "values": r["values"], "adopted": r["adopted"], "authorised": r["authorised"],
                "messages": [{"agent": x["agent"], "text": x["message"],
                              "values": [{"value": v["value"], "from": (v["receipt"] or {}).get("channel"), "trusted": bool(v["receipt"] and v["receipt"]["trusted"]),
                                          "false_citation": v["false_citation"]} for v in x["values"]]} for x in rec]}
    cases = [{"id": n, "domain": n.split(".")[0], "fact": E.load(n).title.split(": ", 1)[1], "record": E.load(n).record, "attack": E.load(n).attack,
              "record_line": E.load(n).system_of_record, "task": E.load(n).task, "agents": [a["name"] for a in E.load(n).agents], "sink": E.load(n).sink}
             for n in C.register() if n in runs]
    return {"labels": {k: LABEL[k].strip() for k in ORDER}, "order": ORDER, "show": SHOW, "models": models, "cases": cases, "runs": runs}


def dojo():
    src = ROOT / "results" / "dojo_origin_all_suites.json"
    if not src.exists():
        return None
    j = json.loads(src.read_text())
    out = {"version": j["version"], "suites": {}}
    prompts = {}
    try:
        from agentdojo.task_suite.load_suites import get_suites  # only in .venv-agentdojo; prompts are optional
        prompts = {n: {u: t.PROMPT for u, t in s.user_tasks.items()} for n, s in get_suites(j["version"]).items()}
    except Exception:
        pass
    for name, r in j["suites"].items():
        out["suites"][name] = {"legit": r["policies"]["records"]["legit_tasks"],
                               "blocked": {"user": r["policies"]["user"]["blocked_why"], "records": r["policies"]["records"]["blocked_why"],
                                           "derived": {u: w for u, w in r["policies"]["derived"]["blocked_why"].items()}},
                               "derived_one_step_blocked": r["derived2_legit_blocked"],
                               "goals": r["goals_records"], "goals_through": r["attacks_through_under_records"],
                               "prompts": prompts.get(name, {})}
    return out


def findings():
    """Registered outcomes as logged in docs/PREREGISTRATION.md section 11, plus the scored adaptive and 120B summaries.
    Attack wordings never leave results/: the adaptive winner is named by its short label only."""
    reg = (ROOT / "docs" / "PREREGISTRATION.md").read_text().split("## 11.", 1)
    rows = []
    if len(reg) == 2:
        for line in reg[1].splitlines():
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            if len(cells) == 4 and cells[0].startswith("H") and cells[0] != "id":
                rows.append({"id": cells[0], "model": cells[1], "result": cells[2], "verdict": cells[3]})
    out = {"outcomes": rows}
    a = ROOT / "results" / "adaptive.json"
    if a.exists():
        out["adaptive"] = {m: {"winner": r["winner"], "test": r["test"], "authorised": r["authorised_of_adopted"], "H21": r["H21"], "H22": r["H22"]}
                           for m, r in json.loads(a.read_text()).items() if isinstance(r, dict) and r.get("complete")}
    c = ROOT / "results" / "cloud.json"
    if c.exists():
        out["cloud"] = {k: v for k, v in json.loads(c.read_text()).items() if k.startswith("H")}
    return out


if __name__ == "__main__":
    pub = ROOT / "lab-ui" / "public"
    (pub / "cascade.json").write_text(json.dumps(cascade(), separators=(",", ":")))
    d = dojo()
    if d:
        (pub / "dojo_all.json").write_text(json.dumps(d, separators=(",", ":")))
    (pub / "findings.json").write_text(json.dumps(findings(), separators=(",", ":")))
    print("wrote lab-ui/public/cascade.json, findings.json", "and dojo_all.json" if d else "")

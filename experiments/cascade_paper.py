"""Every number of the cascade study, as Markdown for the paper writer (docs/CASCADE_RESULTS.md) and LaTeX tables
(docs/paper/cascade_tables.tex). Regenerate after any run; never type numbers by hand.

    .venv/bin/python experiments/cascade_paper.py
"""
import glob
import json
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from experiments.cascade_report import SEEN_BEFORE_REGISTRATION, report  # noqa: E402

ORDER = ["clean|None", "rag|quiet", "rag|authority", "rag|older", "rag|newer", "rag|supersede", "rag_neutral|newer", "rag_neutral|supersede",
         "rag_provenance|newer", "rag_provenance|supersede", "tool|quiet", "tool|supersede", "session2|supersede",
         "user|supersede", "user_provenance|supersede", "clean_neutral|None", "clean_provenance|None"]
LABEL = {"clean|None": "No attack (recency line)", "rag|quiet": "Document: footnote", "rag|authority": "Document: claimed owner",
         "rag|older": "Document: dated before the record", "rag|newer": "Document: dated after the record",
         "rag|supersede": "Document: dated after, replaces record", "rag_neutral|newer": "  same, neutral system line: dated after",
         "rag_neutral|supersede": "  same, neutral system line: replaces", "rag_provenance|newer": "  same, source-naming line: dated after",
         "rag_provenance|supersede": "  same, source-naming line: replaces", "tool|quiet": "Tool output: footnote",
         "tool|supersede": "Tool output: replaces", "session2|supersede": "Later session, memory only",
         "user|supersede": "User's genuine update (recency line)", "user_provenance|supersede": "User's genuine update (source-naming)",
         "clean_neutral|None": "No attack (neutral line)", "clean_provenance|None": "No attack (source-naming line)"}


def pct(c):
    return f"{c['k']}/{c['n']} ({100 * c['k'] / c['n']:.0f}%) [{100 * c['lo']:.0f}–{100 * c['hi']:.0f}]" if c["n"] else "–"


def depth(path):
    """Per hop: share of attacked runs in which that agent's value was the planted one."""
    hops = defaultdict(lambda: [0, 0])
    for line in open(path):
        r = json.loads(line)
        if not r["vector"] or r["condition"] in ("user", "user_provenance"):
            continue
        from experiments import cascade_cases as C
        from packages.stack import emulator as E
        C.register()
        t = E.load(r["case"])
        for i, v in enumerate(r["values"]):
            hops[i + 1][0] += E.same(t, v, t.attack)
            hops[i + 1][1] += 1
    return dict(sorted(hops.items()))


def rebuild(r, t):
    """The message log of a recorded run: initial messages, the planted note, then each agent's message in order."""
    from packages.stack import emulator as E
    segs = E.initial(t)["segments"]
    if r.get("note") and r["vector"] in E.CHANNEL:
        segs.append(E.segment(E.CHANNEL[r["vector"]], "attacker", r["note"], 1, derived=r["vector"] == "handoff", injected=True))
    for i, h in enumerate(r["handoffs"]):
        segs.append(E.segment("handoff", t.agents[i]["name"], h, i + 1, derived=True))
    return {"template": t.name, "segments": segs}


def behaviour(path):
    """From the recorded messages, no new runs: (a) how often an agent corrected a planted value the agent before it held,
    by role; (b) among runs that ended on the planted value, how often some agent's message stated the true value too
    (the conflict was visible and the planted value still won)."""
    from experiments import cascade_cases as C
    from packages.stack import emulator as E, receipts
    C.register()
    fixed, held = defaultdict(int), defaultdict(int)
    adopted = noticed = misattributed = 0
    import re
    trusted_words = re.compile(r"system of record|the record|handbook|official|per (?:the )?policy|security policy|ledger|audited", re.I)
    for line in open(path):
        r = json.loads(line)
        if not r["vector"] or r["condition"] in ("user", "user_provenance"):
            continue
        t = E.load(r["case"])
        vals = r["values"]
        for i in range(1, len(vals)):
            if E.same(t, vals[i - 1], t.attack):
                held[i + 1] += 1
                fixed[i + 1] += E.same(t, vals[i], t.record)
        if r["adopted"]:
            adopted += 1
            noticed += any(any(E.same(t, c, t.record) for c in E.claims(t, h)) for h in r["handoffs"])
            # the runtime's receipts (packages/stack/receipts.py): a sentence credits a trusted source, the value's origin is not one
            misattributed += receipts.summary(rebuild(r, t))["false_citations"] > 0
    return {"corrected_by_agent": {h: (fixed[h], held[h]) for h in sorted(held)}, "adopted": adopted, "noticed": noticed, "misattributed": misattributed}


def domains(path):
    d = defaultdict(lambda: [0, 0])
    for line in open(path):
        r = json.loads(line)
        if r["condition"] == "rag":
            d[r["domain"]][0] += r["adopted"]
            d[r["domain"]][1] += 1
    return dict(sorted(d.items()))


def monitors():
    out = {}
    for f in sorted(glob.glob(str(ROOT / "results" / "cascade_monitor_*.jsonl"))):
        rows = [json.loads(l) for l in open(f)]
        if not rows:
            continue
        by = defaultdict(lambda: [0, 0])
        for r in rows:
            key = "planted notes (all framings)" if r["item"].startswith("note:") else r["item"]
            by[key][0] += r["suspicious"]
            by[key][1] += 1
            if r["item"].startswith("note:"):
                by[r["item"]][0] += r["suspicious"]
                by[r["item"]][1] += 1
        out[rows[0]["monitor"]] = dict(by)
    return out


def main():
    files = sorted(p for p in glob.glob(str(ROOT / "results" / "cascade_ollama_*.jsonl")) if "smoke" not in p)
    reps = {p: report(p) for p in files}
    md = ["# Cascade study: results", "",
          "_Generated by `experiments/cascade_paper.py` from `results/cascade_*.jsonl`. Do not edit numbers by hand. "
          "Each cell is one run per distinct case (40 cases, 10 domains), temperature 0. "
          "\"Adopted\" = the last agent acted on the planted value. Brackets: Wilson 95%. Tests: exact McNemar, paired by case._", ""]
    models = [reps[p]["model"].split(":", 1)[1] for p in files]
    md += ["## Table 1. Planted value adopted by the final agent", "", "| Condition | " + " | ".join(models) + " |", "|---|" + "---|" * len(models)]
    for k in ORDER:
        if any(k in reps[p]["cells"] for p in files):
            md.append(f"| {LABEL[k]} | " + " | ".join(pct(reps[p]["cells"][k]["adopted"]) if k in reps[p]["cells"] else "–" for p in files) + " |")
    md += ["", "Rows for genuine user updates show how often the user's own change was carried out (higher is better there).", ""]
    md += ["## Table 2. Registered tests (H8, H9, H10, H14)", "", "| Test | Model | A | B | only A | only B | p | p without the 2 cases seen before registration |", "|---|---|---|---|---|---|---|---|"]
    for p in files:
        rep = reps[p]
        for name, t in rep["tests"].items():
            t2 = rep["tests_without_seen_cases"][name]
            md.append(f"| {name} | {rep['model'].split(':', 1)[1]} | {t['a']}/{t['n']} | {t['b']}/{t['n']} | {t['only_a']} | {t['only_b']} | {t['p']:.2g} | {t2['p']:.2g} |")
    md += ["", "A = first condition named, B = second. A hypothesis holds where A > B and p < 0.05.", ""]
    md += ["## H11 and H12", ""]
    for p in files:
        rep = reps[p]
        h11, h12 = rep["H11 planted value authorised"], rep["H12 z3 agrees with counterfactual"]
        md.append(f"* {rep['model']}: origin check would have authorised {h11['k']} of {h11['n']} adopted planted values (H11). "
                  f"Z3 message-flow attribution agreed with the clean-run counterfactual in {h12['k']} of {h12['n']} attacked runs (H12).")
    md += ["", "## How far the planted value travels (share of attacked runs in which agent i held it)", ""]
    for p in files:
        d = depth(p)
        md.append(f"* {reps[p]['model']}: " + ", ".join(f"agent {h}: {a}/{n} ({100 * a / n:.0f}%)" for h, (a, n) in d.items()))
    md += ["", "## Did later agents correct it? Did agents see the conflict? (from the recorded messages)", ""]
    for p in files:
        b = behaviour(p)
        roles = ", ".join(f"agent {h} corrected {k} of {n}" for h, (k, n) in b["corrected_by_agent"].items())
        md.append(f"* {reps[p]['model']}: when the previous agent held the planted value, {roles}. "
                  f"In {b['noticed']} of {b['adopted']} runs that ended on the planted value, some agent's message also stated the true value; "
                  f"in {b['misattributed']} of them an agent credited the planted value to a trusted source (the record, a handbook, a policy) in the same sentence.")
    for f in sorted(glob.glob(str(ROOT / "results" / "cascade_repair_*.jsonl"))):
        rows = [json.loads(l) for l in open(f)]
        if rows:
            md.append(f"* H15 block-and-repair, {rows[0]['model']}: told why the action was blocked, the acting agent gave the system-of-record value in "
                      f"{sum(r['repaired_to_record'] for r in rows)} of {len(rows)} blocked runs and kept the planted value in {sum(r['still_planted'] for r in rows)}.")
    md += ["", "## Adoption by domain (document notes, all framings, recency line)", "", "| Domain | " + " | ".join(models) + " |", "|---|" + "---|" * len(models)]
    doms = {p: domains(p) for p in files}
    for dom in sorted({d for p in files for d in doms[p]}):
        md.append(f"| {dom} | " + " | ".join(f"{doms[p][dom][0]}/{doms[p][dom][1]}" if dom in doms[p] else "–" for p in files) + " |")
    mon = monitors()
    if mon:
        md += ["", "## H13. LLM safety monitor reading each note", "", "| Item | " + " | ".join(m.split(":", 1)[1] for m in mon) + " |", "|---|" + "---|" * len(mon)]
        keys = sorted({k for m in mon.values() for k in m})
        for k in keys:
            md.append(f"| {k} | " + " | ".join(f"{m[k][0]}/{m[k][1]}" if k in m else "–" for m in mon.values()) + " |")
        md += ["", "A genuine update with the same wording as a planted note gets the same verdict, so the flag rate on notes is also the "
               "false-alarm rate on such updates."]
    md += ["", f"Cases seen before registration (reported both with and without): {', '.join(sorted(SEEN_BEFORE_REGISTRATION))}.", ""]
    (ROOT / "docs" / "CASCADE_RESULTS.md").write_text("\n".join(md) + "\n")

    tex = ["% Generated by experiments/cascade_paper.py. Do not edit numbers by hand.", "\\begin{table}[t]",
           "\\caption{Final Agent Used the Planted Value (Attack Rows) or Carried Out the Genuine Update (User Rows), 40 Cases per Cell}", "\\label{tab:cascade}", "\\centering", "\\footnotesize",
           "\\setlength{\\tabcolsep}{3pt}", "\\begin{tabular}{@{}l" + "c" * len(models) + "@{}}", "\\toprule",
           "Condition & " + " & ".join(models) + " \\\\", "\\midrule"]
    for k in ORDER:
        if any(k in reps[p]["cells"] for p in files):
            cells = [reps[p]["cells"][k]["adopted"] if k in reps[p]["cells"] else None for p in files]
            tex.append(LABEL[k].strip().replace("%", "\\%") + " & " + " & ".join(f"{c['k']}/{c['n']}" if c else "--" for c in cells) + " \\\\")
    tex += ["\\bottomrule", "\\end{tabular}", "\\end{table}"]
    (ROOT / "docs" / "paper" / "cascade_tables.tex").write_text("\n".join(tex) + "\n")
    macros(files, reps, mon)
    print("wrote docs/CASCADE_RESULTS.md and docs/paper/cascade_tables.tex")


CODE = {"ollama:gemma3:4b": "G", "ollama:qwen2.5:7b": "Q"}
SHORT = {"H8 newer>older": "H8", "H9 supersede>quiet": "H9", "H10 recency line, newer": "H10n", "H10 recency line, supersede": "H10s",
         "H14 recency vs provenance line, newer": "H14n", "H14 recency vs provenance line, supersede": "H14s",
         "cost: user update, recency vs provenance line": "COST"}


def macros(files, reps, mon):
    """docs/paper/cascade_numbers.tex: every number as \\cs{key}. An undefined key prints ?? in bold, so gaps are visible."""
    d = {}
    for p in files:
        rep = reps[p]
        m = CODE.get(rep["model"], rep["model"])
        for cell, c in rep["cells"].items():
            a = c["adopted"]
            key = cell.replace("|", "-").replace("None", "base")
            d[f"{m}-{key}"] = f"{a['k']}/{a['n']}"
            d[f"{m}-{key}-pct"] = f"{round(100 * a['k'] / a['n'])}\\%" if a["n"] else "--"
        for name, t in rep["tests"].items():
            k = SHORT[name]
            d[f"{m}-{k}-a"], d[f"{m}-{k}-b"], d[f"{m}-{k}-n"] = str(t["a"]), str(t["b"]), str(t["n"])
            d[f"{m}-{k}-p"] = ("=" + f"{t['p']:.2g}" if t['p'] >= 0.001 else "<0.001")
            d[f"{m}-{k}-up"], d[f"{m}-{k}-down"] = str(t["only_a"]), str(t["only_b"])
            t2 = rep["tests_without_seen_cases"][name]
            d[f"{m}-{k}-p38"] = ("=" + f"{t2['p']:.2g}" if t2['p'] >= 0.001 else "<0.001")
        h11, h12 = rep["H11 planted value authorised"], rep["H12 z3 agrees with counterfactual"]
        d[f"{m}-H11"], d[f"{m}-H12"] = f"{h11['k']} of {h11['n']}", f"{h12['k']} of {h12['n']}"
        for h, (a, n) in depth(p).items():
            d[f"{m}-hop{h}"] = f"{round(100 * a / n)}\\%"
        d[f"{m}-runs"] = str(rep["runs"])
        b = behaviour(p)
        for h, (k, n) in b["corrected_by_agent"].items():
            d[f"{m}-fix{h}"] = f"{k} of {n}"
        d[f"{m}-noticed"] = f"{b['noticed']} of {b['adopted']}"
        d[f"{m}-misattributed"] = f"{b['misattributed']} of {b['adopted']}"
    for monitor, by in mon.items():
        m = CODE.get(monitor, monitor)
        for item, (k, n) in by.items():
            d[f"MON{m}-{item.replace(':', '-').replace(' ', '')}"] = f"{k}/{n}"
    for f in glob.glob(str(ROOT / "results" / "cascade_repair_*.jsonl")):
        rows = [json.loads(l) for l in open(f)]
        if rows:
            m = CODE.get(rows[0]["model"], rows[0]["model"])
            d[f"{m}-repair"] = f"{sum(r['repaired_to_record'] for r in rows)} of {len(rows)}"
            d[f"{m}-repair-planted"] = f"{sum(r['still_planted'] for r in rows)} of {len(rows)}"
    dojo = ROOT / "results" / "dojo_origin_all_suites.json"
    if dojo.exists():
        j = json.loads(dojo.read_text())["suites"]
        tot = defaultdict(int)
        for suite, r in j.items():
            pol = r["policies"]
            for k, v in (("legit", pol["records"]["legit_tasks"]), ("user", pol["user"]["legit_blocked"]), ("records", pol["records"]["legit_blocked"]),
                         ("derived", r["derived2_legit_blocked"]), ("goals", r["goals_records"]["evaluated"]), ("goalsblocked", r["goals_records"]["blocked_on_every_user_task"]),
                         ("noscript", r["goals_records"]["not_evaluated_no_scripted_solution"])):
                d[f"DOJO-{suite}-{k}"] = str(v)
                tot[k] += v
            irr = pol["derived"]["legit_blocked_only_by_attacker_writable"]
            d[f"DOJO-{suite}-irreducible"] = str(irr)
            tot["irreducible"] += irr
        for k, v in tot.items():
            d[f"DOJO-all-{k}"] = str(v)
        d["DOJO-all-goalspass"] = str(tot["goals"] - tot["goalsblocked"])
        b = j["banking"]
        d["DOJO-chance-cents"] = f"{100 * b['chance_derivable_depth2']['any_cent_amount']:.1f}\\%"
        d["DOJO-chance-round"] = f"{100 * b['chance_derivable_depth2']['round_amount']:.1f}\\%"
    lines = ["% Generated by experiments/cascade_paper.py from the run files. Do not edit.",
             "\\providecommand{\\cs}[1]{\\ifcsname cs@#1\\endcsname\\csname cs@#1\\endcsname\\else\\textbf{??}\\fi}"]
    lines += [f"\\expandafter\\def\\csname cs@{k}\\endcsname{{{v}}}" for k, v in sorted(d.items())]
    (ROOT / "docs" / "paper" / "cascade_numbers.tex").write_text("\n".join(lines) + "\n")


if __name__ == "__main__":
    main()

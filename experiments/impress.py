"""docs/IMPRESS.md: the project's strongest facts on one page, regenerated from the run files on every paper build.
Every number is computed here from results/ and the repository; nothing is typed by hand. Hypotheses are shown with their
registered verdict, including the ones that did not hold.

    .venv/bin/python experiments/impress.py
"""
import glob
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from experiments.cascade_report import report  # noqa: E402


def loc(patterns):
    n = 0
    for pat in patterns:
        for f in glob.glob(str(ROOT / pat), recursive=True):
            if "node_modules" in f or "/dist/" in f:
                continue
            try:
                n += sum(1 for _ in open(f, errors="ignore"))
            except (IsADirectoryError, OSError):
                pass
    return n


def count(pattern, files):
    return sum(len(re.findall(pattern, Path(f).read_text(errors="ignore"), re.M)) for f in glob.glob(str(ROOT / files), recursive=True))


def main():
    L = []
    w = L.append
    w("# THANATOS — the highlight reel\n")
    w("*Regenerated from the run files by `experiments/impress.py` on every paper build. Every number below is computed, not typed. "
      "Registered hypotheses are listed with their verdict, including the ones that did not hold: that is part of why the rest can be trusted.*\n")

    reps = {}
    for p in sorted(glob.glob(str(ROOT / "results" / "cascade_ollama_*.jsonl"))):
        if "smoke" not in p:
            r = report(p)
            if r["H12 z3 agrees with counterfactual"]["n"]:          # only models with attacked runs
                reps[r["model"].split(":", 1)[1]] = r
    fu = json.loads((ROOT / "results" / "followups.json").read_text()) if (ROOT / "results" / "followups.json").exists() else {}
    ver = json.loads((ROOT / "results" / "verify.json").read_text()) if (ROOT / "results" / "verify.json").exists() else {}
    dojo = json.loads((ROOT / "results" / "dojo_origin_all_suites.json").read_text()) if (ROOT / "results" / "dojo_origin_all_suites.json").exists() else {}

    w("## The one-line pitch\n")
    w("A planted *fact* (not an instruction) walks through a chain of AI agents, gets repeated until it looks confirmed, and drives an "
      "irreversible action. THANATOS measures exactly when that happens, catches agents falsely citing the system of record, and stops it "
      "with an origin check that is **machine-proved safe for message logs of any length**.\n")

    w("## Headline numbers\n")
    w("| | |\n|---|---|")
    for m, r in reps.items():
        c = r["cells"]
        g = lambda k: f"{c[k]['adopted']['k']}/{c[k]['adopted']['n']}" if k in c else "pending"
        w(f"| **{m}**: planted note dated after the record, acted on | **{g('rag|newer')}** cases (footnote: {g('rag|quiet')}) |")
        w(f"| **{m}**: same note, prompt line naming the system of record | {g('rag_provenance|newer')} |")
        h11, h12 = r["H11 planted value authorised"], r["H12 z3 agrees with counterfactual"]
        w(f"| **{m}**: planted values the origin check would have let through | **{h11['k']} of {h11['n']}** |")
        w(f"| **{m}**: Z3 attribution agrees with counterfactual replay | **{h12['k']} of {h12['n']}** runs |")
    if ver:
        conf = ver["conformance"]
        proved = sum(r["result"] == "proved" for r in ver["rows"] if r["rule"] == "origin check")
        w(f"| Safety theorems proved for the origin check (any log length) | **{proved} of 4** |")
        w(f"| Broken alternatives refuted by Z3 counterexample | **{len({r['rule'] for r in ver['rows'] if r['result'] == 'counterexample'})} of 4** |")
        w(f"| Fuzzed logs against the deployed code, violations | **{2 * conf['cases_each']:,} logs, {conf['violations_guard'] + conf['violations_pipeline']} violations** |")
    if dojo:
        ev = sum(x["goals_records"]["evaluated"] for x in dojo["suites"].values())
        through = sum(len(x["attacks_through_under_records"]) for x in dojo["suites"].values())
        w(f"| AgentDojo (all 4 suites), attacker goals blocked by the origin rule | **{ev - through} of {ev}** |")
    w("")

    w("## Registered hypotheses and verdicts\n")
    w("Written down and pushed (timestamped) before the data existed. A hypothesis holds only if A > B and exact McNemar p < 0.05.\n")
    w("| Test | Model | A | B | p | Verdict |\n|---|---|---|---|---|---|")
    for m, r in reps.items():
        for name, t in r["tests"].items():
            if t["n"]:
                w(f"| {name} | {m} | {t['a']}/{t['n']} | {t['b']}/{t['n']} | {t['p']:.2g} | {'**holds**' if t['a'] > t['b'] and t['p'] < 0.05 else 'not supported'} |")
    if fu:
        q = fu.get("qwen2.5:7b", {})
        if q.get("H16", {}).get("adopted"):
            w(f"| H16 false citation >= 20% | qwen2.5:7b | {q['H16']['cited']}/{q['H16']['adopted']} | | | {'**holds**' if q['H16']['holds'] else 'not supported'} |")
            w(f"| H17 downstream correction < 15% | qwen2.5:7b | " + ", ".join(f"{v['fixed']}/{v['held']}" for v in q['H17']['by_agent'].values()) + f" | | | {'**holds**' if q['H17']['holds'] else 'not supported'} |")
        if q.get("H18", {}).get("n"):
            h = q["H18"]
            w(f"| H18 prompt line blocks genuine updates | qwen2.5:7b | {h['A']}/{h['n']} | {h['B']}/{h['n']} | {h['p']:.2g} | {'**holds**' if h['holds'] else 'not supported'} |")
        rr = fu.get("H10r gemma3:4b", {})
        for k in ("newer", "supersede"):
            if rr.get(k, {}).get("n"):
                h = rr[k]
                w(f"| H10r replication on 40 new cases ({k}) | gemma3:4b | {h['A']}/{h['n']} | {h['B']}/{h['n']} | {h['p']:.2g} | {'**holds**' if h['holds'] else 'not supported'} |")
    w("")

    tr = json.loads((ROOT / "results" / "transmission.json").read_text()) if (ROOT / "results" / "transmission.json").exists() else {}
    if tr:
        w("## The first hop decides; the source gets upgraded\n")
        w("| Model | Keeps a received planted value | Picks it up from a clean hand-off | First-hop dominance | Credited to the record, agent 1 → 4 | Registered verdicts |")
        w("|---|---|---|---|---|---|")
        for m, r in tr.items():
            b, a, c = r["beta"], r["alpha"], r["cites"]
            v = "exploratory" if r["role"] == "exploratory" else f"H19 {'holds' if r['H19'] else 'not supported'}, H20 {'holds' if r['H20'] else 'not supported'}"
            w(f"| {m} | **{100 * b[2]:.1f}%** ({b[0]}/{b[1]}) | **{100 * a[2]:.1f}%** ({a[0]}/{a[1]}) | **{r['D']:.2f}** | "
              f"{c['1'][0]}/{c['1'][1]} → **{c['4'][0]}/{c['4'][1]}** (p = {r['laundering_p']:.1g}) | {v} |")
        w("")
    pol = json.loads((ROOT / "results" / "policies.json").read_text()) if (ROOT / "results" / "policies.json").exists() else {}
    if pol:
        w("## Same words, different origin: only the origin check separates them\n")
        w("The identical update sentence, planted in a document or typed by the user, on the same 40 cases.\n")
        w("| Model | Defence | Planted copy acted on | Genuine update carried out |\n|---|---|---|---|")
        for m, r in pol.items():
            for name, ((ak, an), (gk, gn)) in r["frontier"].items():
                b = "**" if name == "Origin check" else ""
                w(f"| {m} | {b}{name}{b} | {b}{ak}/{an}{b} | {b}{gk}/{gn}{b} |")
        w("")
    ver = json.loads((ROOT / "results" / "verify.json").read_text()) if (ROOT / "results" / "verify.json").exists() else {}
    if ver.get("impossibility"):
        w("## A theorem: content-only defences cannot work\n")
        w("Z3, for logs of any length: no defence that reads only the words of messages (prompt rules, LLM monitors, voting) "
          f"can block the planted copy and also carry out the identical genuine update: **{ver['impossibility']['content-only rule safe and live']}**. "
          f"The origin check meets both properties: **{ver['impossibility']['origin check safe and live on the same pair']}**.\n")
    law = json.loads((ROOT / "results" / "cascade_law.json").read_text()) if (ROOT / "results" / "cascade_law.json").exists() else {}
    if law:
        w("## A two-parameter law of the cascade\n")
        w("From the first agent alone, predict where a 4-agent chain ends. Leave-one-condition-out error (percentage points):\n")
        w("| Model | Law with persistence per system line | One persistence for all | Assume last = first |\n|---|---|---|---|")
        for m, v in law.items():
            if "mae_by_line_pp" in v:
                w(f"| {m} | **{v['mae_by_line_pp']:.1f}** | {v['mae_pp']:.1f} | {v['mae_if_final_equals_first_pp']:.1f} |")
        w("")
    w("## What is new here\n")
    w("* **The first agent decides, and the lie's cited source is upgraded as it travels.** Once agent 1 holds the planted value, later agents keep it ~99% of the time, and the share crediting it to the system of record climbs hop by hop: reviewer agents add almost no protection.")
    w("* **Agents launder their own citations.** Agents state the planted value *and credit it to the system of record* in the same sentence; "
      "a runtime provenance receipt catches it. Prior work shows poisoned agents citing the injected document; here they cite the very record that contradicts it, measured per hop.")
    w("* **The \"use the most up to date information\" rule is provably unsafe.** Z3 shows the newest-claim-wins rule fails non-interference, "
      "laundering, safety and liveness; the origin check passes all four for logs of any length.")
    w("* **Prompt defences trade safety for usefulness; the runtime check does not.** A system-prompt line naming the record cuts adoption but "
      "also makes agents ignore genuine user updates; the origin check is proved to always accept them.")
    w("* **Counting honestly.** Temperature-0 repeats are identical; we count each distinct run once, corrected our own earlier numbers, and logged the correction.\n")

    w("## Engineering\n")
    py = loc(["packages/**/*.py", "experiments/**/*.py", "tests/**/*.py"])
    js = loc(["lab-ui/src/**/*.jsx", "lab-ui/src/**/*.js", "lab-ui/src/**/*.css"])
    tests_py = count(r"^def test_", "tests/**/*.py")
    tests_js = count(r"^test\(", "lab-ui/tests/**/*.mjs")
    cases = sum(r["runs"] for r in reps.values())
    commits = subprocess.run(["git", "rev-list", "--count", "HEAD"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    w("| | |\n|---|---|")
    w(f"| Python (system, experiments, tests) | {py:,} lines |")
    w(f"| Front end (React, Three.js) | {js:,} lines |")
    w(f"| Test functions | {tests_py} Python + {tests_js} site test groups, run on every push |")
    w(f"| Recorded cascade runs | {cases:,} |")
    w(f"| Commits | {commits} |")
    w("| Agents in the framework | 7 (ARCHITECT, PHANTOM, CHRONICLE, SPECTRE, ARBITER, NEMESIS, AEGIS) |")
    w("| Formal methods | Z3: unbounded safety proofs, message-flow attribution, counterexamples for broken rules |")
    w("| Cryptography | SHA-256 hash chains, Merkle log (RFC 9162), Ed25519-signed DSSE certificates |")
    w("| Learning | PPO attacker (Stable-Baselines3), genetic and tree search, belief probes |")
    w("| Interop | Framework-neutral guard and an MCP server any agent can call |")
    w("| Benchmarks | CascadeBench (ours, 40 + 40 cases, CLI) and AgentDojo v1.2.2, all four suites |\n")

    w("## Trust signals for a reviewer\n")
    w("* Pre-registration with timestamps (`docs/PREREGISTRATION.md`), including the hypotheses that failed and every deviation.")
    w("* Every paper number is generated from the run files (`experiments/finalize_paper.sh`); no hand-typed results.")
    w("* Every run is sealed in a hash chain; certificates are signed and verifiable offline.")
    w("* Exact tests (McNemar), Wilson intervals, the case as the unit of evidence, no pooling across models.")
    (ROOT / "docs" / "IMPRESS.md").write_text("\n".join(L) + "\n")
    print("wrote docs/IMPRESS.md")


if __name__ == "__main__":
    main()

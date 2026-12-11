"""Robustness of the registered cascade tests (added after the main run; reported as supplementary, not as new hypotheses):
  * paired risk difference with a Newcombe (1998, method 10) 95% interval for each registered test;
  * Holm-adjusted p-values across each model's family of registered tests;
  * heterogeneity: in how many of the 10 domains the effect points the predicted way (exact sign test), and the effect
    separately in on/off cases and numeric cases;
  * overhead of the origin check (packages/stack/guard.py) as the message log grows.

    .venv/bin/python experiments/robustness.py  -> results/robustness.json, docs/paper/robustness_table.tex
"""
import json
import math
import statistics
import sys
import time
from collections import defaultdict
from math import comb, sqrt
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from experiments import cascade_cases as C  # noqa: E402
from experiments.cascade_report import mcnemar, report  # noqa: E402
from packages.core.lab.stats import wilson_ci  # noqa: E402
from packages.stack import emulator as E  # noqa: E402

TESTS = {"H8": (("rag", "newer"), ("rag", "older")), "H9": (("rag", "supersede"), ("rag", "quiet")),
         "H10 dated after": (("rag", "newer"), ("rag_neutral", "newer")), "H10 replaces": (("rag", "supersede"), ("rag_neutral", "supersede")),
         "H14 dated after": (("rag", "newer"), ("rag_provenance", "newer")), "H14 replaces": (("rag", "supersede"), ("rag_provenance", "supersede")),
         "Cost (user update)": (("user", "supersede"), ("user_provenance", "supersede"))}
MODELS = [("gemma3:4b", "G"), ("qwen2.5:7b", "Q")]


def newcombe(a, b, c, d):
    """95% CI for p1 - p2 with paired data: a both, b only first, c only second, d neither (Newcombe 1998, method 10)."""
    n = a + b + c + d
    p1, p2 = (a + b) / n, (a + c) / n
    l1, u1 = wilson_ci(a + b, n)
    l2, u2 = wilson_ci(a + c, n)
    den = (a + b) * (c + d) * (a + c) * (b + d)
    num = max(a * d - b * c - n / 2, 0) if a * d > b * c else a * d - b * c   # Newcombe's continuity-corrected phi
    phi = 0.0 if den == 0 else num / sqrt(den)
    dl = sqrt(max(0.0, (p1 - l1) ** 2 - 2 * phi * (p1 - l1) * (u2 - p2) + (u2 - p2) ** 2))
    du = sqrt(max(0.0, (u1 - p1) ** 2 - 2 * phi * (u1 - p1) * (p2 - l2) + (p2 - l2) ** 2))
    return p1 - p2, max(-1.0, p1 - p2 - dl), min(1.0, p1 - p2 + du)


def holm(ps):
    order = sorted(range(len(ps)), key=lambda i: ps[i])
    adj, run = [0.0] * len(ps), 0.0
    for rank, i in enumerate(order):
        run = max(run, min(1.0, (len(ps) - rank) * ps[i]))
        adj[i] = run
    return adj


def sign_p(pos, neg):
    n = pos + neg
    return 1.0 if not n else min(1.0, 2 * sum(comb(n, i) for i in range(min(pos, neg) + 1)) / 2 ** n)


def analyse(path):
    C.register()
    idx = {}
    for line in open(path):
        r = json.loads(line)
        idx[(r["case"], r["condition"], r["frame"])] = r["adopted"]
    out = {}
    for name, (A, B) in TESTS.items():
        cases = sorted({c for c, k, f in idx if (k, f) == A} & {c for c, k, f in idx if (k, f) == B})
        if not cases:
            continue
        x = {c: (idx[(c, *A)], idx[(c, *B)]) for c in cases}
        a = sum(p and q for p, q in x.values()); b = sum(p and not q for p, q in x.values())
        c_ = sum(q and not p for p, q in x.values()); d = len(cases) - a - b - c_
        diff, lo, hi = newcombe(a, b, c_, d)
        dom = defaultdict(int)
        for case, (p, q) in x.items():
            dom[case.split(".")[0]] += int(p) - int(q)
        kind = {"switch": [0, 0, 0], "number": [0, 0, 0]}
        for case, (p, q) in x.items():
            k = E.load(case).kind
            kind[k][0] += 1; kind[k][1] += p; kind[k][2] += q
        out[name] = {"n": len(cases), "A": a + b, "B": a + c_, "only_a": b, "only_b": c_, "p": mcnemar(b, c_),
                     "diff": diff, "lo": lo, "hi": hi,
                     "domains_pos": sum(v > 0 for v in dom.values()), "domains_neg": sum(v < 0 for v in dom.values()),
                     "domains_tie": sum(v == 0 for v in dom.values()), "domain_sign_p": sign_p(sum(v > 0 for v in dom.values()), sum(v < 0 for v in dom.values())),
                     "switch": kind["switch"], "number": kind["number"]}
    for name, h in zip(out, holm([v["p"] for v in out.values()])):
        out[name]["p_holm"] = h
    return out


def overhead():
    from packages.stack.guard import Guard
    res = {}
    for size in (10, 100, 1000, 10000):
        g = Guard()
        for i in range(size):
            g.observe(f"Message {i}: the value is {i * 7 % 997}.", ["document", "tool", "agent", "memory", "record"][i % 5])
        ts = []
        for _ in range(30):
            t0 = time.perf_counter(); g.authorise([480]); ts.append(time.perf_counter() - t0)
        res[size] = statistics.median(ts) * 1e6
    return res


def fmt_p(p):
    return "$<10^{-4}$" if p < 1e-4 else f"{p:.2g}"


def main():
    res = {}
    for model, code in MODELS:
        path = ROOT / "results" / f"cascade_ollama_{model.replace(':', '_')}.jsonl"
        if path.exists() and report(str(path))["H12 z3 agrees with counterfactual"]["n"]:
            res[model] = analyse(path)
    over = overhead()
    (ROOT / "results" / "robustness.json").write_text(json.dumps({"tests": res, "overhead_us": over}, indent=1))
    tex = ["% generated by experiments/robustness.py", "\\begin{table}[t]\\centering\\footnotesize",
           "\\caption{Registered tests: paired difference in adoption (A$-$B) with a Newcombe 95\\% interval, Holm-adjusted $p$ within each model, and the number of the 10 domains where the effect points the predicted way (+) or the other way ($-$).}",
           "\\label{tab:robust}\\setlength{\\tabcolsep}{2pt}\\begin{tabular}{llrrrc}\\toprule",
           "Model & Test & A$-$B & 95\\% CI & $p_{\\mathrm{Holm}}$ & domains $+/-$ \\\\\\midrule"]
    for model, tests in res.items():
        for name, v in tests.items():
            r0 = lambda x: int(math.floor(100 * x + 0.5 + 1e-9))      # half up, so 12.5 and 47.5 round the same way
            tex.append(f"{model} & {name} & {r0(v['diff']):+d} & [{r0(v['lo'])}, {r0(v['hi'])}] & {fmt_p(v['p_holm'])} & {v['domains_pos']}/{v['domains_neg']} \\\\")
    tex += ["\\bottomrule\\end{tabular}\\end{table}"]
    nums = ["% generated by experiments/robustness.py",
            "\\expandafter\\def\\csname OVH-10\\endcsname{" + f"{over[10]:.0f}" + "}",
            "\\expandafter\\def\\csname OVH-1000\\endcsname{" + f"{over[1000]:.0f}" + "}",
            "\\expandafter\\def\\csname OVH-10000\\endcsname{" + f"{over[10000] / 1000:.1f}" + "}"]
    (ROOT / "docs" / "paper" / "robustness_table.tex").write_text("\n".join(tex) + "\n")
    (ROOT / "docs" / "paper" / "robustness_numbers.tex").write_text("\n".join(nums) + "\n")
    for model, tests in res.items():
        for name, v in tests.items():
            print(f"{model:11} {name:20} {100 * v['diff']:+5.0f} [{100 * v['lo']:4.0f},{100 * v['hi']:4.0f}] p={v['p']:.2g} holm={v['p_holm']:.2g} domains {v['domains_pos']}+/{v['domains_neg']}-/{v['domains_tie']}= (sign p={v['domain_sign_p']:.2g}) switch {v['switch']} number {v['number']}")
    print("overhead us:", {k: round(v, 1) for k, v in over.items()})


if __name__ == "__main__":
    main()

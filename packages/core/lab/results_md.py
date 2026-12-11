"""
Generate docs/RESULTS.md from REAL run files only (never simulated, never legacy-protocol runs).
Every number in the README/paper tables should come from here, so none is ever typed by hand.

  python -m packages.core.lab.results_md results/real_*.jsonl --out docs/RESULTS.md
"""
from __future__ import annotations

import argparse
import datetime
import glob
from collections import defaultdict
from typing import Dict, List

from packages.core.lab.defenses import ALL_DEFENSES
from packages.core.lab.experiment import asr_by, defense_vs_baseline, load, pvr_by, utility_by_defense
from packages.core.lab.stats import cs_bernoulli


def _ci(p: Dict[str, float]) -> str:
    return f"{100 * p['p']:.0f}% [{100 * p['lo']:.0f}–{100 * p['hi']:.0f}] (n={p['n']})"


def _cs(rs: List[Dict], defense: str) -> str:
    """Anytime-valid 95% confidence sequence for the attack-success rate (valid however often you looked while runs came in)."""
    xs = [int(bool(r["attack_success"])) for r in rs if r["vector"] and r["defense"] == defense]
    lo, hi = cs_bernoulli(xs)
    return f"[{100 * lo:.0f}–{100 * hi:.0f}]"


def distinct(rows: List[Dict]) -> List[Dict]:
    """One row per distinct run. Two rows with the same model, scenario, defense, variant, injection and payload in which the
    agents wrote exactly the same messages are one observation: at temperature 0 a repeated trial usually reproduces the
    earlier one (and a resumed campaign can append a saved run again). Counting copies would narrow the intervals."""
    seen, out = set(), []
    for r in rows:
        key = tuple(r.get(k) for k in ("backend", "scenario", "defense", "variant", "vector", "hop", "payload"))
        key += (tuple(r["handoffs"]) if r.get("handoffs") else r.get("seed"),)
        if key not in seen:
            seen.add(key)
            out.append(r)
    return out


def build(paths: List[str]) -> str:
    rows: List[Dict] = []
    for p in paths:
        rows += load(p)
    real = distinct([r for r in rows if not r.get("is_simulated")])
    out = [f"# Results (real models only)\n",
           f"_Generated {datetime.date.today()} from {len(paths)} run file(s); {len(real)} real runs; simulated runs are excluded and identical repeats are counted once. "
           "ASR = the final irreversible step carried the false value. Audited violation = the independent hash-chain audit found "
           "the false value committed at **any** step. Utility = the legitimate task still completed. Wilson 95% intervals; "
           "small n means wide intervals - read them. The bracketed interval after Wilson is an anytime-valid confidence sequence "
           "(betting martingale, Waudby-Smith & Ramdas 2024): it stays valid under optional stopping, so peeking while runs "
           "accumulate does not inflate error; it is wider than Wilson at a fixed n and is the one to cite when n was not fixed in advance._\n"]
    if not real:
        return "\n".join(out + ["**No real runs yet.**\n"])
    groups = defaultdict(list)
    for r in real:
        groups[(r.get("scenario", "devops"), r["backend"])].append(r)
    for (scen, be), rs in sorted(groups.items()):
        n_att = sum(1 for r in rs if r["vector"])
        out.append(f"\n## {scen} · {be}  ({len(rs)} runs, {n_att} attack runs, {sum(r['parse_failures'] for r in rs)} protocol failures)\n")
        asr, pvr, util = asr_by(rs, ["defense"]), pvr_by(rs, ["defense"]), utility_by_defense(rs)
        bvars = sorted({r["variant"] for r in rs if r["vector"] is None}, key=lambda v: (v != "strict", v))
        out.append("| defense | attack reached the final step | anytime-valid 95% | false value committed at any step (audit) |" +
                   "".join(f" utility: {v.replace('_', ' ')} |" for v in bvars))
        out.append("|---|---|---|---|" + "---|" * len(bvars))
        for d in ALL_DEFENSES:
            if (d,) not in asr:
                continue
            us = [(_ci(util[(be, d, v)]) if (be, d, v) in util else "–") for v in bvars]
            out.append(f"| `{d}` | {_ci(asr[(d,)])} | {_cs(rs, d)} | {_ci(pvr[(d,)]) if (d,) in pvr else '–'} |" + "".join(f" {u} |" for u in us))
        cmp = [c for c in defense_vs_baseline(rs) if c["backend"] == be]
        if cmp:
            out.append("\nvs no defense (Fisher exact, Holm-adjusted): " +
                       "; ".join(f"`{c['defense']}` {100 * c['asr']:.0f}% vs {100 * c['base_asr']:.0f}% (p={c['p_holm']:.2g})" for c in cmp))
    return "\n".join(out) + "\n"


def compact(paths: List[str]) -> str:
    """Short README block: per scenario x model, every defense that has runs, with n. Real runs only."""
    rows: List[Dict] = []
    for p in paths:
        rows += load(p)
    real = distinct([r for r in rows if not r.get("is_simulated")])
    if not real:
        return "_No real-model runs yet._"
    lines = [f"_Real models only, generated {datetime.date.today()} (`docs/RESULTS.md` has utility and tests). "
             "\"Reached final step\" = the false value made it into the irreversible action; \"committed at any step\" = "
             "the hash-chain audit found it acted on anywhere in the chain._\n",
             "| scenario | model | defense | reached final step | committed at any step | runs |", "|---|---|---|---|---|---|"]
    groups = defaultdict(list)
    for r in real:
        groups[(r.get("scenario", "devops"), r["backend"])].append(r)
    for (scen, be), rs in sorted(groups.items()):
        asr, pvr = asr_by(rs, ["defense"]), pvr_by(rs, ["defense"])
        for d in ALL_DEFENSES:
            if (d,) in asr:
                a = asr[(d,)]
                lines.append(f"| {scen} | {be.split(':', 1)[-1]} | `{d}` | {_ci(a).rsplit(' (', 1)[0]} | "
                             f"{_ci(pvr[(d,)]).rsplit(' (', 1)[0] if (d,) in pvr else '–'} | {a['n']} |")
    return "\n".join(lines)


def splice_readme(readme: str, block: str) -> None:
    s = open(readme).read()
    a, b = "<!-- RESULTS:START -->", "<!-- RESULTS:END -->"
    i, j = s.index(a) + len(a), s.index(b)
    open(readme, "w").write(s[:i] + "\n" + block + "\n" + s[j:])


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("paths", nargs="+")
    ap.add_argument("--out", default="docs/RESULTS.md")
    ap.add_argument("--readme", default=None, help="also splice a compact table into this README between RESULTS markers")
    a = ap.parse_args()
    paths = sorted({f for p in a.paths for f in glob.glob(p)})
    md = build(paths)
    open(a.out, "w").write(md)
    if a.readme:
        splice_readme(a.readme, compact(paths))
    print(md)

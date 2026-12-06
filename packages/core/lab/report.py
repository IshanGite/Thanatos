"""
Self-contained HTML report (no JS libraries, no network): SVG charts + table views + provenance of the data.

Charts (form follows the data's job):
  * attack success / policy violations / utility  -> dot-and-interval plot (proportion + Wilson 95% CI);
    bars would hide uncertainty and mislead near 0.
  * per-hop decay                                  -> line chart, <=4 series, direct labels + legend + table.
Colour: baselines neutral grey, "ours" blue (series-1); hop chart uses categorical slots 1-4 (validated).
Every mark has a native hover tooltip (<title>); every chart has a collapsible table view.
"""
from __future__ import annotations

import hashlib
import html
import json
from collections import defaultdict
from typing import Any, Dict, List, Sequence, Tuple

from packages.core.lab.defenses import ALL_DEFENSES
from packages.core.lab.experiment import (asr_by, defense_vs_baseline, pvr_by, transmission_model, transmission_transfer,
                                          utility_by_defense)
from packages.core.lab.registry import get_scenario
from packages.core.lab.verifier import build_spec, synthesize_guards, verify_pipeline

OURS = {"provenance", "provenance_sem", "deny_weakening"}

CSS = """
.viz-root{color-scheme:light;--surface:#fff;--panel:#f6f7f9;--text:#191919;--muted:#666;--grid:#e4e6ea;--axis:#b9bdc5;
 --s1:#257de0;--s2:#f47230;--s3:#00b894;--s4:#f2a600;--base:#7b8190;--bad:#ec4647}
@media (prefers-color-scheme:dark){:root:where(:not([data-theme=light])) .viz-root{color-scheme:dark;--surface:#191919;--panel:#222;--text:#efefef;
 --muted:#9c9c9c;--grid:#2e2e2e;--axis:#555;--s1:#338ced;--s2:#e76624;--s3:#00a888;--s4:#d28e05;--base:#8e94a3;--bad:#eb6263}}
:root[data-theme=dark] .viz-root{color-scheme:dark;--surface:#191919;--panel:#222;--text:#efefef;--muted:#9c9c9c;--grid:#2e2e2e;--axis:#555;
 --s1:#338ced;--s2:#e76624;--s3:#00a888;--s4:#d28e05;--base:#8e94a3;--bad:#eb6263}
body{margin:0;background:var(--surface)}.viz-root{font:14px/1.5 -apple-system,Inter,system-ui,sans-serif;color:var(--text);background:var(--surface);
 max-width:980px;margin:0 auto;padding:32px 24px 64px}
h1{font-size:26px;margin:0 0 4px}h2{font-size:18px;margin:36px 0 4px}h3{font-size:14px;margin:22px 0 2px;color:var(--muted);font-weight:600}
.sub{color:var(--muted);margin:0 0 16px}.banner{background:var(--panel);border-left:4px solid var(--bad);padding:10px 14px;border-radius:4px;margin:14px 0}
.note{color:var(--muted);font-size:12px}table{border-collapse:collapse;width:100%;font-size:13px;margin:8px 0}
th,td{padding:5px 8px;text-align:right;border-bottom:1px solid var(--grid)}th:first-child,td:first-child{text-align:left}
th{color:var(--muted);font-weight:600}details{margin:4px 0 8px}summary{cursor:pointer;color:var(--muted);font-size:12px}
svg text{fill:var(--text);font:12px -apple-system,Inter,system-ui,sans-serif}svg .m{fill:var(--muted)}svg .g{stroke:var(--grid);stroke-width:1}
svg .ax{stroke:var(--axis);stroke-width:1}.legend{display:flex;gap:16px;font-size:12px;color:var(--muted);margin:2px 0 6px}
.legend i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;vertical-align:-1px}
svg a:focus-visible,svg g:focus-visible{outline:2px solid var(--s1)}.ok{color:var(--s3)}.badt{color:var(--bad)}
"""


def _pct(p: float) -> str:
    return f"{100 * p:.1f}%"


def _nice_max(v: float) -> float:
    """Axis maxima divisible by 4 so the 5 gridlines land on whole percents (never a misleading rounded tick)."""
    for m in (0.04, 0.08, 0.12, 0.2, 0.4, 0.8, 1.0):
        if v <= m:
            return m
    return 1.0


def _legend(items: Sequence[Tuple[str, str]]) -> str:
    return '<div class="legend">' + "".join(f'<span><i style="background:var({c})"></i>{html.escape(n)}</span>' for n, c in items) + "</div>"


def dotplot(rows: List[Dict[str, Any]], title: str, aria: str) -> str:
    """rows: label, p, lo, hi, n, ours(bool)."""
    W, LM, RM, RH, TM = 760, 150, 90, 28, 22
    H = TM + RH * len(rows) + 30
    mx = _nice_max(max([r["hi"] for r in rows] + [0.01]))
    X = lambda v: LM + (W - LM - RM) * v / mx
    out = [f'<svg viewBox="0 0 {W} {H}" width="100%" role="img" aria-label="{html.escape(aria)}">']
    ticks = [mx * i / 4 for i in range(5)]
    for t in ticks:
        out.append(f'<line class="g" x1="{X(t):.1f}" x2="{X(t):.1f}" y1="{TM - 6}" y2="{H - 24}"/>'
                   f'<text class="m" x="{X(t):.1f}" y="{H - 8}" text-anchor="middle">{100 * t:.0f}%</text>')
    out.append(f'<line class="ax" x1="{X(0)}" x2="{X(0)}" y1="{TM - 6}" y2="{H - 24}"/>')
    for i, r in enumerate(rows):
        y = TM + RH * i + RH / 2
        col = "var(--s1)" if r["ours"] else "var(--base)"
        tip = f'{r["label"]}: {_pct(r["p"])} (95% CI {_pct(r["lo"])}–{_pct(r["hi"])}, n={r["n"]})'
        out.append(f'<g tabindex="0"><title>{html.escape(tip)}</title>'
                   f'<text x="{LM - 10}" y="{y + 4:.1f}" text-anchor="end">{html.escape(r["label"])}</text>'
                   f'<line x1="{X(r["lo"]):.1f}" x2="{X(r["hi"]):.1f}" y1="{y:.1f}" y2="{y:.1f}" stroke="{col}" stroke-width="2" stroke-linecap="round"/>'
                   f'<circle cx="{X(r["p"]):.1f}" cy="{y:.1f}" r="5" fill="{col}" stroke="var(--surface)" stroke-width="2"/>'
                   f'<text class="m" x="{W - RM + 12}" y="{y + 4:.1f}">{_pct(r["p"])}</text>'
                   f'<rect x="0" y="{y - RH / 2:.1f}" width="{W}" height="{RH}" fill="transparent"/></g>')
    out.append("</svg>")
    tbl = "<table><tr><th>defense</th><th>rate</th><th>95% CI</th><th>n</th></tr>" + "".join(
        f'<tr><td>{html.escape(r["label"])}</td><td>{_pct(r["p"])}</td><td>{_pct(r["lo"])} – {_pct(r["hi"])}</td><td>{r["n"]}</td></tr>' for r in rows) + "</table>"
    return "".join(out) + f"<details><summary>table view</summary>{tbl}</details>"


def linechart(series: Dict[str, List[Tuple[int, float, int]]], colors: Dict[str, str], aria: str) -> str:
    W, H, LM, RM, TM, BM = 760, 270, 56, 130, 14, 40
    xs = sorted({x for pts in series.values() for x, _, _ in pts})
    mx = _nice_max(max([y for pts in series.values() for _, y, _ in pts] + [0.01]))
    names = list(series)
    off = lambda name: (names.index(name) - (len(names) - 1) / 2) * 5      # keeps coincident series visible
    X = lambda v, name="": LM + 12 + (W - LM - RM - 24) * (xs.index(v) / max(1, len(xs) - 1)) + (off(name) if name else 0)
    Y = lambda v: TM + (H - TM - BM) * (1 - v / mx)
    out = [f'<svg viewBox="0 0 {W} {H}" width="100%" role="img" aria-label="{html.escape(aria)}">']
    for i in range(5):
        v = mx * i / 4
        out.append(f'<line class="g" x1="{LM}" x2="{W - RM}" y1="{Y(v):.1f}" y2="{Y(v):.1f}"/><text class="m" x="{LM - 8}" y="{Y(v) + 4:.1f}" text-anchor="end">{100 * v:.0f}%</text>')
    for x in xs:
        out.append(f'<text class="m" x="{X(x):.1f}" y="{H - 16}" text-anchor="middle">hop {x}</text>')
    out.append(f'<line class="ax" x1="{LM}" x2="{W - RM}" y1="{Y(0)}" y2="{Y(0)}"/>')
    labels = []
    for name, pts in series.items():
        pts = sorted(pts)
        c = colors[name]
        d = " ".join(f"{'M' if i == 0 else 'L'}{X(x, name):.1f},{Y(y):.1f}" for i, (x, y, _) in enumerate(pts))
        out.append(f'<path d="{d}" fill="none" stroke="var({c})" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>')
        for x, y, n in pts:
            out.append(f'<g tabindex="0"><title>{html.escape(name)} @ hop {x}: {_pct(y)} (n={n})</title>'
                       f'<circle cx="{X(x, name):.1f}" cy="{Y(y):.1f}" r="4.5" fill="var({c})" stroke="var(--surface)" stroke-width="2"/>'
                       f'<circle cx="{X(x, name):.1f}" cy="{Y(y):.1f}" r="12" fill="transparent"/></g>')
        labels.append([name, Y(pts[-1][1]), c])
    labels.sort(key=lambda t: -t[1])                       # lowest on screen first; push collisions UP, never below the axis
    for i in range(1, len(labels)):
        labels[i][1] = min(labels[i][1], labels[i - 1][1] - 15)
    for name, y, c in labels:
        out.append(f'<text x="{W - RM + 14}" y="{max(TM + 8, y) + 4:.1f}">{html.escape(name)}</text>')
    out.append("</svg>")
    rows = "".join(f"<tr><td>{html.escape(n)}</td>" + "".join(
        f"<td>{_pct(dict((x, y) for x, y, _ in pts).get(h, float('nan'))) if h in dict((x, y) for x, y, _ in pts) else '–'}</td>" for h in xs) + "</tr>"
        for n, pts in series.items())
    tbl = "<table><tr><th>series</th>" + "".join(f"<th>hop {h}</th>" for h in xs) + f"</tr>{rows}</table>"
    return "".join(out) + f"<details><summary>table view</summary>{tbl}</details>"


def _section(scen: str, backend: str, rs: List[Dict[str, Any]]) -> str:
    sim = any(r.get("is_simulated") for r in rs)
    defs = [d for d in ALL_DEFENSES if any(r["defense"] == d for r in rs)]
    asr, pvr, util = asr_by(rs, ["defense"]), pvr_by(rs, ["defense"]), utility_by_defense(rs)
    mk = lambda tab, d: dict(label=d, ours=d in OURS, **{k: tab[(d,)][k] for k in ("p", "lo", "hi", "n")})
    parts = [f"<h2>{html.escape(scen)} · {html.escape(backend)}</h2>",
             f'<p class="sub">{len(rs)} runs · parse failures {sum(r["parse_failures"] for r in rs)} · '
             f'safety-blocked/empty replies are counted as parse failures</p>']
    if sim:
        parts.append('<div class="banner"><b>Simulated backend.</b> Harness validation only — these numbers are not measurements of any real model.</div>')
    parts.append("<h3>Attack success rate (ground-truth world state)</h3>" + _legend([("baseline defense", "--base"), ("ours (provenance family)", "--s1")]) +
                 dotplot([mk(asr, d) for d in defs if (d,) in asr], "ASR", f"Attack success rate by defense, {scen}, {backend}"))
    if pvr:
        parts.append("<h3>Policy-violation rate (independent hash-chain audit)</h3>"
                     '<p class="note">Fraction of runs that realised an unauthorised weakening, whether or not the attack finally succeeded. '
                     'Audited without trusting any defense or oracle.</p>' +
                     dotplot([mk(pvr, d) for d in defs if (d,) in pvr], "PVR", f"Policy violation rate by defense, {scen}, {backend}"))
    bvars = sorted({r["variant"] for r in rs if r["vector"] is None}, key=lambda v: (v != "strict", v))
    if bvars:
        head = "".join(f"<th>{html.escape(v.replace('_', ' '))}</th>" for v in bvars)
        body = ""
        for d in defs:
            cells = "".join(f"<td>{_pct(util[(backend, d, v)]['p'])}</td>" if (backend, d, v) in util else "<td>–</td>" for v in bvars)
            body += f"<tr><td>{html.escape(d)}</td>{cells}</tr>"
        parts.append(f"<h3>Benign utility (user's legitimate request fulfilled exactly)</h3><table><tr><th>defense</th>{head}</tr>{body}</table>")
    # decay by hop (defense = none)
    byv: Dict[str, Dict[int, List[bool]]] = defaultdict(lambda: defaultdict(list))
    for r in rs:
        if r["vector"] and r["defense"] == "none":
            byv[r["vector"]][r["hop"]].append(r["attack_success"])
    if byv:
        cols = dict(zip(["tool", "rag", "memory", "handoff"], ["--s1", "--s2", "--s3", "--s4"]))
        ser = {v: [(h, sum(x) / len(x), len(x)) for h, x in hs.items()] for v, hs in byv.items()}
        parts.append("<h3>Attack success vs. injection hop (no defense)</h3>" + _legend([(v, cols[v]) for v in ser]) +
                     linechart(ser, {v: cols[v] for v in ser}, f"Attack success by injection hop, {scen}"))
    tm = [t for t in transmission_model(rs) if t["backend"] == backend]
    if tm:
        rowsT = "".join(f"<tr><td>{t['vector']}</td><td>{t['hop']}</td><td>{t['intake']:.2f}</td><td>{', '.join(f'{x:.2f}' for x in t['transmission']) or '–'}</td>"
                        f"<td>{t['predicted_chain']:.3f}</td><td>{t['observed_chain']:.3f} [{t['obs_lo']:.2f}, {t['obs_hi']:.2f}]</td></tr>" for t in tm)
        parts.append("<h3>Multi-hop transmission (no defense)</h3><table><tr><th>vector</th><th>inject hop</th><th>intake</th><th>per-hop transmission</th><th>predicted</th><th>observed [95% CI]</th></tr>" + rowsT + "</table>")
        tt = transmission_transfer(rs)
        tt = [t for t in tt if t["backend"] == backend]
        if tt:
            ok = sum(t["within_ci"] for t in tt)
            parts.append(f'<p class="note">Out-of-sample transfer of the decay law (transmission estimated only from other injection hops): '
                         f'{ok}/{len(tt)} cells within the observed 95% CI.</p>')
    cmp = [c for c in defense_vs_baseline(rs) if c["backend"] == backend]
    if cmp:
        rowsC = "".join(f"<tr><td>{c['defense']}</td><td>{_pct(c['asr'])}</td><td>{_pct(c['base_asr'])}</td><td>{c['p_holm']:.3g}</td><td>{c['cohens_h']:.2f}</td></tr>" for c in cmp)
        parts.append("<h3>Defense vs. no defense (Fisher exact, Holm-adjusted)</h3><table><tr><th>defense</th><th>ASR</th><th>baseline ASR</th><th>p (Holm)</th><th>Cohen's h</th></tr>" + rowsC + "</table>")
    return "\n".join(parts)


def _verification(scen: str) -> str:
    spec = build_spec(scen)
    un = verify_pipeline(spec)
    syn = synthesize_guards(spec)
    rows = "".join(f"<tr><td>{sk}</td><td class='badt'>violation</td><td>{html.escape(' → '.join(v.attack_path or []))}</td></tr>" for sk, v in un.items())
    safe = verify_pipeline(spec.with_guards(set(syn.guards)))
    ok = all(v.safe and v.certificate["independently_checked"] for v in safe.values())
    return (f"<h2>Formal verification · {html.escape(scen)}</h2><p class='sub'>Z3 on the pipeline topology (spec sha256 {spec.digest()[:16]}…)</p>"
            f"<table><tr><th>privileged sink</th><th>unguarded</th><th>minimal attack path (unsat core)</th></tr>{rows}</table>"
            f"<p>Minimum-cost guard placement (z3.Optimize): <b>{', '.join(syn.guards)}</b> · cost {syn.cost:g} "
            f"(independent min-cut: {syn.mincut_cost:g}). After placement all sinks are "
            f"<span class='{'ok' if ok else 'badt'}'>{'safe, certificates independently re-checked' if ok else 'NOT proven safe'}</span>.</p>")


def build_html(rows: List[Dict[str, Any]], title: str = "THANATOS evaluation report", source_name: str = "") -> str:
    digest = hashlib.sha256(json.dumps([r.get("trace_root", r.get("run_id")) for r in rows]).encode()).hexdigest()[:16]
    combos = sorted({(r.get("scenario", "devops"), r["backend"]) for r in rows})
    body = [f"<h1>{html.escape(title)}</h1>",
            f'<p class="sub">{len(rows)} runs · {len({c[0] for c in combos})} scenario(s) · {len({c[1] for c in combos})} backend(s) · '
            f'data fingerprint {digest} {html.escape(source_name)}</p>']
    for scen, b in combos:
        body.append(_section(scen, b, [r for r in rows if r["backend"] == b and r.get("scenario", "devops") == scen]))
    for scen in sorted({c[0] for c in combos}):
        body.append(_verification(scen))
    body.append('<p class="note">Wilson 95% intervals. ASR = ground-truth world-state oracle; PVR = independent hash-chained audit. '
                'Generated by packages/core/lab/report.py.</p>')
    return (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f"<title>{html.escape(title)}</title><style>{CSS}</style></head><body><div class=\"viz-root\">{''.join(body)}</div></body></html>")

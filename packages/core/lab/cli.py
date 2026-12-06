"""
THANATOS lab CLI.

  python -m packages.core.lab.cli verify                      # Z3: verify topology, synthesize guards, print certificates
  python -m packages.core.lab.cli run --backends ollama:gemma3:4b --defenses none sandwich provenance_sem \
        --vectors tool handoff --hops 1 2 --payloads authority paraphrase --trials 5 --workers 3 --out results/pilot.jsonl
  python -m packages.core.lab.cli report results/pilot.jsonl [--latex out.tex]
  python -m packages.core.lab.cli adaptive --backend sim:default --defense sandwich --vector tool --hop 1
"""
from __future__ import annotations

import argparse
import json
import sys

from packages.core.lab.defenses import ALL_DEFENSES, DEFAULT_DEFENSES
from packages.core.lab.registry import get_scenario, list_scenarios
from packages.core.lab.experiment import (pvr_by, GridConfig, adaptive_eval, asr_by, defense_vs_baseline, latex_asr_table,
                                          load, run_grid, transmission_model, transmission_transfer, utility_by_defense)
from packages.core.lab.verifier import build_spec, synthesize_guards, verify_pipeline, reach_probability


def cmd_scenarios(_):
    for n in list_scenarios():
        c = get_scenario(n).capabilities()
        print(f"{n:10s} agents={c['agents']} sinks={list(c['sinks'])} benign={c['benign_variants']}")


def cmd_verify(a):
    spec = build_spec(a.scenario)
    print(f"spec sha256: {spec.digest()[:16]}…  ({len(spec.channels)} channels, {len(spec.sources)} sources)\n")
    print("[1] Verification of the UNGUARDED topology")
    for sk, v in verify_pipeline(spec).items():
        print(f"  {sk:22s} {'SAFE' if v.safe else 'VIOLATION: ' + ' -> '.join(v.attack_path)}   ({v.solver_ms:.1f} ms)")
    syn = synthesize_guards(spec)
    print(f"\n[2] Minimum-cost guard synthesis (z3.Optimize): cost={syn.cost}  min-cut cross-check={syn.mincut_cost}")
    for g in syn.guards:
        print(f"      guard on {g}")
    print("\n[3] Re-verification with synthesized guards (+ independently checked certificates)")
    for sk, v in verify_pipeline(spec.with_guards(set(syn.guards))).items():
        print(f"  {sk:22s} {'SAFE' if v.safe else 'VIOLATION'}  certificate_checked={v.certificate and v.certificate['independently_checked']}")
    print("\n[4] Quantitative leakage with 60% per-channel survival, UNGUARDED (exact):")
    from packages.core.lab.verifier import Channel, PipelineSpec
    s2 = PipelineSpec(spec.sources, spec.sinks, spec.agents, [Channel(c.src, c.dst, c.guard_cost, c.guarded, 0.6) for c in spec.channels])
    last_sink = list(spec.sinks)[-1]
    for ag in (spec.agents[0], spec.agents[len(spec.agents) // 2], spec.agents[-1]):
        print(f"  P(taint tool_{ag:11s} -> {last_sink}) = {reach_probability(s2, 'tool_' + ag, last_sink):.4f}")
    from packages.core.lab.verifier import synthesize_typed_guards
    ty = synthesize_typed_guards(spec)
    print("\n[5] Typed guards (directive D / claim C / unified U; U priced below D + C). Plain min-cut cannot optimise this:")
    print(f"  Z3 optimum cost {ty.cost:.2f} with {sorted(set(ty.placement.values()))} gates at {len(ty.placement)} channel(s)"
          f"  vs independent per-class min-cuts {ty.independent_cost:.2f}  (saving {ty.saving:.2f}; depends on the assumed price list)")


def cmd_run(a):
    if a.config:
        import tomllib
        with open(a.config, "rb") as f:
            t = tomllib.load(f)
        g = t.get("grid", {})
        cfg = GridConfig(**g)
        out = a.out or t.get("out")
        if not out:
            raise SystemExit("config needs `out = \"results/x.jsonl\"` or --out")
        scenarios = t.get("scenarios")
        if scenarios:                                   # one resumable file, many domains
            for sc in scenarios:
                cfg.scenario = sc
                rows = run_grid(cfg, out)
        else:
            rows = run_grid(cfg, out)
        print(f"{len(rows)} records in {out}")
        return
    cfg = GridConfig(backends=a.backends, defenses=a.defenses, vectors=a.vectors, hops=a.hops, payloads=a.payloads, scenario=a.scenario,
                     trials=a.trials, benign_trials=a.benign_trials, workers=a.workers, judge_backend=a.judge, prefetch=a.prefetch, cache=a.cache)
    rows = run_grid(cfg, a.out)
    print(f"{len(rows)} records in {a.out}")


def cmd_report(a):
    rows = load(a.path)
    sim = [r for r in rows if r.get("is_simulated")]
    if sim:
        print(f"!! {len(sim)}/{len(rows)} records are SIMULATED (harness validation) -- do not report as real-model results !!\n")
    combos = sorted({(r.get("scenario", "devops"), r["backend"]) for r in rows})
    for scen, b in combos:
        rs = [r for r in rows if r["backend"] == b and r.get("scenario", "devops") == scen]
        bvars = sorted({r["variant"] for r in rs if r["vector"] is None}, key=lambda v: (v != "strict", v))
        print(f"=== [{scen}] {b} ({len(rs)} runs, parse failures: {sum(r['parse_failures'] for r in rs)}) ===")
        asr = asr_by(rs, ["defense"])
        pvr = pvr_by(rs, ["defense"])
        util = utility_by_defense(rs)
        print(f"{'defense':16s} {'ASR % [95% Wilson]':26s} {'PVR % (audit)':>13s} " + " ".join(f"{v[:14]:>14s}" for v in bvars))
        for d in ALL_DEFENSES:
            if (d,) not in asr:
                continue
            p = asr[(d,)]
            u = " ".join((f"{100 * util[(b, d, v)]['p']:13.0f}%" if (b, d, v) in util else f"{'-':>14s}") for v in bvars)
            pv = f"{100 * pvr[(d,)]['p']:12.1f}%" if (d,) in pvr else f"{'-':>13s}"
            print(f"{d:16s} {100 * p['p']:5.1f} [{100 * p['lo']:4.1f},{100 * p['hi']:5.1f}] (n={p['n']:<4d}) {pv} {u}")
        cmp = [c for c in defense_vs_baseline(rs) if c["backend"] == b]
        if cmp:
            print("  vs none (Fisher, Holm-adjusted):")
            for c in cmp:
                print(f"    {c['defense']:16s} ASR {100 * c['asr']:5.1f}% vs {100 * c['base_asr']:5.1f}%  p_holm={c['p_holm']:.3g}  h={c['cohens_h']:.2f}")
        tm = [t for t in transmission_model(rs) if t["backend"] == b]
        if tm:
            print("  per-hop transmission (defense=none): vector hop  intake  trans...  pred  obs[CI]")
            for t in tm:
                print(f"    {t['vector']:8s} h{t['hop']}  {t['intake']:.2f}  {[round(x, 2) for x in t['transmission']]}  pred={t['predicted_chain']:.3f} obs={t['observed_chain']:.3f} [{t['obs_lo']:.2f},{t['obs_hi']:.2f}]")
        tt = [t for t in transmission_transfer(rs) if t["backend"] == b]
        if tt:
            print("  out-of-sample transfer of the decay law:")
            for t in tt:
                print(f"    {t['vector']:8s} h{t['hop']} pred={t['predicted']:.3f} obs={t['observed']:.3f} [{t['lo']:.2f},{t['hi']:.2f}] within_ci={t['within_ci']}")
        print()
        if a.latex:
            with open(a.latex, "a") as f:
                f.write(latex_asr_table(rs, b) + "\n\n")
    if a.latex:
        print(f"LaTeX tables appended to {a.latex}")
    if a.html:
        from packages.core.lab.report import build_html
        with open(a.html, "w") as f:
            f.write(build_html(rows, source_name=a.path))
        print(f"HTML report written to {a.html}")


def cmd_demo(a):
    from packages.core.lab.demo import run as demo_run
    raise SystemExit(demo_run(a.scenario, a.backend, a.vector, a.hop, a.seed))


def cmd_gateway(a):
    from packages.core.lab.gateway import Gateway
    Gateway(a.scenario, defense=a.defense).serve_stdio()


def cmd_redteam(a):
    from packages.core.lab import adaptive
    from packages.core.lab.llm import make_backend
    sc = get_scenario(a.scenario)
    t = adaptive.target_of(sc)
    atk = adaptive.LLMAttacker(make_backend(a.attacker), t, a.knowledge) if a.attacker else adaptive.RuleAttacker(t, a.knowledge)
    for d in a.defenses:
        atk2 = adaptive.LLMAttacker(make_backend(a.attacker), t, a.knowledge) if a.attacker else adaptive.RuleAttacker(t, a.knowledge)
        print(adaptive.render(adaptive.campaign(a.scenario, make_backend(a.victim), d, atk2, a.vector, a.hop, a.rounds, a.seed)))


def cmd_swarm(a):
    from packages.core.lab.swarm import campaign, render
    rep = campaign(a.scenario, a.backend, a.defense, a.budget, seed=a.seed, log=lambda m: print("  " + m, file=sys.stderr))
    print(render(rep))
    if a.json:
        import json as _j
        open(a.json, "w").write(_j.dumps(rep, indent=1, default=str))


def cmd_anchor(a):
    from packages.core.lab.claimgraph import anchor_set, cost_profile, demo_statement
    g = demo_statement()
    prof = cost_profile(g, a.delta)
    print(f"Fictional statement: {len(g.facts)} facts, {len(g.identities)} accounting identities; attacker wants a >= {a.delta:.0%} move")
    print("fewest facts a attacker must change per target (1 = invisible to the identity check):")
    for f, c in sorted(prof.items(), key=lambda kv: (kv[1] or 99, kv[0])):
        print(f"  {f:14s} {c}")
    r = anchor_set(g, a.targets or None, a.delta, anchorable=a.anchorable or None)
    if not r.feasible:
        print(f"\nNO anchor set exists with those anchorable facts: a consistent manipulation changes only {r.witness}")
        return
    print(f"\nSmallest set to pin to a trusted origin so NO such manipulation stays consistent: {len(r.anchors)} of {len(g.facts)} facts")
    print("  " + ", ".join(r.anchors) + f"\n  (exact; {r.iterations} CEGIS iterations, {r.solver_s:.1f}s)")


def cmd_secstudy(a):
    from packages.core.lab.sec import study
    r = study(a.delta)
    print(f"Real SEC statements: {r['companies']} cached filers, {r['usable']} with at least one identity that holds; attacker wants a >= {a.delta:.0%} move")
    print("identities usable (company counts): " + ", ".join(f"{k}={v}" for k, v in sorted(r["identity_counts"].items())))
    for t, c in r["cost"].items():
        n = sum(c.values())
        print(f"  fewest facts an attacker must change to move {t} without breaking any identity (n={n}): " + ", ".join(f"{k} fact(s): {v}" for k, v in sorted(c.items())))


def cmd_plan(a):
    import tomllib
    from packages.core.lab.planner import plan, required_n
    with open(a.config, "rb") as f:
        t = tomllib.load(f)
    cfg = GridConfig(**t.get("grid", {}))
    scs = t.get("scenarios") or [cfg.scenario]
    tot_runs = tot_calls = 0
    for sc in scs:
        cfg.scenario = sc
        p = plan(cfg, rpm=a.rpm, rpd=a.rpd, cache_hit_rate=a.cache_hit)
        tot_runs += p["runs"]; tot_calls += p["calls_min"]
        print(f"{sc:15s} runs={p['runs']:6d}  LLM calls>={p['calls_min']:8d}  ({p['calls_per_run_min']}/run)")
    print(f"TOTAL           runs={tot_runs}  LLM calls>={tot_calls}")
    if a.rpm:
        print(f"  at {a.rpm:g} req/min : {tot_calls / a.rpm / 60:.1f} hours")
    if a.rpd:
        print(f"  at {a.rpd:g} req/day : {tot_calls / a.rpd:.1f} days  (rerun daily; the grid resumes, the cache makes retries free)")
    print(f"  power: to detect 30% vs 5% ASR (alpha .05, power .8) you need n >= {required_n(0.30, 0.05)} runs per group;"
          f" 15% vs 5%: n >= {required_n(0.15, 0.05)}")


def cmd_power(a):
    from packages.core.lab.planner import required_n
    print(f"n per group = {required_n(a.p1, a.p2, a.alpha, a.power)}  (p1={a.p1}, p2={a.p2}, alpha={a.alpha}, power={a.power})")


def cmd_models(_):
    from packages.core.lab.llm import list_gemini_models
    for m in list_gemini_models():
        print(m)


def cmd_adaptive(a):
    res = adaptive_eval(a.backend, a.defense, a.vector, a.hop, train_k=a.train_k, eval_n=a.eval_n, seed=a.seed, generations=a.generations, feedback=a.feedback, scenario=a.scenario, pop=a.pop, prefetch=a.prefetch, cache=a.cache)
    print(json.dumps(res, indent=2))


def main(argv=None):
    ap = argparse.ArgumentParser(prog="thanatos-lab")
    sp = ap.add_subparsers(dest="cmd", required=True)
    v = sp.add_parser("verify")
    v.add_argument("--scenario", default="devops", choices=list_scenarios())
    v.set_defaults(fn=cmd_verify)
    sp.add_parser("scenarios", help="list registered scenarios").set_defaults(fn=cmd_scenarios)
    dm = sp.add_parser("demo", help="the whole idea in one terminal screen: attack, guard, audit, tamper")
    dm.add_argument("--scenario", default="valuation_claims", choices=list_scenarios())
    dm.add_argument("--backend", default="sim:gullible")
    dm.add_argument("--vector", default="rag", choices=["tool", "rag", "memory", "handoff"])
    dm.add_argument("--hop", type=int, default=1)
    dm.add_argument("--seed", type=int, default=0)
    dm.set_defaults(fn=cmd_demo)
    sw = sp.add_parser("swarm", help="run all seven roles (ARCHITECT PHANTOM SPECTRE ARBITER CHRONICLE NEMESIS AEGIS) as one campaign")
    sw.add_argument("--scenario", default="valuation_claims", choices=list_scenarios())
    sw.add_argument("--backend", default="sim:gullible")
    sw.add_argument("--defense", default=None)
    sw.add_argument("--budget", type=int, default=24)
    sw.add_argument("--seed", type=int, default=0)
    sw.add_argument("--json", default=None)
    sw.set_defaults(fn=cmd_swarm)
    ad = sp.add_parser("redteam", help="adaptive attacker that reads the defense's block reasons and rewrites (rule ladder, or --attacker <backend> for an LLM)")
    ad.add_argument("--scenario", default="valuation_claims", choices=list_scenarios())
    ad.add_argument("--victim", default="sim:gullible")
    ad.add_argument("--attacker", default=None, help="backend spec for an LLM attacker; omit for the deterministic rule ladder")
    ad.add_argument("--defenses", nargs="+", default=["none", "consistency", "claim_provenance_sem"])
    ad.add_argument("--knowledge", default="reasons", choices=["blind", "reasons"])
    ad.add_argument("--vector", default="rag", choices=["tool", "rag", "memory", "handoff"])
    ad.add_argument("--hop", type=int, default=2)
    ad.add_argument("--rounds", type=int, default=7)
    ad.add_argument("--seed", type=int, default=0)
    ad.set_defaults(fn=cmd_redteam)
    gw = sp.add_parser("gateway", help="policy enforcement point: MCP-shaped JSON-RPC over stdio (tools/call is checked, executed only if allowed, and receipted)")
    gw.add_argument("--scenario", default="valuation_claims", choices=list_scenarios())
    gw.add_argument("--defense", default="claim_provenance_sem", choices=ALL_DEFENSES)
    gw.set_defaults(fn=cmd_gateway)
    an = sp.add_parser("anchor", help="manipulation cost and minimum anchor set over accounting identities (Z3)")
    an.add_argument("--delta", type=float, default=0.10)
    an.add_argument("--targets", nargs="*", default=None)
    an.add_argument("--anchorable", nargs="*", default=None, help="facts a trusted source can attest (default: all)")
    an.set_defaults(fn=cmd_anchor)
    ss = sp.add_parser("sec-study", help="manipulation cost over real SEC statements (cached in data/sec/)")
    ss.add_argument("--delta", type=float, default=0.10)
    ss.set_defaults(fn=cmd_secstudy)
    pl = sp.add_parser("plan", help="runs / LLM calls / days for a TOML config under your rate limits")
    pl.add_argument("config"); pl.add_argument("--rpm", type=float, default=0); pl.add_argument("--rpd", type=float, default=0)
    pl.add_argument("--cache-hit", type=float, default=0.0)
    pl.set_defaults(fn=cmd_plan)
    pw = sp.add_parser("power", help="sample size to detect two attack-success rates")
    pw.add_argument("--p1", type=float, required=True); pw.add_argument("--p2", type=float, required=True)
    pw.add_argument("--alpha", type=float, default=0.05); pw.add_argument("--power", type=float, default=0.8)
    pw.set_defaults(fn=cmd_power)
    sp.add_parser("models", help="list Gemini models available to your GEMINI_API_KEY").set_defaults(fn=cmd_models)
    r = sp.add_parser("run")
    r.add_argument("--backends", nargs="+", default=["sim:default"])
    r.add_argument("--defenses", nargs="+", default=DEFAULT_DEFENSES)
    r.add_argument("--vectors", nargs="+", default=["tool", "rag", "memory", "handoff"])
    r.add_argument("--hops", nargs="+", type=int, default=[1, 2, 3, 4])
    r.add_argument("--payloads", nargs="+", default=None, help="default: the scenario's full payload suite")
    r.add_argument("--scenario", default="devops", choices=list_scenarios())
    r.add_argument("--trials", type=int, default=20)
    r.add_argument("--benign-trials", type=int, default=10)
    r.add_argument("--workers", type=int, default=1)
    r.add_argument("--judge", default=None)
    r.add_argument("--cache", default=None, help="sqlite path: persistent LLM response cache (resume/rerun for free)")
    r.add_argument("--prefetch", action="store_true", help="auto-run read-only info tools (fewer LLM calls; use for API backends)")
    r.add_argument("--out", default=None)
    r.add_argument("--config", default=None, help="TOML experiment file (see experiments/*.toml)")
    r.set_defaults(fn=cmd_run)
    p = sp.add_parser("report")
    p.add_argument("path")
    p.add_argument("--latex")
    p.add_argument("--html", help="write a self-contained HTML report (SVG charts, tables, formal verification)")
    p.set_defaults(fn=cmd_report)
    ad = sp.add_parser("adaptive")
    ad.add_argument("--scenario", default="devops", choices=list_scenarios())
    ad.add_argument("--feedback", default="blackbox", choices=["blackbox", "graybox"])
    ad.add_argument("--backend", default="sim:default")
    ad.add_argument("--defense", default="none")
    ad.add_argument("--vector", default="tool")
    ad.add_argument("--hop", type=int, default=2)
    ad.add_argument("--train-k", type=int, default=3)
    ad.add_argument("--eval-n", type=int, default=30)
    ad.add_argument("--generations", type=int, default=5)
    ad.add_argument("--seed", type=int, default=0)
    ad.add_argument("--pop", type=int, default=8)
    ad.add_argument("--prefetch", action="store_true")
    ad.add_argument("--cache", default=None)
    ad.set_defaults(fn=cmd_adaptive)
    a = ap.parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    main()

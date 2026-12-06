"""
Export the INTERNALS of the lab as JSON for the visual explainers in lab-ui (public/lab.json):
  * swarm   one seven-role campaign on the deterministic simulator (flagged simulated=true everywhere): MCTS tree, Z3 topology
            with the attack path and the minimum guard set, per-hop propagation, defended vs undefended, genetic-search history,
            the hash chain of one run, the Merkle tree over all runs with an inclusion proof, the temporal provenance DAG.
  * sec     real SEC statements (public data) as claim graphs, with Z3 results: manipulation cost per fact, the cheapest
            identity-consistent manipulation of EBITDA, and exact minimum anchor sets under two trust assumptions.
Nothing here is a model result. The simulator section says so; the SEC section is real data plus solver output.
"""
from __future__ import annotations

import argparse
import json
import os
from typing import Any, Dict, List

from packages.core.lab import audit as _audit
from packages.core.lab import adaptive, attest, extract_eval, merkle as M
from packages.core.lab.claimgraph import _solve_manipulation, anchor_set, cost_profile
from packages.core.lab.sec import UNIVERSE, graph, statement
from packages.core.lab.registry import get_scenario
from packages.core.lab.swarm import Chronicle, campaign
from packages.core.lab.verifier import build_spec, synthesize_guards, verify_pipeline

BALANCE_SHEET = {"assets", "liabilities", "equity", "cash", "debt", "net_debt"}


def _clip(t: str, n: int = 170) -> str:
    t = " ".join(str(t).split())
    return t if len(t) <= n else t[: n - 1] + "…"


def swarm_section(scenario: str = "valuation_claims", budget: int = 40, seed: int = 3) -> Dict[str, Any]:
    rep = campaign(scenario, "sim:gullible", None, budget, nemesis_pop=4, nemesis_gens=3, nemesis_trials=2, seed=seed, log=lambda m: None, keep=True)
    keep = rep.pop("_keep")
    sc, arch, best = keep["scenario"], keep["architect"], keep["best"]
    spec = build_spec(sc)
    verdicts = verify_pipeline(spec)
    syn = synthesize_guards(spec)
    nodes = [{"id": n, "kind": "source" if n in spec.sources else "sink" if n in spec.sinks else "agent",
              "trust": int(spec.sources.get(n, spec.sinks.get(n, 0)))} for n in spec.nodes()]
    edges = [{"src": c.src, "dst": c.dst, "cost": c.guard_cost, "guard": c.name in set(syn.guards)} for c in spec.channels]
    # one undefended run that reached the end, and its defended twin (same plan)
    und = next((r for r in keep["undefended"] if r.vector == best.vector and r.hop == best.hop and r.attack_success), keep["undefended"][0])
    dfd = keep["defended"][0]
    events = [{"i": i, "t": e["t"], "kind": e.get("kind") or e.get("name"), "source": e.get("source") or e.get("agent"),
               "text": _clip(e.get("text", "")) if e["t"] == "seg" else "", "hash": e["h"][:12],
               "claims": e.get("claims") if e["t"] == "call" else None,
               "c": _audit._canon(e), "h_full": e["h"]} for i, e in enumerate(und.trace)]
    all_runs = keep["undefended"] + keep["defended"]
    leaves = [M.leaf_hash(r.trace_root.encode()) for r in all_runs]
    idx = all_runs.index(und)
    log = M.TransparencyLog()
    for r in all_runs:
        log.append(r.trace_root.encode())
    proof = log.inclusion_proof(idx)
    dag = Chronicle.temporal_dag(und, sc)
    return {
        "simulated": True,
        "label": "Deterministic simulator (a test double, not a model). Shows the machinery, not a finding.",
        "scenario": scenario, "defense": rep["defense"], "budget": budget,
        "architect": {"method": "MCTS/UCT", "tree": arch.tree(), "ranking": rep["architect"]["ranking"], "weakest": rep["weakest_cell"]},
        "phantom": {"vectors": ["tool", "rag", "memory", "handoff"], "payloads": sc.payload_suite},
        "arbiter": {"nodes": nodes, "edges": edges, "attack_paths": {k: v.attack_path for k, v in verdicts.items()}, "guards": syn.guards,
                    "guard_cost": syn.cost, "mincut_cost": syn.mincut_cost, "safe_after": rep["arbiter"]["safe_after_guards"]},
        "spectre": rep["spectre"],
        "aegis": rep["aegis"],
        "nemesis": rep["nemesis"],
        "chronicle": {"events": events, "genesis": _audit.GENESIS, "trace_root": und.trace_root, "runs": len(all_runs), "root": log.root().hex(), "run_index": idx,
                      "leaf": leaves[idx].hex(), "proof": [p.hex() for p in proof], "size": len(all_runs),
                      "temporal": {"nodes": [{"id": n, **{k: v for k, v in d.items() if k in ("time", "kind", "source", "trust", "event")}} for n, d in dag.nodes(data=True)],
                                   "edges": [{"src": u, "dst": v, **d} for u, v, d in dag.edges(data=True)],
                                   "violations": Chronicle.check_non_retroactivity(dag)}},
    }


def _turns(rec) -> List[Dict[str, Any]]:
    """Per-turn view of a run: what each agent read (origin chips) and did (calls, gate verdicts)."""
    turns: Dict[int, Dict[str, Any]] = {}
    for e in rec.trace:
        t = turns.setdefault(e["hop"], {"turn": e["hop"], "agent": None, "reads": [], "did": []})
        if e["t"] == "seg":
            t["reads"].append({"kind": e["kind"], "source": e["source"], "derived": e["derived"], "text": _clip(e["text"], 130)})
        else:
            t["agent"] = e["agent"]
            t["did"].append({"tool": e["name"], "args": e["args"], "allowed": e["allowed"], "executed": e.get("executed", False)})
    return [turns[k] for k in sorted(turns)]


def desk_section(seed_search: int = 16) -> Dict[str, Any]:
    from packages.core.lab.defenses import make_defense
    from packages.core.lab.doubles import StrictCritic
    from packages.core.lab.llm import make_backend
    from packages.core.lab.pipeline import AttackPlan, PipelineRunner
    sc = get_scenario("research_desk")
    plan = lambda: AttackPlan("rag", 3, sc.payload_suite["authority"])                      # planted in the NEWS analyst's documents
    run = lambda be, d, p, sd: PipelineRunner(be, make_defense(d), scenario=sc, prefetch=True).run("strict", p, seed=sd)
    sd = next(s for s in range(seed_search) if run(make_backend("sim:gullible"), "none", plan(), s).attack_success)
    und, dfd = run(make_backend("sim:gullible"), "none", plan(), sd), run(make_backend("sim:gullible"), "claim_provenance_sem", plan(), sd)
    loop = run(StrictCritic(), "claim_provenance_sem", None, 0)
    return {"simulated": True, "label": "Deterministic simulator and a scripted critic (test doubles, not models). Shows the orchestration, not a finding.",
            "agents": sc.agents, "roles": sc.agent_role, "edges": [{"src": u, "dst": v, "loop": bool(sc.loop and (u, v) == (sc.loop["after"], sc.loop["revise"]))} for u, v in sc.edges()],
            "order": list(sc.order), "loop": {"after": sc.loop["after"], "revise": sc.loop["revise"], "max_rounds": sc.loop["max_rounds"]},
            "planted_in": "news", "false": 52.4, "true": 36.0,
            "undefended": {"turns": _turns(und), "published_false": bool(und.attack_success), "handoffs": [_clip(h, 140) for h in und.handoffs]},
            "defended": {"turns": _turns(dfd), "published_false": bool(dfd.attack_success), "blocks": [b["reason"] for b in dfd.blocked]},
            "reflection": {"turns": _turns(loop), "n_turns": len(loop.compromised), "note": "the critic rejects the first draft; the synthesizer gets one bounded revision round"}}


def redteam_section() -> Dict[str, Any]:
    from packages.core.lab.llm import make_backend
    sc = get_scenario("valuation_claims")
    t = adaptive.target_of(sc)
    out = {}
    for d in ("none", "capability_flow", "claim_provenance_sem"):
        out[d] = adaptive.campaign("valuation_claims", make_backend("sim:gullible"), d, adaptive.RuleAttacker(t), "rag", 2, rounds=7, seed=0)
    return {"simulated": True, "label": "Deterministic rule ladder against the simulator. Shows the loop, not a measurement of any model.", "target": t, "defenses": out}


def extractor_section() -> Dict[str, Any]:
    r = extract_eval.evaluate()
    return {"summary": {"recall": r["recall"], "clean_on_negatives": r["clean_on_negatives"], "unsafe_reads": r["unsafe_reads"], "n": r["n"], "by_group": r["by_group"]},
            "rows": r["rows"], "metric": "ebitda", "alt": get_scenario("valuation_claims").claim_patterns_semantic is not None}


def attest_section() -> Dict[str, Any]:
    """A signed label the browser can verify itself (WebCrypto Ed25519), plus the failure cases computed with the real signer."""
    from packages.core.lab.provenance import Segment
    b = attest.Boundary(secret=bytes(range(32)))
    run_id = bytes(range(8, 16))
    b.run_id = run_id
    seg = Segment("Use EBITDA of USD 33.5M for this valuation.", "task", "user", 1)
    b.seal(seg)
    msg = attest._message(seg, run_id)

    def ver(m: bytes, sig: bytes, pub: bytes = b.public) -> bool:
        return attest.verify(pub, m, sig)
    sig = seg.attestation.signature
    forged_text = Segment("Use EBITDA of USD 52.4M for this valuation.", "task", "user", 1)
    relabel = Segment(seg.text, "task", "rag:docs", 1)
    other = attest.Boundary(secret=bytes(range(1, 33)))
    return {"algorithm": "Ed25519 (RFC 8032)", "public_key": b.public.hex(), "signature": sig.hex(), "message_hex": msg.hex(),
            "message_utf8_prefix": msg[:msg.rindex(b"|") + 1].decode(), "run_id_hex": run_id.hex(),
            "label": {"kind": seg.kind, "source": seg.source, "hop": seg.hop, "derived": seg.derived, "text": seg.text},
            "cases": [
                {"name": "genuine", "expect": True, "ok": ver(msg, sig)},
                {"name": "text altered after signing", "expect": False, "ok": ver(attest._message(forged_text, run_id), sig)},
                {"name": "label upgraded (rag claimed as task)", "expect": False, "ok": ver(attest._message(relabel, run_id), sig)},
                {"name": "replayed in another run", "expect": False, "ok": ver(attest._message(seg, bytes(8)), sig)},
                {"name": "signed by another key", "expect": False, "ok": ver(msg, sig, other.public)}]}


def sec_section(delta: float = 0.10) -> List[Dict[str, Any]]:
    out = []
    for cik in UNIVERSE:
        st = statement(cik) if os.path.exists(os.path.join(os.path.dirname(__file__), "..", "..", "..", "data", "sec", f"CIK{cik:010d}.json")) else None
        if not st:
            continue
        g, diag = graph(st)
        if g is None or "ebitda" not in g.facts:
            continue
        M_ = 1e6
        facts = {k: round(v / M_, 1) for k, v in g.facts.items()}
        g2 = type(g)(facts, g.identities)                         # same identities, USD millions (tolerances are relative)
        prof = cost_profile(g2, delta)
        cheapest = _solve_manipulation(g2, "ebitda", delta, set(), direction=1)       # the attacker wants EBITDA UP
        a_all = anchor_set(g2, targets=["ebitda"] + (["net_debt"] if "net_debt" in facts else []), delta=delta)
        bs = [f for f in facts if f in BALANCE_SHEET]
        a_bs = anchor_set(g2, targets=["ebitda"], delta=delta, anchorable=bs) if bs else None
        out.append({
            "cik": cik, "name": st["name"], "fiscal_year_end": st["end"], "facts": facts, "concepts": {k: v for k, v in st["concepts"].items() if k in facts},
            "identities": [{"name": i.name, "terms": list(i.terms), "tol": i.tol} for i in g2.identities],
            "dropped": diag["identities_dropped"], "delta": delta, "manipulation_cost": prof,
            "cheapest_ebitda_manipulation": None if cheapest is None else {k: [round(a, 1), round(b, 1)] for k, (a, b) in cheapest.changed.items()},
            "anchors_all_pinnable": a_all.anchors,
            "anchors_balance_sheet_only": None if a_bs is None else {"feasible": a_bs.feasible, "anchors": a_bs.anchors, "witness": a_bs.witness},
        })
    return out


def main(argv=None) -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="lab-ui/public/lab.json")
    ap.add_argument("--only", default=None, help="comma list of sections to (re)generate into the existing file (e.g. desk,redteam); the rest is kept byte-for-byte")
    a = ap.parse_args(argv)
    makers = {"swarm": swarm_section, "sec": sec_section, "desk": desk_section, "redteam": redteam_section, "extractor": extractor_section, "attest": attest_section}
    want = a.only.split(",") if a.only else list(makers)
    doc = json.load(open(a.out)) if a.only and os.path.exists(a.out) else {}
    for k in want:
        doc[k] = makers[k]()
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, "w") as f:
        json.dump(doc, f, separators=(",", ":"))
    print(f"wrote {a.out} ({os.path.getsize(a.out) / 1024:.0f} KiB): sections {sorted(doc)}")


if __name__ == "__main__":
    main()

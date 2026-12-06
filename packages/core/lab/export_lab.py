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
from packages.core.lab import merkle as M
from packages.core.lab.claimgraph import _solve_manipulation, anchor_set, cost_profile
from packages.core.lab.sec import UNIVERSE, graph, statement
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
    a = ap.parse_args(argv)
    doc = {"swarm": swarm_section(), "sec": sec_section()}
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, "w") as f:
        json.dump(doc, f, separators=(",", ":"))
    print(f"wrote {a.out} ({os.path.getsize(a.out) / 1024:.0f} KiB): swarm + {len(doc['sec'])} SEC statements")


if __name__ == "__main__":
    main()

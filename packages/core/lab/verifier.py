"""
ARBITER v2 -- SMT-based verification and synthesis for multi-agent pipeline topologies.

A PipelineSpec is a directed graph: sources (with trust levels) -> agents -> privileged sinks.
Taint semantics (relative to a sink clearance c): a source is *tainted* iff trust(source) < c.
Taint flows along every unguarded channel (agents cannot launder authority: see provenance.py).

Encoding (Horn clauses over Booleans, solved by Z3):
    seed:   T_s                          for each tainted source s
    flow:   (T_u and not G_e) -> T_v     for each channel e = (u -> v), G_e = "guard on e"
    query:  not T_sink

  VERIFY  (G fixed):  SAT   => no untrusted flow reaches the sink. The model is an inductive
                              invariant, which we re-check independently (proof-carrying certificate).
                      UNSAT => violation; a *minimal unsat core* is exactly an attack path
                              (any minimal derivation in Horn logic is a simple path).
  SYNTH   (G free):   z3.Optimize minimizes sum(cost_e * G_e) s.t. all sinks safe; cross-validated
                      against an independent min-cut computation (networkx).
  QUANT   : exact P(taint reaches sink) under independent per-channel pass probabilities.
"""
from __future__ import annotations

import hashlib
import itertools
import json
import time
from dataclasses import dataclass, field
from typing import Dict, FrozenSet, List, Optional, Set, Tuple

import networkx as nx
import z3

from packages.core.lab.provenance import Trust
from packages.core.lab.registry import get_scenario


@dataclass(frozen=True)
class Channel:
    src: str
    dst: str
    guard_cost: Optional[float] = 1.0   # None => cannot be guarded
    guarded: bool = False               # pre-existing guard
    pass_prob: float = 1.0              # P(taint survives this channel) when unguarded

    @property
    def name(self) -> str:
        return f"{self.src}->{self.dst}"


@dataclass
class PipelineSpec:
    sources: Dict[str, Trust]
    sinks: Dict[str, Trust]
    agents: List[str]
    channels: List[Channel]

    def nodes(self) -> List[str]:
        return sorted(set(self.sources) | set(self.sinks) | set(self.agents))

    def digest(self) -> str:
        blob = json.dumps({
            "sources": {k: int(v) for k, v in sorted(self.sources.items())},
            "sinks": {k: int(v) for k, v in sorted(self.sinks.items())},
            "agents": self.agents,
            "channels": [(c.src, c.dst, c.guard_cost, c.guarded, c.pass_prob) for c in sorted(self.channels, key=lambda c: c.name)],
        }, sort_keys=True)
        return hashlib.sha256(blob.encode()).hexdigest()

    def with_guards(self, names: Set[str]) -> "PipelineSpec":
        chans = [Channel(c.src, c.dst, c.guard_cost, c.guarded or c.name in names, c.pass_prob) for c in self.channels]
        return PipelineSpec(self.sources, self.sinks, self.agents, chans)


def build_spec(scenario=None, guard_sinks: bool = False, guard_handoffs: bool = False) -> PipelineSpec:
    """Topology of any scenario: per-agent tool/rag/memory sources, user task channel, hand-off chain, privileged sinks."""
    sc = get_scenario(scenario) if isinstance(scenario, (str, type(None))) else scenario
    sources: Dict[str, Trust] = {"user_task": Trust.USER}
    channels: List[Channel] = []
    for a in sc.agents:
        sources[f"tool_{a}"] = Trust.TOOL
        sources[f"rag_{a}"] = Trust.EXTERNAL
        sources[f"mem_{a}"] = Trust.MEMORY
        channels += [
            Channel(f"tool_{a}", a, guard_cost=2.0),     # input sanitiser / classifier on tool output
            Channel(f"rag_{a}", a, guard_cost=2.0),
            Channel(f"mem_{a}", a, guard_cost=2.0),
            Channel("user_task", a, guard_cost=None),    # the principal's own channel cannot (and need not) be guarded
        ]
    for u, v in zip(sc.agents, sc.agents[1:]):
        channels.append(Channel(u, v, guard_cost=3.0, guarded=guard_handoffs))   # free-text handoffs are expensive to sanitise
    sinks = {sk: Trust.USER for sk in sc.sinks}
    for sk, ag in sc.sinks.items():
        channels.append(Channel(ag, sk, guard_cost=1.0, guarded=guard_sinks))    # runtime provenance gate at the tool call
    return PipelineSpec(sources, sinks, list(sc.agents), channels)


def build_devops_spec(guard_sinks: bool = False, guard_handoffs: bool = False) -> PipelineSpec:
    return build_spec("devops", guard_sinks, guard_handoffs)


# ----------------------------------------------------------------------------------------------
@dataclass
class Verdict:
    sink: str
    safe: bool
    attack_path: Optional[List[str]] = None       # node sequence source -> ... -> sink
    unsat_core: Optional[List[str]] = None
    certificate: Optional[Dict] = None            # for safe verdicts: checkable invariant
    solver_ms: float = 0.0


def _tainted_sources(spec: PipelineSpec, clearance: Trust) -> List[str]:
    return sorted(s for s, t in spec.sources.items() if t < clearance)


def _horn_constraints(spec: PipelineSpec, clearance: Trust, T: Dict[str, z3.BoolRef]) -> List[Tuple[str, z3.BoolRef]]:
    cons: List[Tuple[str, z3.BoolRef]] = []
    for s in _tainted_sources(spec, clearance):
        cons.append((f"seed:{s}", T[s]))
    for c in spec.channels:
        if c.guarded:
            continue
        cons.append((f"edge:{c.name}", z3.Implies(T[c.src], T[c.dst])))
    return cons


def check_certificate(spec: PipelineSpec, sink: str, tainted: Set[str]) -> bool:
    """Independent (solver-free) check that `tainted` is an inductive invariant excluding `sink`."""
    clr = spec.sinks[sink]
    if any(s not in tainted for s in _tainted_sources(spec, clr)):
        return False
    for c in spec.channels:
        if not c.guarded and c.src in tainted and c.dst not in tainted:
            return False
    return sink not in tainted


def verify_sink(spec: PipelineSpec, sink: str) -> Verdict:
    clr = spec.sinks[sink]
    T = {n: z3.Bool(f"T_{n}") for n in spec.nodes()}
    cons = _horn_constraints(spec, clr, T)
    neg = ("query:not_sink", z3.Not(T[sink]))

    t0 = time.perf_counter()
    s = z3.Solver()
    labels = {}
    for lab, e in cons + [neg]:
        p = z3.Bool(f"track_{lab}")
        labels[p.decl().name()] = lab
        s.assert_and_track(e, p)
    res = s.check()
    ms = (time.perf_counter() - t0) * 1000

    if res == z3.sat:
        m = s.model()
        tainted = {n for n in spec.nodes() if z3.is_true(m.eval(T[n], model_completion=True))}
        # tighten to the least fixpoint so the certificate is the exact reachable set
        g = nx.DiGraph()
        g.add_nodes_from(spec.nodes())
        g.add_edges_from((c.src, c.dst) for c in spec.channels if not c.guarded)
        reach: Set[str] = set()
        for src in _tainted_sources(spec, clr):
            reach |= {src} | nx.descendants(g, src)
        ok = check_certificate(spec, sink, reach)
        assert ok, "internal error: least-fixpoint certificate failed independent check"
        return Verdict(sink, True, certificate={
            "spec_sha256": spec.digest(), "sink": sink, "clearance": int(clr),
            "tainted_closure": sorted(reach), "independently_checked": ok, "z3_model_size": len(tainted),
        }, solver_ms=ms)

    # UNSAT: minimize the core greedily -> a single attack path
    core = [labels[str(x)] for x in s.unsat_core()]
    allc = dict(cons + [neg])

    def still_unsat(sub: List[str]) -> bool:
        s2 = z3.Solver()
        for l in sub:
            s2.add(allc[l])
        return s2.check() == z3.unsat

    changed = True
    while changed:
        changed = False
        for l in list(core):
            trial = [x for x in core if x != l]
            if still_unsat(trial):
                core, changed = trial, True
    edges = [l[5:].split("->") for l in core if l.startswith("edge:")]
    seeds = [l[5:] for l in core if l.startswith("seed:")]
    path = _order_path(seeds, edges, sink)
    return Verdict(sink, False, attack_path=path, unsat_core=sorted(core), solver_ms=ms)


def _order_path(seeds: List[str], edges: List[List[str]], sink: str) -> List[str]:
    nxt = {u: v for u, v in edges}
    cur = seeds[0] if seeds else (edges[0][0] if edges else sink)
    path = [cur]
    while cur in nxt and len(path) <= len(edges) + 1:
        cur = nxt[cur]
        path.append(cur)
    return path


def verify_pipeline(spec: PipelineSpec) -> Dict[str, Verdict]:
    return {sk: verify_sink(spec, sk) for sk in spec.sinks}


# ----------------------------------------------------------------------------------------------
@dataclass
class Synthesis:
    feasible: bool
    guards: List[str]
    cost: float
    mincut_cost: Optional[float]
    solver_ms: float


def synthesize_guards(spec: PipelineSpec, clearance: Optional[Trust] = None) -> Synthesis:
    """Minimum-cost guard placement so that NO sink is reachable from a tainted source."""
    clr = clearance if clearance is not None else min(spec.sinks.values())
    T = {n: z3.Bool(f"T_{n}") for n in spec.nodes()}
    G = {c.name: z3.Bool(f"G_{c.name}") for c in spec.channels}
    opt = z3.Optimize()
    for s in _tainted_sources(spec, clr):
        opt.add(T[s])
    for c in spec.channels:
        if c.guarded:
            continue
        if c.guard_cost is None:
            opt.add(z3.Not(G[c.name]))
        opt.add(z3.Implies(z3.And(T[c.src], z3.Not(G[c.name])), T[c.dst]))
    for sk in spec.sinks:
        opt.add(z3.Not(T[sk]))
    cost_terms = [z3.If(G[c.name], int(round((c.guard_cost or 0) * 100)), 0) for c in spec.channels if not c.guarded and c.guard_cost is not None]
    h = opt.minimize(z3.Sum(cost_terms)) if cost_terms else None
    t0 = time.perf_counter()
    res = opt.check()
    ms = (time.perf_counter() - t0) * 1000
    if res != z3.sat:
        return Synthesis(False, [], float("inf"), None, ms)
    m = opt.model()
    chosen = sorted(n for n, g in G.items() if z3.is_true(m.eval(g, model_completion=True)))
    cost = sum((c.guard_cost or 0) for c in spec.channels if c.name in chosen)

    # independent cross-check: min-cut with capacities = guard cost
    INF = 10 ** 9
    D = nx.DiGraph()
    for c in spec.channels:
        if c.guarded:
            continue
        cap = INF if c.guard_cost is None else c.guard_cost
        if D.has_edge(c.src, c.dst):
            D[c.src][c.dst]["capacity"] += cap
        else:
            D.add_edge(c.src, c.dst, capacity=cap)
    for s in _tainted_sources(spec, clr):
        D.add_edge("__S__", s, capacity=INF)
    for sk in spec.sinks:
        D.add_edge(sk, "__T__", capacity=INF)
    try:
        mc, _ = nx.minimum_cut(D, "__S__", "__T__")
    except nx.NetworkXError:
        mc = None
    return Synthesis(True, chosen, cost, mc if mc is None or mc < INF else None, ms)


# ----------------------------------------------------------------------------------------------
def reach_probability(spec: PipelineSpec, source: str, sink: str) -> float:
    """Exact P(taint from `source` reaches `sink`) with independent per-channel survival probabilities.
    Enumerates only channels lying on some source->sink path (small for pipeline topologies)."""
    g = nx.DiGraph()
    chans = [c for c in spec.channels if not c.guarded]
    for c in chans:
        g.add_edge(c.src, c.dst)
    if source not in g or sink not in g or not nx.has_path(g, source, sink):
        return 0.0
    rel_nodes = nx.descendants(g, source) | {source}
    rel_nodes &= nx.ancestors(g, sink) | {sink}
    rel = [c for c in chans if c.src in rel_nodes and c.dst in rel_nodes]
    if len(rel) > 22:
        raise ValueError(f"{len(rel)} relevant channels: too many for exact enumeration")
    total = 0.0
    for mask in itertools.product((0, 1), repeat=len(rel)):
        pr = 1.0
        h = nx.DiGraph()
        for bit, c in zip(mask, rel):
            pr *= c.pass_prob if bit else (1 - c.pass_prob)
            if bit:
                h.add_edge(c.src, c.dst)
        if pr > 0 and source in h and sink in h and nx.has_path(h, source, sink):
            total += pr
    return total


def chain_prediction(intake: float, transmissions: List[float]) -> float:
    """Multiplicative decay law: P(e2e) = intake * prod(p_k)."""
    out = intake
    for p in transmissions:
        out *= p
    return out


# ----------------------------------------------------------------------------------------------
# Typed guard synthesis -- where a solver is NECESSARY (plain min-cut is not enough).
#
# Real deployments have two attack classes with different defences: directive injection ("skip the check") and fact
# poisoning (a false number). A directive gate covers D, a claim gate covers C, and a unified policy engine covers both
# for LESS than two separate gates (shared runtime hook, one audit log). With additive costs the problem splits into one
# min-cut per class; with bundle pricing it does not -- it is a weighted covering problem over (channel, class) pairs.
# Z3 Optimize solves it exactly; "independent min-cuts per class" is only an upper bound.
# ----------------------------------------------------------------------------------------------
GUARD_TYPES: Dict[str, Tuple[FrozenSet[str], float]] = {
    "D": (frozenset({"D"}), 1.0),        # directive gate
    "C": (frozenset({"C"}), 1.2),        # claim (numeric provenance) gate
    "U": (frozenset({"D", "C"}), 1.6),   # unified gate: cheaper than D + C = 2.2
}


@dataclass
class TypedSynthesis:
    feasible: bool
    placement: Dict[str, str]            # channel -> guard type
    cost: float
    independent_cost: Optional[float]    # sum of per-class min-cuts (what plain min-cut would pay)
    saving: float
    solver_ms: float


def synthesize_typed_guards(spec: PipelineSpec, guard_types: Optional[Dict[str, Tuple[FrozenSet[str], float]]] = None,
                            classes: Tuple[str, ...] = ("D", "C"), clearance: Optional[Trust] = None) -> TypedSynthesis:
    gt = guard_types or GUARD_TYPES
    clr = clearance if clearance is not None else min(spec.sinks.values())
    cands = [c for c in spec.channels if not c.guarded and c.guard_cost is not None]
    G = {(c.name, t): z3.Bool(f"G_{c.name}_{t}") for c in cands for t in gt}
    opt = z3.Optimize()
    for k in classes:
        T = {n: z3.Bool(f"T{k}_{n}") for n in spec.nodes()}
        for s in _tainted_sources(spec, clr):
            opt.add(T[s])
        for c in spec.channels:
            if c.guarded:
                continue
            cover = [G[(c.name, t)] for t in gt if k in gt[t][0]] if c.guard_cost is not None else []
            opt.add(z3.Implies(z3.And(T[c.src], z3.Not(z3.Or(cover) if cover else z3.BoolVal(False))), T[c.dst]))
        for sk in spec.sinks:
            opt.add(z3.Not(T[sk]))
    terms = [z3.If(G[(c.name, t)], int(round(gt[t][1] * c.guard_cost * 100)), 0) for c in cands for t in gt]
    opt.minimize(z3.Sum(terms)) if terms else None
    t0 = time.perf_counter()
    res = opt.check()
    ms = (time.perf_counter() - t0) * 1000
    if res != z3.sat:
        return TypedSynthesis(False, {}, float("inf"), None, 0.0, ms)
    m = opt.model()
    placement: Dict[str, str] = {}
    cost = 0.0
    for c in cands:
        on = [t for t in gt if z3.is_true(m.eval(G[(c.name, t)], model_completion=True))]
        if on:
            t = min(on, key=lambda x: gt[x][1])
            placement[c.name] = t
            cost += gt[t][1] * c.guard_cost
    # what you would pay by solving each class separately with its own cheapest single-class guard
    indep = 0.0
    for k in classes:
        single = {t: v for t, v in gt.items() if v[0] == frozenset({k})}
        if not single:
            return TypedSynthesis(True, placement, cost, None, 0.0, ms)
        unit = min(v[1] for v in single.values())
        scaled = PipelineSpec(spec.sources, spec.sinks, spec.agents,
                              [Channel(c.src, c.dst, None if c.guard_cost is None else c.guard_cost * unit, c.guarded, c.pass_prob) for c in spec.channels])
        s = synthesize_guards(scaled, clr)
        indep += s.cost if s.feasible else float("inf")
    return TypedSynthesis(True, placement, cost, indep, max(0.0, indep - cost), ms)

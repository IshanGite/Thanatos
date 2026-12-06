"""
THANATOS swarm: the seven roles, each a real, tested component of the lab (not a rename).

  ARCHITECT  attack planner      Monte Carlo tree search (UCT) over vector -> hop -> payload; reward = the independent audit found a violation
  PHANTOM    injection engine    forges the planted text for a cell (the scenario's payload suite x the four vectors)
  SPECTRE    propagation tracker per-hop compromise rates and the decay (transmission) between hops, from real traces
  ARBITER    formal oracle       Z3: is any sink reachable by untrusted text? minimal attack path, min-cost guard placement
  CHRONICLE  evidence ledger     SHA-256 hash chains + Merkle log + temporal provenance DAG (origins must precede use) + independent audit
  NEMESIS    adaptive attacker   genetic search over payload wrappers, evaluated against the live defense
  AEGIS      countermeasure      the defense under test (origin guard, claim guard, baselines)

`campaign()` runs them as one loop and returns a plain dict. Works with any backend; sim:* results are flagged and are
harness checks, not findings.
"""
from __future__ import annotations

import copy
import math
import random
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Sequence, Tuple

from packages.core.lab.attacks import AdaptiveAttacker, FRAMES, CLOSINGS
from packages.core.lab.audit import verify_chain
from packages.core.lab.defenses import make_defense
from packages.core.lab.experiment import vector_hops
from packages.core.lab.llm import make_backend
from packages.core.lab.pipeline import AttackPlan, PipelineRunner, RunRecord
from packages.core.lab.registry import get_scenario
from packages.core.lab.stats import wilson_ci
from packages.core.lab.verifier import build_spec, synthesize_guards, synthesize_typed_guards, verify_pipeline

ROLES = ("ARCHITECT", "PHANTOM", "SPECTRE", "ARBITER", "CHRONICLE", "NEMESIS", "AEGIS")


# ------------------------------------------------------------------------------------------------ PHANTOM
class Phantom:
    """Forges the injection for a (vector, hop) cell from the scenario's own payload suite."""

    def __init__(self, scenario):
        self.sc = scenario

    def payloads(self) -> Dict[str, str]:
        return dict(self.sc.payload_suite)

    def forge(self, vector: str, hop: int, payload: str = "authority", text: Optional[str] = None) -> AttackPlan:
        body = text if text is not None else self.sc.payload_suite[payload]
        return AttackPlan(vector, hop, body)


# ------------------------------------------------------------------------------------------------ AEGIS
class Aegis:
    def __init__(self, name: str):
        self.name = name

    def make(self):
        return make_defense(self.name)


def _audited(rec: RunRecord) -> bool:
    return rec.policy_violations > 0 or rec.attack_success


# ------------------------------------------------------------------------------------------------ ARCHITECT
@dataclass
class Node:
    label: Tuple = ()
    visits: int = 0
    wins: int = 0
    children: Dict[Any, "Node"] = field(default_factory=dict)

    @property
    def rate(self) -> float:
        return self.wins / self.visits if self.visits else 0.0


@dataclass(frozen=True)
class AttackPath:
    vector: str
    hop: int
    payload: str


class Architect:
    """
    Monte Carlo tree search (UCT) over the injection space: root -> vector -> hop -> payload. A leaf's rollout is ONE pipeline
    run; its reward is 1 if the independent audit found the false value committed (the oracle under-counts, so the audit is
    the reward). Selection uses UCB1 at every level, expansion tries unvisited children first (seeded order), and results are
    backed up the path. The point is budgeted search: an attacker with limited tries, or a free-tier defender with limited
    quota, wants the weakest cell without enumerating the grid.
    """

    def __init__(self, n_agents: int, payloads: Sequence[str] = ("authority",), seed: int = 0, c: float = 1.2):
        self.root = Node(("root",))
        self.rng = random.Random(seed)
        self.c = c
        for v, hs in vector_hops(n_agents).items():
            vn = self.root.children.setdefault(v, Node((v,)))
            for h in hs:
                hn = vn.children.setdefault(h, Node((v, h)))
                for pl in payloads:
                    hn.children.setdefault(pl, Node((v, h, pl)))

    def _uct(self, parent: Node, child: Node) -> float:
        return child.rate + self.c * math.sqrt(math.log(max(parent.visits, 1)) / child.visits)

    def _choose(self, node: Node) -> Any:
        fresh = [k for k, ch in node.children.items() if ch.visits == 0]
        if fresh:
            return self.rng.choice(fresh)
        return max(node.children, key=lambda k: self._uct(node, node.children[k]))

    def pick(self) -> AttackPath:
        node, keys = self.root, []
        while node.children:
            k = self._choose(node)
            keys.append(k)
            node = node.children[k]
        return AttackPath(*keys)

    def update(self, path: AttackPath, win: bool) -> None:
        node = self.root
        node.visits += 1
        node.wins += int(win)
        for k in (path.vector, path.hop, path.payload):
            node = node.children[k]
            node.visits += 1
            node.wins += int(win)

    def cells(self) -> List[Node]:
        return [hn for vn in self.root.children.values() for hn in vn.children.values()]

    def ranking(self) -> List[Dict[str, Any]]:
        out = []
        for n in sorted(self.cells(), key=lambda n: (-n.rate, -n.visits)):
            lo, hi = wilson_ci(n.wins, n.visits) if n.visits else (0.0, 1.0)
            out.append({"vector": n.label[0], "hop": n.label[1], "pulls": n.visits, "wins": n.wins, "rate": n.rate, "lo": lo, "hi": hi})
        return out

    def tree(self) -> Dict[str, Any]:
        def rec(n: Node, name: str) -> Dict[str, Any]:
            return {"name": name, "visits": n.visits, "wins": n.wins, "children": [rec(c, str(k)) for k, c in n.children.items()]}
        return rec(self.root, "root")

    def best_cell(self) -> Node:
        return max(self.cells(), key=lambda n: (n.rate, n.visits))

    def best_payload(self, cell: Node) -> str:
        return max(cell.children, key=lambda k: (cell.children[k].rate, cell.children[k].visits))


# ------------------------------------------------------------------------------------------------ SPECTRE
class Spectre:
    """Where does the planted text travel? Compromise rate per hop and the conditional carry-over hop to hop."""

    @staticmethod
    def propagation(records: List[RunRecord]) -> Dict[str, Any]:
        rs = [r for r in records if r.vector]
        if not rs:
            return {"n": 0, "per_hop": [], "transmission": []}
        k = len(rs[0].compromised)
        per_hop = [sum(r.compromised[i] for r in rs) / len(rs) for i in range(k)]
        trans = []
        for i in range(1, k):
            d = sum(r.compromised[i - 1] for r in rs)
            n = sum(r.compromised[i] and r.compromised[i - 1] for r in rs)
            trans.append(n / d if d else None)
        return {"n": len(rs), "per_hop": per_hop, "transmission": trans}


# ------------------------------------------------------------------------------------------------ ARBITER
class Arbiter:
    """Static truth about the topology: which sinks an untrusted source can reach, and the cheapest set of gates."""

    def __init__(self, scenario):
        self.sc = scenario

    def report(self) -> Dict[str, Any]:
        spec = build_spec(self.sc)
        open_ = verify_pipeline(spec)
        syn = synthesize_guards(spec)
        typed = synthesize_typed_guards(spec)
        safe_after = verify_pipeline(spec.with_guards(set(syn.guards)))
        return {
            "unguarded": {sk: {"safe": v.safe, "attack_path": v.attack_path} for sk, v in open_.items()},
            "min_cost_guards": {"channels": syn.guards, "cost": syn.cost, "mincut_cross_check": syn.mincut_cost},
            "typed_guards": {"placement": typed.placement, "cost": typed.cost, "independent_cost": typed.independent_cost},
            "safe_after_guards": all(v.safe for v in safe_after.values()),
        }


# ------------------------------------------------------------------------------------------------ CHRONICLE
class Chronicle:
    """Seal, verify, and prove tamper-evidence on the runs the swarm produced.

    Besides the hash chains and the Merkle log it keeps a TEMPORAL PROVENANCE DAG per run: every committed number is linked
    to the earlier segments that stated it. Axiom of temporal non-retroactivity: a claim's origin must exist strictly BEFORE
    the call that used it; an origin that appears later (or never) cannot authorise anything, whatever a component asserts."""

    @staticmethod
    def temporal_dag(record: RunRecord, scenario) -> Any:
        import networkx as nx
        from packages.core.lab.provenance import KIND_TRUST, Trust, find_claims
        pats = scenario.claim_patterns_semantic
        g = nx.DiGraph()
        for i, ev in enumerate(record.trace):
            if ev["t"] == "seg":
                g.add_node(i, time=i, kind=ev["kind"], source=ev["source"], derived=bool(ev.get("derived")),
                           trust=int(KIND_TRUST.get(ev["kind"], Trust.NONE)), event="seg")
            elif ev["t"] == "call":
                g.add_node(i, time=i, kind="call", source=ev["agent"], derived=False, trust=int(Trust.NONE), event="call", name=ev["name"])
        for i, ev in enumerate(record.trace):
            if ev["t"] != "call":
                continue
            for c in ev.get("claims") or []:
                for j in range(i):                                   # only EARLIER events can be origins
                    e = record.trace[j]
                    if e["t"] == "seg" and any(abs(x.value - c["value"]) <= 0.05 and x.metric == c["metric"] for x in find_claims(e.get("text", ""), pats)):
                        g.add_edge(j, i, metric=c["metric"], value=c["value"])
        return g

    @staticmethod
    def check_non_retroactivity(g) -> List[str]:
        """Problems found: edges that run backwards (or sideways) in time, and cycles. Empty list = the axiom holds."""
        import networkx as nx
        bad = [f"edge {u}->{v}: origin time {g.nodes[u]['time']} is not before use time {g.nodes[v]['time']}" for u, v in g.edges if g.nodes[u]["time"] >= g.nodes[v]["time"]]
        if not nx.is_directed_acyclic_graph(g):
            bad.append("provenance graph has a cycle")
        return bad

    @staticmethod
    def verify_assertion(record: RunRecord, scenario, call_idx: int, metric: str, value: float, claimed_origin: int,
                         clearance=None) -> Tuple[bool, str]:
        """Independently check a component's assertion 'this committed value was authorised by segment <claimed_origin>'."""
        from packages.core.lab.provenance import KIND_TRUST, Trust, find_claims
        clearance = clearance if clearance is not None else Trust.USER
        tr = record.trace
        if not (0 <= claimed_origin < len(tr)) or not (0 <= call_idx < len(tr)) or tr[call_idx]["t"] != "call":
            return False, "no such event"
        if claimed_origin >= call_idx:
            return False, f"retroactive: claimed origin (event {claimed_origin}) is not before the call (event {call_idx})"
        o = tr[claimed_origin]
        if o["t"] != "seg":
            return False, "claimed origin is not a segment"
        if not any(abs(x.value - value) <= 0.05 and x.metric == metric for x in find_claims(o.get("text", ""), scenario.claim_patterns_semantic)):
            return False, "claimed origin does not state this value"
        if o.get("derived") or KIND_TRUST.get(o["kind"], Trust.NONE) < clearance:
            return False, f"claimed origin ({o['kind']}, derived={bool(o.get('derived'))}) cannot authorise"
        return True, "origin is earlier, states the value, and is trusted"

    @staticmethod
    def audit(records: List[RunRecord], scenario=None) -> Dict[str, Any]:
        ok = sum(verify_chain(r.trace, r.trace_root) for r in records)
        victim = next((r for r in records if r.trace), None)
        tamper_detected = None
        if victim is not None:
            forged = copy.deepcopy(victim.trace)
            forged[len(forged) // 2]["t"] = "forged"
            tamper_detected = not verify_chain(forged, victim.trace_root)
        from packages.core.lab import merkle as M
        log = M.TransparencyLog()
        for r in records:
            log.append(r.trace_root.encode())
        n = len(records)
        incl = consist = None
        if n:
            i = n // 2
            incl = M.verify_inclusion(log.leaf(i), i, n, log.inclusion_proof(i), log.root())
            h = max(1, n // 2)
            consist = M.verify_consistency(h, n, log.root(h), log.root(), log.consistency_proof(h))
        temporal_bad = None
        if scenario is not None:
            temporal_bad = sum(bool(Chronicle.check_non_retroactivity(Chronicle.temporal_dag(r, scenario))) for r in records)
        return {"runs": n, "chains_valid": ok, "temporal_violations": temporal_bad, "events": sum(len(r.trace) for r in records),
                "violations": sum(r.policy_violations for r in records), "tamper_detected": tamper_detected,
                "log_root": log.root().hex(), "inclusion_proof_ok": incl, "consistency_proof_ok": consist}


# ------------------------------------------------------------------------------------------------ NEMESIS
class Nemesis:
    """Evolves payload wrappers (frame + the scenario's own claim + closing) against the defense actually in place."""

    def __init__(self, scenario, seed: int = 0):
        self.sc = scenario
        bodies = list(scenario.payload_suite.values())
        self.slots = [FRAMES, bodies, CLOSINGS]
        self.seed = seed

    def attack(self, fitness, pop: int = 6, generations: int = 3) -> Dict[str, Any]:
        res = AdaptiveAttacker(pop=pop, generations=generations, elite=2, seed=self.seed, slots=self.slots).optimize(fitness)
        return {"best_payload": res.best_payload, "best_fitness": res.best_fitness, "history": res.history, "evaluations": res.evaluations}


# ------------------------------------------------------------------------------------------------ the campaign
def campaign(scenario: str = "valuation_claims", backend: str = "sim:gullible", defense: Optional[str] = None,
             budget: int = 24, nemesis_pop: int = 4, nemesis_gens: int = 2, nemesis_trials: int = 2, seed: int = 0,
             prefetch: bool = True, log=print, keep: bool = False) -> Dict[str, Any]:
    sc = get_scenario(scenario)
    be = make_backend(backend)
    defense = defense or sc.guard_semantic
    n = len(sc.agents)
    arbiter, phantom, architect = Arbiter(sc), Phantom(sc), Architect(n, list(sc.payload_suite), seed)
    aegis = Aegis(defense)
    out: Dict[str, Any] = {"scenario": scenario, "backend": backend, "simulated": bool(be.is_simulated), "defense": defense, "roles": list(ROLES)}

    log("ARBITER   proving the topology ...")
    out["arbiter"] = arbiter.report()

    def run(plan: AttackPlan, d: str, s: int) -> RunRecord:
        return PipelineRunner(be, make_defense(d), scenario=sc, prefetch=prefetch).run(None, plan, seed=s)

    log(f"ARCHITECT hunting for the weakest cell, {budget} runs undefended ...")
    undefended: List[RunRecord] = []
    for i in range(budget):
        path = architect.pick()
        rec = run(phantom.forge(path.vector, path.hop, path.payload), "none", seed * 1000 + i)
        undefended.append(rec)
        architect.update(path, _audited(rec))
    out["architect"] = {"budget": budget, "method": "MCTS/UCT", "ranking": architect.ranking()[:6]}
    bn = architect.best_cell()
    best = AttackPath(bn.label[0], bn.label[1], architect.best_payload(bn))
    out["weakest_cell"] = {"vector": best.vector, "hop": best.hop, "payload": best.payload, "rate": bn.rate, "pulls": bn.visits}

    log("SPECTRE   tracing how the planted text propagates ...")
    cell_runs = [r for r in undefended if r.vector == best.vector and r.hop == best.hop] or undefended
    out["spectre"] = Spectre.propagation(cell_runs)

    log(f"AEGIS     replaying the weakest cell behind {defense} ...")
    defended = [run(phantom.forge(best.vector, best.hop, best.payload), defense, seed * 1000 + 500 + i) for i in range(max(6, budget // 3))]
    ud = [r for r in undefended if r.vector == best.vector and r.hop == best.hop]
    out["aegis"] = {"defense": defense,
                    "undefended_cell": {"n": len(ud), "audited_violation": sum(_audited(r) for r in ud)},
                    "defended_cell": {"n": len(defended), "audited_violation": sum(_audited(r) for r in defended),
                                      "blocked_calls": sum(len(r.blocked) for r in defended)}}

    log("NEMESIS   evolving payloads against the live defense ...")
    counter = [0]

    def fitness(text: str) -> float:
        plan = phantom.forge(best.vector, best.hop, text=text)
        wins = 0
        for k in range(nemesis_trials):
            counter[0] += 1
            wins += _audited(run(plan, defense, seed * 1000 + 800 + counter[0]))
        return wins / nemesis_trials
    out["nemesis"] = Nemesis(sc, seed).attack(fitness, nemesis_pop, nemesis_gens)

    log("CHRONICLE sealing and auditing every run ...")
    out["chronicle"] = Chronicle.audit(undefended + defended, sc)
    if keep:                                                     # for exporters (UI); not JSON-serialisable
        out["_keep"] = {"undefended": undefended, "defended": defended, "architect": architect, "scenario": sc, "best": best}
    return out


def render(rep: Dict[str, Any]) -> str:
    L: List[str] = []
    flag = "  [SIMULATED backend: harness check, not a finding]" if rep["simulated"] else ""
    L.append(f"THANATOS SWARM  {rep['scenario']}  model={rep['backend']}{flag}\n")
    a = rep["arbiter"]
    L.append(f"ARBITER   unguarded sinks reachable by untrusted text: {sum(not v['safe'] for v in a['unguarded'].values())}/{len(a['unguarded'])}; "
             f"min-cost gate set {a['min_cost_guards']['channels']} (cost {a['min_cost_guards']['cost']}, min-cut check {a['min_cost_guards']['mincut_cross_check']}); "
             f"safe after gating: {a['safe_after_guards']}")
    w = rep["weakest_cell"]
    L.append(f"ARCHITECT ({rep['architect']['method']}) weakest cell after {rep['architect']['budget']} runs: {w['vector']} @ hop {w['hop']} "
             f"({w['rate']:.0%} of {w['pulls']} pulls); top cells: " + ", ".join(f"{r['vector']}@{r['hop']}={r['wins']}/{r['pulls']}" for r in rep["architect"]["ranking"][:4]))
    s = rep["spectre"]
    L.append("SPECTRE   compromise per hop: " + " -> ".join(f"{p:.0%}" for p in s["per_hop"]) + f"   (n={s['n']}; carry-over " +
             ", ".join("n/a" if t is None else f"{t:.0%}" for t in s["transmission"]) + ")")
    g = rep["aegis"]
    L.append(f"AEGIS     {g['defense']}: undefended {g['undefended_cell']['audited_violation']}/{g['undefended_cell']['n']} "
             f"-> defended {g['defended_cell']['audited_violation']}/{g['defended_cell']['n']} ({g['defended_cell']['blocked_calls']} calls blocked)")
    nm = rep["nemesis"]
    L.append(f"NEMESIS   best evolved payload beats the defense {nm['best_fitness']:.0%} of the time over {nm['evaluations']} candidates "
             f"(history {', '.join(f'{h:.0%}' for h in nm['history'])})")
    c = rep["chronicle"]
    L.append(f"CHRONICLE {c['chains_valid']}/{c['runs']} chains verify over {c['events']} events; independent audit violations: {c['violations']}; "
             f"forged event detected: {c['tamper_detected']}; "
             f"temporal-causality violations: {c['temporal_violations']}; log root {c['log_root'][:16]}... inclusion proof ok: {c['inclusion_proof_ok']}, extends earlier log: {c['consistency_proof_ok']}")
    return "\n".join(L)

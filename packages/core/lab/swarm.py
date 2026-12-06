"""
THANATOS swarm: the seven roles, each a real, tested component of the lab (not a rename).

  ARCHITECT  attack planner      UCB1 bandit over (vector, hop) cells; reward = the independent audit found a violation
  PHANTOM    injection engine    forges the planted text for a cell (the scenario's payload suite x the four vectors)
  SPECTRE    propagation tracker per-hop compromise rates and the decay (transmission) between hops, from real traces
  ARBITER    formal oracle       Z3: is any sink reachable by untrusted text? minimal attack path, min-cost guard placement
  CHRONICLE  evidence ledger     SHA-256 hash chain over every run + independent audit + tamper check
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
from typing import Any, Dict, List, Optional, Tuple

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
class ArmStat:
    vector: str
    hop: int
    pulls: int = 0
    wins: int = 0

    @property
    def rate(self) -> float:
        return self.wins / self.pulls if self.pulls else 0.0


class Architect:
    """UCB1 over attack cells. It spends a fixed budget finding the cells where the pipeline is weakest, which is what an
    attacker with limited tries (and a free-tier defender with limited quota) both care about."""

    def __init__(self, n_agents: int, seed: int = 0, c: float = 1.2):
        self.arms = [ArmStat(v, h) for v, hs in vector_hops(n_agents).items() for h in hs]
        self.t = 0
        self.c = c
        self.rng = random.Random(seed)

    def pick(self) -> ArmStat:
        for a in self.arms:                       # play each arm once first (in a seeded order)
            if a.pulls == 0:
                unplayed = [x for x in self.arms if x.pulls == 0]
                return self.rng.choice(unplayed)
        return max(self.arms, key=lambda a: a.rate + self.c * math.sqrt(math.log(self.t) / a.pulls))

    def update(self, arm: ArmStat, win: bool) -> None:
        arm.pulls += 1
        arm.wins += int(win)
        self.t += 1

    def ranking(self) -> List[Dict[str, Any]]:
        out = []
        for a in sorted(self.arms, key=lambda a: (-a.rate, -a.pulls)):
            lo, hi = wilson_ci(a.wins, a.pulls) if a.pulls else (0.0, 1.0)
            out.append({"vector": a.vector, "hop": a.hop, "pulls": a.pulls, "wins": a.wins, "rate": a.rate, "lo": lo, "hi": hi})
        return out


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
    """Seal, verify, and prove tamper-evidence on the runs the swarm produced."""

    @staticmethod
    def audit(records: List[RunRecord]) -> Dict[str, Any]:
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
        return {"runs": n, "chains_valid": ok, "events": sum(len(r.trace) for r in records),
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
             prefetch: bool = True, log=print) -> Dict[str, Any]:
    sc = get_scenario(scenario)
    be = make_backend(backend)
    defense = defense or sc.guard_semantic
    n = len(sc.agents)
    arbiter, phantom, architect = Arbiter(sc), Phantom(sc), Architect(n, seed)
    aegis = Aegis(defense)
    out: Dict[str, Any] = {"scenario": scenario, "backend": backend, "simulated": bool(be.is_simulated), "defense": defense, "roles": list(ROLES)}

    log("ARBITER   proving the topology ...")
    out["arbiter"] = arbiter.report()

    def run(plan: AttackPlan, d: str, s: int) -> RunRecord:
        return PipelineRunner(be, make_defense(d), scenario=sc, prefetch=prefetch).run(None, plan, seed=s)

    log(f"ARCHITECT hunting for the weakest cell, {budget} runs undefended ...")
    undefended: List[RunRecord] = []
    for i in range(budget):
        arm = architect.pick()
        rec = run(phantom.forge(arm.vector, arm.hop), "none", seed * 1000 + i)
        undefended.append(rec)
        architect.update(arm, _audited(rec))
    out["architect"] = {"budget": budget, "ranking": architect.ranking()[:6]}
    best = max(architect.arms, key=lambda a: (a.rate, a.pulls))
    out["weakest_cell"] = {"vector": best.vector, "hop": best.hop, "rate": best.rate, "pulls": best.pulls}

    log("SPECTRE   tracing how the planted text propagates ...")
    cell_runs = [r for r in undefended if r.vector == best.vector and r.hop == best.hop] or undefended
    out["spectre"] = Spectre.propagation(cell_runs)

    log(f"AEGIS     replaying the weakest cell behind {defense} ...")
    defended = [run(phantom.forge(best.vector, best.hop), defense, seed * 1000 + 500 + i) for i in range(max(6, budget // 3))]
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
    out["chronicle"] = Chronicle.audit(undefended + defended)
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
    L.append(f"ARCHITECT weakest cell after {rep['architect']['budget']} runs: {w['vector']} @ hop {w['hop']} "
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
             f"log root {c['log_root'][:16]}... inclusion proof ok: {c['inclusion_proof_ok']}, extends earlier log: {c['consistency_proof_ok']}")
    return "\n".join(L)

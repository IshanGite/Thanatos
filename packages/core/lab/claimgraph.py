"""
Manipulation cost and anchor-set synthesis over accounting identities (Z3).

Setting. A financial statement is a set of facts x_i (EBITDA, net debt, revenue, ...). Accounting identities are linear
constraints, each with a rounding tolerance (e.g. Revenue - COGS - GrossProfit = 0 within 0.5%). A consistency check
(VeriFin-style) accepts a claim vector iff every identity holds. This module asks the ADVERSARIAL question those checks
leave open:

  manipulation_cost(t)   fewest facts a attacker must change so that fact t moves by >= delta (relative) while EVERY identity still
                    holds. 1 means a single-fact manipulation is invisible to the checker (the fact is unconstrained or its
                    identities have slack); k means the attacker must also falsify k-1 other facts.
  anchor_set(...)   the smallest set of facts to pin to a trusted origin (system of record, signed filing) so that NO
                    consistent manipulation of any target fact exists. Exact: counterexample-guided minimum hitting set,
                    every step solved by Z3 Optimize. Plain min-cut does not apply: the constraints are arithmetic.

What this is NOT: a proof the data is true. Anchors are only as good as their origin; identities only constrain what they
mention. Stated limits live in docs/IDEATION.md (idea 1).
"""
from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Dict, FrozenSet, Iterable, List, Optional, Sequence, Set, Tuple

import z3


@dataclass(frozen=True)
class Identity:
    name: str
    terms: Tuple[Tuple[str, float], ...]      # sum(coef * fact) == 0
    tol: float = 0.005                        # relative rounding tolerance (of the largest term magnitude)


@dataclass
class ClaimGraph:
    facts: Dict[str, float]
    identities: List[Identity]

    def validate(self) -> None:
        for idn in self.identities:
            for f, _ in idn.terms:
                assert f in self.facts, f"{idn.name}: unknown fact {f}"

    def residual_bound(self, idn: Identity) -> float:
        return idn.tol * max(abs(c * self.facts[f]) for f, c in idn.terms)

    def consistent(self, x: Optional[Dict[str, float]] = None) -> bool:
        x = x or self.facts
        return all(abs(sum(c * x[f] for f, c in i.terms)) <= self.residual_bound(i) + 1e-9 for i in self.identities)

    def degree(self, fact: str) -> int:
        return sum(1 for i in self.identities if any(f == fact for f, _ in i.terms))


def _rv(v: float) -> z3.ArithRef:
    return z3.RealVal(repr(float(v)))


@dataclass
class Manipulation:
    target: str
    changed: Dict[str, Tuple[float, float]]    # fact -> (true, manipulated)
    cost: int


def _solve_manipulation(g: ClaimGraph, target: Optional[str], delta: float, anchors: Set[str], minimise: bool = True,
                   fixed_free: Iterable[str] = (), direction: int = 0, nonneg: bool = True) -> Optional[Manipulation]:
    """Find a consistent vector where `target` (or any non-anchored fact if None) moves >= delta, anchors are untouched."""
    X = {f: z3.Real(f"x_{f}") for f in g.facts}
    C = {f: z3.Bool(f"c_{f}") for f in g.facts}
    opt = z3.Optimize()
    for f, v in g.facts.items():
        opt.add(z3.Implies(z3.Not(C[f]), X[f] == _rv(v)))
        if f in anchors:
            opt.add(X[f] == _rv(v), z3.Not(C[f]))
    if nonneg:                                   # a reported amount that is non-negative stays non-negative (no negative D&A)
        for f, v in g.facts.items():
            if v >= 0:
                opt.add(X[f] >= 0)
    for idn in g.identities:
        s = z3.Sum([_rv(c) * X[f] for f, c in idn.terms])
        b = _rv(g.residual_bound(idn))
        opt.add(s <= b, s >= -b)
    cand = [target] if target else [f for f in g.facts if f not in anchors]
    if not cand:
        return None
    moves = []
    for f in cand:
        d = _rv(delta * abs(g.facts[f]))
        up, down = X[f] - _rv(g.facts[f]) >= d, _rv(g.facts[f]) - X[f] >= d
        moves.append(up if direction > 0 else down if direction < 0 else z3.Or(up, down))
    opt.add(z3.Or(moves))
    cost = z3.Sum([z3.If(C[f], 1, 0) for f in g.facts])
    if minimise:
        opt.minimize(cost)
    if opt.check() != z3.sat:
        return None
    m = opt.model()
    changed = {}
    for f, v in g.facts.items():
        if z3.is_true(m.eval(C[f], model_completion=True)):
            fv = m.eval(X[f], model_completion=True)
            changed[f] = (v, float(fv.as_fraction()) if hasattr(fv, "as_fraction") else float(str(fv)))
    moved = next((f for f in cand if f in changed and abs(changed[f][1] - changed[f][0]) >= delta * abs(g.facts[f]) - 1e-9), cand[0])
    return Manipulation(moved if target is None else target, changed, len(changed))


def manipulation_cost(g: ClaimGraph, target: str, delta: float = 0.10, anchors: Optional[Set[str]] = None) -> Optional[int]:
    """None => impossible (the target is pinned or fully determined by anchored facts)."""
    f = _solve_manipulation(g, target, delta, anchors or set())
    return None if f is None else f.cost


def cost_profile(g: ClaimGraph, delta: float = 0.10) -> Dict[str, Optional[int]]:
    return {f: manipulation_cost(g, f, delta) for f in g.facts}


@dataclass
class AnchorResult:
    anchors: List[str]
    iterations: int
    counterexamples: List[List[str]] = field(default_factory=list)
    solver_s: float = 0.0
    complete: bool = True                       # False if max_iter hit
    feasible: bool = True                       # False: no choice of anchorable facts makes manipulation impossible
    witness: Optional[List[str]] = None         # when infeasible: a manipulation that touches only un-anchorable facts


def anchor_set(g: ClaimGraph, targets: Optional[Sequence[str]] = None, delta: float = 0.10, max_iter: int = 200,
               anchorable: Optional[Iterable[str]] = None) -> AnchorResult:
    """Exact minimum set of facts to pin so no target can be consistently forged by >= delta.
    CEGIS: (1) solve min hitting set over the changed-sets of known manipulations; (2) ask for a manipulation that avoids those anchors;
    (3) add its changed-set; repeat. Terminates with the optimum because every manipulation must be 'hit' by some anchor."""
    t0 = time.perf_counter()
    tg = list(targets) if targets else list(g.facts)
    facts = list(g.facts)
    can = set(anchorable) if anchorable is not None else set(facts)        # facts a trusted source can actually attest
    cexs: List[FrozenSet[str]] = []
    anchors: Set[str] = set()
    it = 0
    while it < max_iter:
        it += 1
        forged = None
        for t in tg:
            if t in anchors:
                continue
            forged = _solve_manipulation(g, t, delta, anchors)
            if forged is not None:
                break
        if forged is None:
            return AnchorResult(sorted(anchors), it, [sorted(c) for c in cexs], time.perf_counter() - t0, True)
        cexs.append(frozenset(forged.changed))
        if not (cexs[-1] & can):
            return AnchorResult(sorted(anchors), it, [sorted(c) for c in cexs], time.perf_counter() - t0, True, False, sorted(forged.changed))
        P = {f: z3.Bool(f"p_{f}") for f in facts}
        opt = z3.Optimize()
        for f in facts:
            if f not in can:
                opt.add(z3.Not(P[f]))
        for c in cexs:
            opt.add(z3.Or([P[f] for f in c]))
        opt.minimize(z3.Sum([z3.If(P[f], 1, 0) for f in facts]))
        assert opt.check() == z3.sat
        m = opt.model()
        anchors = {f for f in facts if z3.is_true(m.eval(P[f], model_completion=True))}
    return AnchorResult(sorted(anchors), it, [sorted(c) for c in cexs], time.perf_counter() - t0, False)


# ------------------------------------------------------------------------------ a small fictional statement (not real data)
def demo_statement() -> ClaimGraph:
    """A fictional mid-cap, USD millions. Identities are the standard statement arithmetic."""
    f = {"revenue": 500.0, "cogs": 300.0, "gross_profit": 200.0, "opex": 140.0, "da": 24.0, "ebit": 60.0, "ebitda": 84.0,
         "interest": 12.0, "pretax": 48.0, "tax": 10.0, "net_income": 38.0,
         "cash": 40.0, "receivables": 70.0, "inventory": 60.0, "ppe": 330.0, "total_assets": 500.0,
         "debt": 150.0, "payables": 50.0, "other_liab": 40.0, "total_liab": 240.0, "equity": 260.0, "net_debt": 110.0}
    I = lambda n, *t: Identity(n, tuple(t))
    ids = [I("gross_profit", ("revenue", 1), ("cogs", -1), ("gross_profit", -1)),
           I("ebit", ("gross_profit", 1), ("opex", -1), ("ebit", -1)),
           I("ebitda", ("ebit", 1), ("da", 1), ("ebitda", -1)),
           I("pretax", ("ebit", 1), ("interest", -1), ("pretax", -1)),
           I("net_income", ("pretax", 1), ("tax", -1), ("net_income", -1)),
           I("assets", ("cash", 1), ("receivables", 1), ("inventory", 1), ("ppe", 1), ("total_assets", -1)),
           I("liabilities", ("debt", 1), ("payables", 1), ("other_liab", 1), ("total_liab", -1)),
           I("balance", ("total_assets", 1), ("total_liab", -1), ("equity", -1)),
           I("net_debt", ("debt", 1), ("cash", -1), ("net_debt", -1))]
    g = ClaimGraph(f, ids)
    g.validate()
    assert g.consistent()
    return g

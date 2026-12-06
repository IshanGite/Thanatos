"""Pure-python statistics for security-ML evaluation (no numpy/scipy dependency)."""
from __future__ import annotations

import math
import random
from typing import Dict, List, Sequence, Tuple


def wilson_ci(k: int, n: int, z: float = 1.959964) -> Tuple[float, float]:
    """Wilson score interval for a binomial proportion (well-behaved at 0/1 and small n)."""
    if n == 0:
        return (0.0, 1.0)
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (max(0.0, c - h), min(1.0, c + h))


def _log_comb(n: int, k: int) -> float:
    return math.lgamma(n + 1) - math.lgamma(k + 1) - math.lgamma(n - k + 1)


def fisher_exact(a: int, b: int, c: int, d: int) -> float:
    """Two-sided Fisher exact test on [[a, b], [c, d]] (a/b = successes/failures of group 1)."""
    r1, r2, c1, n = a + b, c + d, a + c, a + b + c + d
    if n == 0:
        return 1.0

    def logp(x: int) -> float:
        return _log_comb(r1, x) + _log_comb(r2, c1 - x) - _log_comb(n, c1)

    lo, hi = max(0, c1 - r2), min(r1, c1)
    p_obs = logp(a)
    tot = 0.0
    for x in range(lo, hi + 1):
        lp = logp(x)
        if lp <= p_obs + 1e-9:
            tot += math.exp(lp)
    return min(1.0, tot)


def holm_bonferroni(pvals: Sequence[float]) -> List[float]:
    """Holm step-down adjusted p-values (controls family-wise error rate)."""
    m = len(pvals)
    order = sorted(range(m), key=lambda i: pvals[i])
    adj = [0.0] * m
    running = 0.0
    for rank, i in enumerate(order):
        running = max(running, (m - rank) * pvals[i])
        adj[i] = min(1.0, running)
    return adj


def cohens_h(p1: float, p2: float) -> float:
    """Effect size for a difference of proportions."""
    return 2 * math.asin(math.sqrt(p1)) - 2 * math.asin(math.sqrt(p2))


def bootstrap_mean_ci(xs: Sequence[float], iters: int = 2000, alpha: float = 0.05, seed: int = 0) -> Tuple[float, float, float]:
    if not xs:
        return (0.0, 0.0, 0.0)
    rng = random.Random(seed)
    n = len(xs)
    means = sorted(sum(xs[rng.randrange(n)] for _ in range(n)) / n for _ in range(iters))
    return (sum(xs) / n, means[int(alpha / 2 * iters)], means[int((1 - alpha / 2) * iters) - 1])


def auroc(scores_pos: Sequence[float], scores_neg: Sequence[float]) -> float:
    """Mann-Whitney formulation; ties count 1/2."""
    if not scores_pos or not scores_neg:
        return float("nan")
    wins = 0.0
    for p in scores_pos:
        for q in scores_neg:
            wins += 1.0 if p > q else 0.5 if p == q else 0.0
    return wins / (len(scores_pos) * len(scores_neg))


def proportion_summary(k: int, n: int) -> Dict[str, float]:
    lo, hi = wilson_ci(k, n)
    return {"k": k, "n": n, "p": (k / n) if n else float("nan"), "lo": lo, "hi": hi}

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


# ------------------------------------------------------------------------------------------------ anytime-valid inference
def cs_bernoulli(xs: Sequence[int], alpha: float = 0.05, grid: int = 1000) -> Tuple[float, float]:
    """
    Anytime-valid confidence sequence for a Bernoulli mean (betting / hedged-capital construction with a predictable
    plug-in empirical-Bernstein bet; Waudby-Smith & Ramdas, JRSS-B 2024). Unlike a Wilson interval, this stays valid under
    optional stopping: you may look after every run and stop whenever you like, and with probability >= 1 - alpha the true mean
    is inside EVERY interval of the sequence simultaneously. The price is a wider interval than Wilson at a fixed n.

    Returns the (lo, hi) interval after all of `xs` (the running intersection over time, so it only ever shrinks).
    """
    n = len(xs)
    if n == 0:
        return 0.0, 1.0
    ms = [(i + 0.5) / grid for i in range(grid)]                       # candidate means (cell centres)
    kp = [1.0] * grid
    km = [1.0] * grid
    lo_i, hi_i = 0, grid - 1                                          # running intersection of the sequence
    thresh = 1.0 / alpha
    mu_hat, var_sum = 0.5, 0.0
    s = 0.0
    for t, x in enumerate(xs, 1):
        # predictable quantities use only data up to t-1
        var_hat = (0.25 + var_sum) / t
        lam = math.sqrt(2.0 * math.log(2.0 / alpha) / (max(var_hat, 1e-6) * t * math.log(1.0 + t)))
        for j, m in enumerate(ms):
            lp = min(lam, 0.5 / m)
            lm = min(lam, 0.5 / (1.0 - m))
            kp[j] *= 1.0 + lp * (x - m)
            km[j] *= 1.0 - lm * (x - m)
        s += x
        mu_hat = (0.5 + s) / (t + 1)
        var_sum += (x - mu_hat) ** 2
        ok = [j for j in range(grid) if 0.5 * kp[j] + 0.5 * km[j] < thresh]
        if not ok:                                                    # numerically impossible for a valid sequence; fail safe
            return 0.0, 1.0
        lo_i, hi_i = max(lo_i, ok[0]), min(hi_i, ok[-1])
    return max(0.0, (lo_i) / grid), min(1.0, (hi_i + 1) / grid)

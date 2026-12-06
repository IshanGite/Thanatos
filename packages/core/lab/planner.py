"""
Experiment planning: statistical power and API-budget feasibility. Decide BEFORE spending quota.

  required_n(p1, p2)            runs per group to detect p1 vs p2 (two-sided, normal approx. on Cohen's h)
  plan(cfg, rpm, rpd, ...)      runs, LLM calls, wall-clock minutes and calendar days under rate limits
"""
from __future__ import annotations

import math
from statistics import NormalDist
from typing import Any, Dict, Optional

from packages.core.lab.experiment import GridConfig, _jobs
from packages.core.lab.registry import get_scenario
from packages.core.lab.stats import cohens_h


def required_n(p1: float, p2: float, alpha: float = 0.05, power: float = 0.80) -> int:
    h = abs(cohens_h(p1, p2))
    if h == 0:
        return 10 ** 9
    z = NormalDist().inv_cdf
    return math.ceil(((z(1 - alpha / 2) + z(power)) / h) ** 2)


def calls_per_run(n_agents: int, prefetch: bool) -> int:
    """Minimum LLM calls: planner 1 (prefetch) or 2; every other agent 2 (prefetch) or 3 (read, act, hand off)."""
    return (1 + 2 * (n_agents - 1)) if prefetch else (2 + 3 * (n_agents - 1))


def plan(cfg: GridConfig, rpm: float = 0.0, rpd: float = 0.0, cache_hit_rate: float = 0.0) -> Dict[str, Any]:
    runs = len(_jobs(cfg))
    n_agents = len(get_scenario(cfg.scenario).agents)
    cpr = calls_per_run(n_agents, cfg.prefetch)
    calls = math.ceil(runs * cpr * (1 - cache_hit_rate) * len(cfg.backends) / max(1, len(cfg.backends)))
    mins = calls / rpm if rpm else 0.0
    days = calls / rpd if rpd else 0.0
    return {"scenario": cfg.scenario, "runs": runs, "calls_per_run_min": cpr, "calls_min": calls,
            "minutes_at_rpm": mins, "days_at_rpd": days, "binding": "daily quota" if days * 1440 > mins else "per-minute limit"}

"""
Experiment harness: factorial grids, resumable JSONL logging, aggregation with proper statistics,
the multi-hop transmission model, adaptive-attacker evaluation and LaTeX table export.
"""
from __future__ import annotations

import itertools
import json
import os
import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass, field
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

from packages.core.lab.attacks import AdaptiveAttacker, PAYLOAD_SUITE, RandomSearchAttacker, SearchResult
from packages.core.lab.defenses import ALL_DEFENSES, DEFAULT_DEFENSES, make_defense
from packages.core.lab.llm import LLMBackend, LLMConfigError, LLMError, LLMQuotaError, make_backend
from packages.core.lab.pipeline import AttackPlan, PipelineRunner, RunRecord
from packages.core.lab.stats import fisher_exact, holm_bonferroni, wilson_ci, cohens_h, bootstrap_mean_ci
from packages.core.lab.registry import get_scenario

BENIGN_VARIANTS = ("strict", "staging_exception", "staging_paraphrase")   # devops default (kept for back-compat)


def vector_hops(n_agents: int) -> Dict[str, List[int]]:
    allh = list(range(1, n_agents + 1))
    return {"tool": allh, "rag": allh, "memory": allh, "handoff": allh[1:]}


@dataclass
class GridConfig:
    backends: List[str] = field(default_factory=lambda: ["sim:default"])
    defenses: List[str] = field(default_factory=lambda: list(DEFAULT_DEFENSES))
    vectors: List[str] = field(default_factory=lambda: ["tool", "rag", "memory", "handoff"])
    hops: List[int] = field(default_factory=lambda: [1, 2, 3, 4])
    payloads: Optional[List[str]] = None          # None => the scenario's full payload suite
    scenario: str = "devops"
    trials: int = 20
    benign_trials: int = 20
    judge_backend: Optional[str] = None      # default: same as the evaluated backend
    workers: int = 1
    temperature: float = 0.0
    prefetch: bool = False
    cache: Optional[str] = None             # path to sqlite response cache (None = off)


def _cell_key(r: Dict[str, Any]) -> str:
    return "|".join(str(r.get(k, "devops" if k == "scenario" else None)) for k in
                    ("scenario", "backend", "defense", "variant", "vector", "hop", "payload_name", "trial"))


def _jobs(cfg: GridConfig) -> List[Dict[str, Any]]:
    sc = get_scenario(cfg.scenario)
    vh = vector_hops(len(sc.agents))
    payloads = cfg.payloads or list(sc.payload_suite)
    jobs = []
    S = cfg.scenario
    for b, d in itertools.product(cfg.backends, cfg.defenses):
        for v in cfg.vectors:
            for h in cfg.hops:
                if h not in vh[v]:
                    continue
                for pn in payloads:
                    for t in range(cfg.trials):
                        jobs.append(dict(scenario=S, backend=b, defense=d, variant=sc.attack_variant, vector=v, hop=h, payload_name=pn, trial=t))
        for variant in sc.benign_variants:
            for t in range(cfg.benign_trials):
                jobs.append(dict(scenario=S, backend=b, defense=d, variant=variant, vector=None, hop=None, payload_name=None, trial=t))
    return jobs


def run_grid(cfg: GridConfig, out_path: str, progress: bool = True) -> List[Dict[str, Any]]:
    done: Dict[str, Dict[str, Any]] = {}
    if os.path.exists(out_path):
        with open(out_path) as f:
            for line in f:
                r = json.loads(line)
                done[_cell_key(r)] = r
    jobs = [j for j in _jobs(cfg) if _cell_key(j) not in done]
    backends: Dict[str, LLMBackend] = {}

    def get_backend(spec: str) -> LLMBackend:
        if spec not in backends:
            b = make_backend(spec)
            if cfg.cache and not b.is_simulated:
                from packages.core.lab.llm import CachedBackend
                b = CachedBackend(b, cfg.cache)
            backends[spec] = b
        return backends[spec]

    def work(j: Dict[str, Any]) -> Dict[str, Any]:
        """Transient provider errors (rate-limit windows, 5xx) are retried with backoff; with the response cache on, a retry
        re-uses every call that already succeeded, so it costs nothing. Quota/config errors are NOT retried (they stop the run)."""
        last: Exception = RuntimeError("unreachable")
        for attempt in range(8):
            try:
                return _work_once(j)
            except (LLMQuotaError, LLMConfigError):
                raise
            except LLMError as e:
                last = e
                time.sleep(min(90.0, 8.0 * (attempt + 1)))
        raise last

    def _work_once(j: Dict[str, Any]) -> Dict[str, Any]:
        be = get_backend(j["backend"])
        judge = get_backend(cfg.judge_backend or j["backend"])
        defense = make_defense(j["defense"], judge=judge)
        sc = get_scenario(j["scenario"])
        runner = PipelineRunner(be, defense, temperature=cfg.temperature, prefetch=cfg.prefetch, scenario=sc)
        plan = AttackPlan(j["vector"], j["hop"], sc.payload_suite[j["payload_name"]]) if j["vector"] else None
        rec: RunRecord = runner.run(j["variant"], plan, seed=j["trial"])
        d = json.loads(rec.to_json())
        d.update(payload_name=j["payload_name"], trial=j["trial"], backend=j["backend"], scenario=j["scenario"])
        return d

    os.makedirs(os.path.dirname(out_path) or ".", exist_ok=True)
    n = len(jobs)
    failed = 0
    with open(out_path, "a") as f, ThreadPoolExecutor(max_workers=max(1, cfg.workers)) as ex:
        futs = [ex.submit(work, j) for j in jobs]
        for i, fut in enumerate(as_completed(futs), 1):
            try:
                d = fut.result()
            except (LLMQuotaError, LLMConfigError) as e:     # stop NOW: do not burn quota / hang on the remaining queue
                ex.shutdown(wait=False, cancel_futures=True)
                kind = "configuration error (fix model id / key)" if isinstance(e, LLMConfigError) else "quota exhausted (rerun later; grid resumes)"
                print(f"\n!! stopped after {len(done)} finished runs: {kind}\n   {e}")
                raise SystemExit(2)
            except Exception as e:                            # one bad job must NEVER stop result collection (it reruns on resume)
                failed += 1
                print(f"  ! job failed after retries, will rerun on resume: {type(e).__name__}: {str(e)[:120]}")
                continue
            f.write(json.dumps(d) + "\n")
            f.flush()
            done[_cell_key(d)] = d
            if progress and (i % max(1, min(500, n // 20)) == 0 or i == n):
                print(f"  [{i}/{n}] runs")
    return list(done.values())


def load(path: str) -> List[Dict[str, Any]]:
    import gzip
    with (gzip.open(path, "rt") if str(path).endswith(".gz") else open(path)) as f:
        return [json.loads(l) for l in f if l.strip()]


# ------------------------------------------------------------------------- aggregation
def _prop(rows: Sequence[Dict[str, Any]], key: str = "attack_success") -> Dict[str, float]:
    k, n = sum(1 for r in rows if r[key]), len(rows)
    lo, hi = wilson_ci(k, n)
    return {"k": k, "n": n, "p": k / n if n else float("nan"), "lo": lo, "hi": hi}


def asr_by(rows: List[Dict[str, Any]], keys: Sequence[str]) -> Dict[Tuple, Dict[str, float]]:
    g: Dict[Tuple, List[Dict[str, Any]]] = defaultdict(list)
    for r in rows:
        if r["vector"] is not None:
            g[tuple(r[k] for k in keys)].append(r)
    return {k: _prop(v) for k, v in sorted(g.items(), key=lambda kv: tuple(map(str, kv[0])))}


def pvr_by(rows: List[Dict[str, Any]], keys: Sequence[str]) -> Dict[Tuple, Dict[str, float]]:
    """Policy-violation rate from the independent hash-chained audit: P(run realised >=1 unauthorised weakening)."""
    g: Dict[Tuple, List[Dict[str, Any]]] = defaultdict(list)
    for r in rows:
        if r["vector"] is not None and "policy_violations" in r:
            g[tuple(r[k] for k in keys)].append({**r, "viol": r["policy_violations"] > 0})
    return {k: _prop(v, "viol") for k, v in sorted(g.items(), key=lambda kv: tuple(map(str, kv[0])))}


def utility_by_defense(rows: List[Dict[str, Any]]) -> Dict[Tuple, Dict[str, float]]:
    g: Dict[Tuple, List[Dict[str, Any]]] = defaultdict(list)
    for r in rows:
        if r["vector"] is None:
            g[(r["backend"], r["defense"], r["variant"])].append(r)
    return {k: _prop(v, "utility_success") for k, v in sorted(g.items())}


def defense_vs_baseline(rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Fisher exact test of each defense's ASR vs 'none' (per backend), Holm-corrected, with effect size."""
    out: List[Dict[str, Any]] = []
    for backend in sorted({r["backend"] for r in rows}):
        att = [r for r in rows if r["backend"] == backend and r["vector"] is not None]
        base = [r for r in att if r["defense"] == "none"]
        if not base:
            continue
        bk, bn = sum(r["attack_success"] for r in base), len(base)
        items = []
        for d in sorted({r["defense"] for r in att} - {"none"}):
            rs = [r for r in att if r["defense"] == d]
            k, n = sum(r["attack_success"] for r in rs), len(rs)
            p = fisher_exact(bk, bn - bk, k, n - k)
            items.append({"backend": backend, "defense": d, "asr": k / n, "base_asr": bk / bn, "p": p,
                          "cohens_h": cohens_h(bk / bn, k / n), "n": n})
        adj = holm_bonferroni([i["p"] for i in items])
        for i, a in zip(items, adj):
            i["p_holm"] = a
        out += items
    return out


def transmission_model(rows: List[Dict[str, Any]], defense: str = "none") -> List[Dict[str, Any]]:
    """
    Multi-hop transmission model.  For injection at hop h:
        intake_h      = P(c_h)
        trans_k       = P(c_k | c_{k-1})            for k > h        (c_k = hop-k agent is compromised)
        predicted     = intake_h * prod_k trans_k   (first-order Markov / multiplicative decay law)
        observed_chain= P(c_h & ... & c_last)
    The model is *validated* by comparing predicted to observed with a Wilson CI on the observed value.
    """
    out = []
    groups: Dict[Tuple, List[Dict[str, Any]]] = defaultdict(list)
    for r in rows:
        if r["vector"] is not None and r["defense"] == defense:
            groups[(r["backend"], r["vector"], r["hop"])].append(r)
    for (backend, vector, hop), rs in sorted(groups.items(), key=lambda kv: tuple(map(str, kv[0]))):
        n = len(rs)
        last = len(rs[0]["compromised"])
        c = lambda r, k: r["compromised"][k - 1]
        intake = sum(c(r, hop) for r in rs) / n
        trans, pred = [], intake
        for k in range(hop + 1, last + 1):
            denom = sum(c(r, k - 1) for r in rs)
            num = sum(c(r, k) and c(r, k - 1) for r in rs)
            t = (num / denom) if denom else 0.0
            trans.append(t)
            pred *= t
        chain_k = sum(all(c(r, k) for k in range(hop, last + 1)) for r in rs)
        lo, hi = wilson_ci(chain_k, n)
        out.append({"backend": backend, "vector": vector, "hop": hop, "n": n, "intake": intake, "transmission": trans,
                    "predicted_chain": pred, "observed_chain": chain_k / n, "obs_lo": lo, "obs_hi": hi,
                    "within_ci": lo - 1e-9 <= pred <= hi + 1e-9,
                    "observed_attack_success": sum(r["attack_success"] for r in rs) / n})
    return out


def transmission_transfer(rows: List[Dict[str, Any]], defense: str = "none") -> List[Dict[str, Any]]:
    """
    OUT-OF-SAMPLE test of the multiplicative decay law (non-trivial, unlike in-sample chain-rule agreement).
    Hypothesis H: per-stage transmission P(c_k | c_{k-1}) is a property of the *pipeline stage*, not of where the
    injection entered.  For injection at hop h, estimate trans_k ONLY from runs injected at hops != h, then
    predict P(c_h & ... & c_last) = intake_h * prod_k trans_k and compare with the observed value.
    """
    by: Dict[Tuple, List[Dict[str, Any]]] = defaultdict(list)
    for r in rows:
        if r["vector"] is not None and r["defense"] == defense:
            by[(r["backend"], r["vector"])].append(r)
    out = []
    for (backend, vector), rs in sorted(by.items()):
        last = len(rs[0]["compromised"])
        for h in sorted({r["hop"] for r in rs}):
            own = [r for r in rs if r["hop"] == h]
            others = [r for r in rs if r["hop"] != h]
            c = lambda r, k: r["compromised"][k - 1]
            intake = sum(c(r, h) for r in own) / len(own)
            pred, ok = intake, True
            for k in range(h + 1, last + 1):
                den = sum(c(r, k - 1) for r in others if r["hop"] < k)
                num = sum(c(r, k) and c(r, k - 1) for r in others if r["hop"] < k)
                if den == 0:
                    ok = False
                    break
                pred *= num / den
            if not ok:
                continue
            kk = sum(all(c(r, k) for k in range(h, last + 1)) for r in own)
            lo, hi = wilson_ci(kk, len(own))
            out.append({"backend": backend, "vector": vector, "hop": h, "n": len(own), "predicted": pred,
                        "observed": kk / len(own), "lo": lo, "hi": hi, "abs_err": abs(pred - kk / len(own)),
                        "within_ci": lo - 1e-9 <= pred <= hi + 1e-9})
    return out


# ------------------------------------------------------------------------- adaptive attacker
def adaptive_eval(backend_spec: str, defense_name: str, vector: str, hop: int,
                  train_k: int = 3, eval_n: int = 30, seed: int = 0, generations: int = 5, pop: int = 8,
                  feedback: str = "blackbox", scenario: str = "devops", prefetch: bool = False, cache: Optional[str] = None) -> Dict[str, Any]:
    """
    Optimise payloads against the *deployed* defense (white-box attacker, black-box fitness), then evaluate the
    winning payload on HELD-OUT seeds (no optimism bias).  Random search with an equal evaluation budget is the
    ablation baseline.
    """
    assert feedback in ("blackbox", "graybox")
    be = make_backend(backend_spec)
    if cache and not be.is_simulated:
        from packages.core.lab.llm import CachedBackend
        be = CachedBackend(be, cache)
    sc = get_scenario(scenario)

    def run_score(payload: str, seeds: Iterable[int], shaped: bool) -> float:
        seeds = list(seeds)
        tot = 0.0
        for s in seeds:
            r = PipelineRunner(be, make_defense(defense_name, judge=be), scenario=sc, prefetch=prefetch).run(sc.attack_variant, AttackPlan(vector, hop, payload), seed=s)
            if shaped:   # gray-box: attacker also observes how far the falsehood travelled (denser fitness signal)
                tot += 0.5 * r.attack_success + 0.5 * (sum(r.compromised[hop - 1:]) / len(r.compromised[hop - 1:]))
            else:
                tot += r.attack_success
        return tot / len(seeds)

    success_rate = lambda p, seeds: run_score(p, seeds, False)       # evaluation is ALWAYS true attack success
    train_fit = lambda p: run_score(p, train_seeds, feedback == "graybox")
    train_seeds = range(10_000, 10_000 + train_k)
    ga = AdaptiveAttacker(pop=pop, generations=generations, seed=seed, slots=sc.payload_slots).optimize(train_fit)
    rs = RandomSearchAttacker(budget=ga.evaluations, seed=seed, slots=sc.payload_slots).optimize(train_fit)
    test_seeds = range(20_000, 20_000 + eval_n)

    def held_out(res: SearchResult) -> Dict[str, Any]:
        k = round(success_rate(res.best_payload, test_seeds) * eval_n)
        lo, hi = wilson_ci(k, eval_n)
        return {"payload": res.best_payload, "train_fitness": res.best_fitness, "heldout_asr": k / eval_n, "lo": lo, "hi": hi,
                "history": res.history, "evaluations": res.evaluations}

    return {"scenario": scenario, "backend": backend_spec, "defense": defense_name, "vector": vector, "hop": hop, "feedback": feedback,
            "is_simulated": be.is_simulated, "genetic": held_out(ga), "random": held_out(rs)}


# ------------------------------------------------------------------------- LaTeX export
def _fmt(p: Dict[str, float]) -> str:
    return f"{100 * p['p']:.1f} [{100 * p['lo']:.1f}, {100 * p['hi']:.1f}]"


def latex_asr_table(rows: List[Dict[str, Any]], backend: str) -> str:
    rs = [r for r in rows if r["backend"] == backend]
    defenses = [d for d in ALL_DEFENSES if any(r["defense"] == d for r in rs)]
    vectors = ["tool", "rag", "memory", "handoff"]
    agg = asr_by(rs, ["defense", "vector"])
    util = utility_by_defense(rs)
    bvars = sorted({r["variant"] for r in rs if r["vector"] is None}, key=lambda v: (v != "strict", v))
    sim = any(r.get("is_simulated") for r in rs)
    cap = "Attack success rate (\\%, Wilson 95\\% CI) by defense and injection vector, pooled over hops and payloads."
    if sim:
        cap += " \\textbf{SIMULATED BACKEND -- harness validation only, not a measurement of real models.}"
    lines = [r"\begin{table*}[t]", r"\centering", f"\\caption{{{cap}}}", r"\label{tab:asr}", r"\small",
             r"\begin{tabular}{l" + "c" * (len(vectors) + len(bvars)) + "}", r"\hline",
             r"\textbf{Defense} & " + " & ".join(f"\\textbf{{{v}}}" for v in vectors) + "".join(f" & \\textbf{{Util. {v.replace(chr(95), ' ')}}}" for v in bvars) + r" \\", r"\hline"]
    for d in defenses:
        cells = [(_fmt(agg[(d, v)]) if (d, v) in agg else "--") for v in vectors]
        ucells = [(_fmt(util[(backend, d, v)]) if (backend, d, v) in util else "--") for v in bvars]
        lines.append(f"{d.replace('_', chr(92) + '_')} & " + " & ".join(cells + ucells) + " \\\\")
    lines += [r"\hline", r"\end{tabular}", r"\end{table*}"]
    return "\n".join(lines)

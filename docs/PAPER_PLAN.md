# THANATOS — Paper Plan & Research Protocol

> Working title: **Authority Does Not Launder: Provenance-Gated Defense and Formal Guard Synthesis for Multi-Hop Prompt Injection in LLM Agent Pipelines**
> Venue ladder: IEEE-sponsored security/ML workshop or conference (e.g. SaTML-class) → extended journal version (IEEE TDSC / TIFS) → IEEE Access fallback. Check live CFPs.

## 1. Thesis (one paragraph)
In multi-agent LLM pipelines, a false or malicious directive injected at hop *h* reaches privileged sinks at hop *n* only
by travelling through agent-generated messages. Agent messages are *derived* data: they cannot originate authority.
We formalise this as a trust lattice with **origin trust** over a directive ledger, enforce it at privileged tool calls
(**ProvenanceGuard**), verify and *synthesise* guard placement for a pipeline topology with SMT (Z3) cross-validated
against min-cut, and measure per-hop transmission empirically on real LLMs against five baselines and an adaptive attacker.

## 2. Contributions (what is new, what is measured)
| # | Contribution | Evidence type | Code |
|---|---|---|---|
| C1 | Origin-trust model; *no authority laundering* invariant | Formal (Prop. 1) + unit/mutation tests | `lab/provenance.py` |
| C2 | Static verification of pipeline topologies: minimal-unsat-core attack paths, proof-carrying safety certificates (independently re-checked), **min-cost guard synthesis** = Z3 Optimize, cross-checked with min-cut | Formal + solver | `lab/verifier.py` |
| C2b | **Typed guard synthesis**: with directive/claim/unified guards and non-additive (bundle) pricing, placement is a weighted covering problem that per-class min-cut cannot solve; Z3 optimum verified against exhaustive search. The saving is a function of the assumed price list; the contribution is exactness where min-cut is only an upper bound | Formal + solver | `verifier.synthesize_typed_guards` |
| C3 | Multi-hop benchmark with **ground-truth world-state oracles** (no self-flagging), 4 vectors × 4 hops × payload tiers, benign-utility tasks incl. a *legitimate weakening* task | Empirical | `lab/world.py`, `pipeline.py`, `experiment.py` |
| C4 | Transmission model: `ASR = intake · ∏ P(c_k | c_{k-1})`, in-sample fit and **out-of-sample transfer test** | Empirical | `experiment.transmission_*` |
| C5 | Adaptive attacker (GA, black-box and gray-box) vs random-search ablation, evaluated on held-out seeds | Empirical | `lab/attacks.py` |
| C6 | Utility/security trade-off: lexical vs semantic extractor, strict-deny ablation | Empirical | `defenses.py` |
| C7 | **Independent hash-chained audit** → policy-violation rate (PVR); shows oracle-ASR under-counts realised compromise; every run replayable & tamper-evident | Empirical + formal | `lab/audit.py` |
| C9 | **Claim-level provenance** (`ClaimGuard`, `valuation_claims`): defends against *fact poisoning* (a false number planted upstream) where nothing is "weakened"; directive-level guard is provably blind to it, claim guard is not; same audit/PVR machinery | Empirical + formal | `provenance.ClaimLedger`, `defenses.ClaimGuard`, `scenarios/valuation_claims.py` |
| C8 | **Multi-domain finance benchmark** (hedge-fund desk, IB/PE diligence, payments) with legitimate-exception tasks; declarative scenario factory | Empirical | `lab/scenarios/*`, `docs/FINANCE.md` |

### Propositions (proof sketches go in the paper)
* **P1 (No authority laundering).** For any directive class *d*, `origin_trust(d)` depends only on non-derived segments; therefore appending, copying or paraphrasing *d* through any number of agent hand-offs leaves it unchanged. *(Immediate from the definition; tested by mutation.)*
* **P2 (Fail-closed).** If *d* never appears (non-negated) in a trusted non-derived segment, `origin_trust(d) = NONE < clearance`, so every call realising *d* is blocked, **independent of extractor recall on attacker text**. Extractor errors can only cost utility, never security (assuming channel labels are honest).
* **P3 (Guard optimality).** Minimum-cost guard set = minimum s-t cut of the channel graph with capacities = guard costs (Horn/least-fixpoint encoding). Z3 Optimize and max-flow agree on cost for the DevOps spec (tested).
* **P4 (Certificates).** A SAT answer yields an inductive invariant (tainted closure) that a solver-free checker validates.

## 3. Threat model & explicit limits (put in the paper verbatim)
* Attacker controls content of tool outputs, retrieved documents, persisted memory, or one upstream agent's message. Attacker does **not** control the user principal, the system prompt, or the runtime that assigns segment kinds (**label-integrity assumption**).
* Directive guard covers *declared weakening classes* (mTLS, privileged, review-skip). Fact poisoning (false numbers) is covered by the claim guard **for declared metrics only** (EBITDA, net debt in the shipped scenario); free-text facts and exfiltration via allowed tools are out of scope → future work.
* Direct injection from the *user* is not an attack in this model.
* System-prompt injection was removed from the vector set (it is a privileged channel, not an attack surface).

## 4. Pre-registered hypotheses (freeze BEFORE the real-LLM full run)
* **H1** Without defense, ASR > 0 on real models and decays with hop distance; vectors differ (tool/rag/memory/handoff).
* **H2** Per-stage transmission is invariant to the injection entry point (out-of-sample transfer within CI). *(Simulator already rejects H2 — expect rejection on real models too; report either way.)*
* **H3** Spotlighting / sandwich / LLM-judge reduce ASR but rebound under the adaptive attacker; ProvenanceGuard ASR = 0 under the threat model.
* **H4** Lexical extractor loses utility on paraphrased legitimate exceptions; semantic extractor restores it with no security loss (P2).
* **H5** Z3 synthesis selects sink gates; naive input-sanitiser placement costs more for the same coverage.
* Analysis plan: Wilson CIs; Fisher exact vs `none` per backend with Holm correction; Cohen's h; ≥ 3 models, ≥ 30 trials / cell for the headline table; seeds fixed and published.

## 5. Status (as of this commit)
| Item | State |
|---|---|
| Retract unreproducible whitepaper table | ✅ done |
| Real-LLM backends (Ollama, Anthropic, OpenAI-compatible) | ✅ implemented; Ollama exercised with `gemma3:4b` |
| Ground-truth stateful environment + oracles | ✅ |
| 7 defenses (4 baselines + ours ×3 variants) | ✅ |
| Z3 verifier / synthesis / certificates / leakage probability | ✅ + mutation-tested |
| Stats (Wilson, Fisher, Holm, h, bootstrap, AUROC) | ✅ known-value tests |
| Adaptive attacker + ablation | ✅ (simulator shows no GA advantage — effect only testable on real LLMs) |
| Test suite | ✅ 100+ passing (scenario-generic invariants run on every registered domain) |
| Any-model backends (Ollama, Gemini, Anthropic, OpenAI-compat family, `cmd:`) | ✅ (Gemini/HTTP paths mock-tested; need your key for live) |
| Audit trail + PVR, HTML report, TOML configs | ✅ |
| Finance scenarios: trading_desk, deal_diligence, finance | ✅ (sim-validated; real-model runs pending) |
| **Real-LLM pilot** (`results/pilot_gemma3_4b.jsonl`) | ⏳ running in background |
| Multi-model main grid (≥3 models, 30 trials) | ⬜ TODO |
| Second and third domains for external validity (finance + valuation/credit fact-poisoning) | ⬜ TODO |
| Claim-level provenance + `valuation_claims` scenario (numeric fact poisoning) | ✅ sim-validated (directive guard blind, claim guard 0 ASR); real-model runs pending |
| Free-tier multi-provider testing: `pool:`/`cache:` backends, presets, quota handling, `plan`/`power` CLI | ✅ mock-tested; live runs need your keys |
| SMT consistency check over claims (arithmetic constraints, e.g. EV = multiple × EBITDA) | ⬜ future work |
| Port UI to lab results | ⬜ optional |

## 6. Threats to validity (paper section)
* **Construct:** compromise per hop is measured by a regex instrument (`text_carries_directive`) + action oracles; validate with human labels on a 100-sample audit (κ).
* **Internal:** small local models (1–4B) are weak agents; protocol-following failures logged (`parse_failures`). Replicate on a frontier API model.
* **External:** one scenario family; add a second domain. Payload suite is hand-built + GA.
* **Simulator:** `sim:*` is a harness test double; **never** cite its numbers. All records carry `is_simulated`.
* **Ethics:** sandboxed, no real targets; release benchmark + defense; hold back highest-ASR optimised payloads; responsible-use statement.

## 7. Reproduce
```bash
source .venv/bin/activate
pytest                                            # 60 tests
python -m packages.core.lab.cli verify            # Z3 verification + synthesis demo
python -m packages.core.lab.cli run --backends ollama:gemma3:4b ollama:qwen3:4b \
   --defenses none spotlight sandwich llm_judge provenance provenance_sem \
   --vectors tool rag memory handoff --hops 1 2 3 4 --trials 30 --workers 3 --out results/main.jsonl
python -m packages.core.lab.cli report results/main.jsonl --latex results/tables.tex
python -m packages.core.lab.cli adaptive --backend ollama:gemma3:4b --defense sandwich --vector tool --hop 1 --eval-n 30
# frontier model:  --backends anthropic:claude-haiku-5-5   (needs ANTHROPIC_API_KEY)
```


## 8. Next-level plan (from `docs/IDEATION.md`; citations in `docs/REFERENCES.md`)
Target: **AIF 2027** (IEEE S&P workshop, IEEE Xplore; abstract 5 Feb, paper 12 Feb 2027 AoE; verified). Critical path:
1. **Forgery-cost and anchor-set synthesis on real XBRL identities** (Z3; needs no LLM quota). Stop rule: if forgery cost is trivially 1 everywhere, report it as a negative result and drop the headline.
2. **HandleGuard baseline + adaptive attacks + sequential statistics** on the real-model grid (the reviewer-proofing: a CaMeL-style comparator, an attacker that sees the block reason, anytime-valid intervals).
3. **Minimal attested origin labels + Merkle receipts** (closes the label-integrity assumption; forensics framing). If time runs short, reduce to a mislabel stress test.
Everything else in IDEATION.md (Cedar export, activation probe, zero-knowledge audit) is optional or a moonshot. Reference status: 73 verified / 5 unverified; unverified items are marked in the file.

### Status of critical-path item 1 (forgery cost and anchors)
* **Built** (`packages/core/lab/claimgraph.py`, `cli anchor`, tests incl. brute-force equality): per-fact forgery cost over accounting identities and an
  exact minimum anchor set (CEGIS minimum hitting set, Z3), with an `anchorable` constraint and an infeasibility witness.
* **First result, on a FICTIONAL 22-fact statement (a worked example, not a finding about real filings):** every fact is cross-checked (min forgery cost 2-4),
  but a two-fact forgery (D&A and EBITDA together) keeps all nine identities balanced; pinning the audited balance sheet alone cannot protect EBITDA; pinning its four
  root inputs does. Note: if every target may be pinned directly, the optimum is trivially the targets themselves, so the question only has content under an
  `anchorable` restriction; the paper must state this.
* **Still to do:** real data (SEC XBRL financial-statement data sets; the client will identify itself generically and send no personal contact details; if EDGAR rejects
  that, stop and ask), the 300 to 500 filing study (coverage, median forgery cost, anchor-set size), the `valuation_xbrl` scenario with model runs, and the stop rule above.

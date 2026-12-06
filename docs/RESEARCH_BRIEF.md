# THANATOS Research Brief (as of 2026-12-06)

Method: web search plus page fetches. For most papers I read the abstract page only, not the full text. Numbers are the authors' own claims. Anything I could not confirm is marked **unverified**. Nothing here has been cross-checked by a second source unless stated.

## 0. What the repo has today (so the comparison is fair)
- Directive guard (`ProvenanceGuard`). A tool call that realises a *declared* weakening class (3 classes in `provenance.py`) is allowed only if a **non-derived** segment with trust >= USER contains a matching directive. Directives are found by regex ("lexical") or broader regex ("semantic", a stand-in for an LLM extractor).
- Claim guard (`ClaimGuard`). A committed number that deviates from the system of record needs a trusted, non-derived origin that states the same value. Declared metrics only (EBITDA, net debt).
- Z3 encoding of taint reachability, min-cost guard synthesis cross-checked with min-cut, and a solver-free certificate check.
- Hash-chained traces plus an independent auditor that re-derives the ledger (PVR metric).
- Finance scenarios with legitimate-exception tasks.
- **Evidence state.** The 21k-row `sim_all_domains.jsonl` is simulator output and must not be cited. The only real-LLM data is a 60-row gemma3:4b pilot. `results/gemini_main.jsonl` is empty. A reviewer will say "no real results yet".

## 1. Related work (2023-2026) and honest comparison

### 1.1 Table
| Work (source) | What it does | THANATOS adds | THANATOS lacks / is weaker or only similar |
|---|---|---|---|
| **CaMeL**, Debenedetti et al. (DeepMind), [arXiv 2503.18813](https://arxiv.org/abs/2503.18813) | Privileged LLM writes a plan from the trusted query. A quarantined LLM reads untrusted data. A custom interpreter enforces capability policies on actual data flow. The abstract reports 67% of AgentDojo tasks solved, a later copy reports 77% vs 84% undefended ([MIT copy](https://css.csail.mit.edu/6.858/2026/readings/camel.pdf)). | Multi-hop measurement, SMT placement, audit, finance tasks. | **Weaker core mechanism.** CaMeL tracks real value flow in an interpreter. THANATOS matches directive *text* in non-derived segments, so a user sentence that merely mentions a class authorises any call of that class. Only 3 declared classes. No CaMeL baseline. |
| **multi-CaMeL / "Can CaMeLs Talk?"**, [arXiv 2610.05640](https://arxiv.org/abs/2610.05640) (Oct 2026, preprint) | Shows CaMeL's guarantee does not compose across agent-as-tool boundaries. Adds an agent-to-agent protocol carrying provenance, plus MultiAgentDojo. Reports 0.0% ASR vs 12.9% with no CaMeL. | Finance scenarios, claim-level facts, audit. | **Closest threat to the multi-agent provenance novelty claim.** Same idea, a benchmark we don't use, 4 months old. We must cite and compare it. |
| **FIDES**, Costa et al. (Microsoft), [arXiv 2505.23643](https://arxiv.org/abs/2505.23643) | Confidentiality/integrity labels, deterministic planner enforcement, evaluated on AgentDojo and WASP. Shipped experimentally in [Microsoft Agent Framework](https://learn.microsoft.com/lt-lt/agent-framework/agents/security). | Similar lattice idea, plus Z3 and audit. | FIDES is label-propagating IFC on real tool values with a product implementation. Our lattice is coarser. |
| **Conflux**, [arXiv 2611.08768](https://arxiv.org/abs/2611.08768) (Nov 2026, preprint) | Kernel derives authority from provenance and intersects permissions of all influencing principals. Theorem under "no-laundering provenance" and other assumptions. | Empirical hop study, finance tasks. | **P1 ("no authority laundering") is essentially their assumption and theorem.** Ours is a one-line definition. |
| **SafeFlow**, [arXiv 2607.25255](https://arxiv.org/abs/2607.25255) (Jul 2026, preprint) | Semantic taints propagate through a delegation graph, with validation before irreversible actions. | Formal placement, claims. | Same problem and shape. Four benchmarks. |
| **Formal Policy Enforcement for Agentic Systems**, [arXiv 2602.16708](https://arxiv.org/abs/2602.16708) | Datalog policies over runtime event graphs, covering cross-agent provenance. | SMT placement synthesis, finance. | More expressive policy language. |
| **AuthGraph**, [arXiv 2605.26497](https://arxiv.org/abs/2605.26497) | Compares a provenance graph from the run against an authorization graph from clean intent. Reports AgentDojo ASR 40% to 1%, 76% utility, and beats CaMeL, DRIFT, Progent. | Z3, audit, finance. | They have real AgentDojo numbers. We have none. |
| **Progent**, [arXiv 2504.11703](https://arxiv.org/abs/2504.11703); **DRIFT**, [arXiv 2506.12104](https://arxiv.org/abs/2506.12104); **AgentSpec**, [arXiv 2503.18666](https://arxiv.org/abs/2503.18666) (ICSE 2026) | Tool-level privilege DSLs, dynamic rule validation, runtime enforcement rules. | Provenance condition, not just static privilege. | Their policy languages are richer. Our gates are hard-coded per scenario. |
| **Design patterns for securing LLM agents**, [arXiv 2506.08837](https://arxiv.org/abs/2506.08837); Meta **Agents Rule of Two**, [blog](https://ai.meta.com/blog/practical-ai-agent-security/) | Architectural patterns (action-selector, plan-then-execute, dual-LLM). Rule of Two caps agents at two of {untrusted input, sensitive access, state change}. | Quantitative per-hop evidence (once real). | Ours is a mechanism inside the same design space. Rule of Two ignores cascades per a critique ([source](https://kenhuangus.substack.com/p/the-rule-of-two-vs-reality-why-metas), secondary). |
| **Instruction Hierarchy**, [arXiv 2404.13208](https://arxiv.org/abs/2404.13208); **StruQ**, [arXiv 2402.06363](https://arxiv.org/html/2402.06363v2); **SecAlign**, [arXiv 2410.05451](https://arxiv.org/html/2410.05451v3) | Train the model to rank instruction sources, or separate prompt and data channels. | Model-independent, deterministic at the sink. | These are training-time. A later independent evaluation reports StruQ/SecAlign lose utility and fall to GCG ([arXiv 2505.18333](https://arxiv.org/pdf/2505.18333)). That motivates enforcement outside the model but is not a comparison we ran. |
| **Spotlighting**, [arXiv 2403.14720](https://arxiv.org/abs/2403.14720); Gemini lessons, [arXiv 2505.14534](https://arxiv.org/abs/2505.14534) | Delimit, datamark or encode untrusted text. Google reports spotlighting loses effectiveness under adaptive attack. | We include it as a baseline. | Our spotlight/sandwich are prompt-only, minimal versions. |
| **Prompt Infection**, [arXiv 2410.07283](https://arxiv.org/abs/2410.07283); **MAS hijacking**, [arXiv 2503.12188](https://arxiv.org/abs/2503.12188) and [ControlValve 2510.17276](https://arxiv.org/abs/2510.17276); **Beyond Single-Model Injection**, [arXiv 2609.22949](https://arxiv.org/abs/2609.22949) | Self-replicating injection across agents. Metadata-driven control-flow hijack (45-64% malicious code execution). ControlValve enforces permitted control-flow graphs. Signing and provenance (31.2% to 4.2%). | A hop-indexed benchmark with world-state oracles. | **"Hop-by-hop transmission" is not new.** Multi-hop measurement studies exist ([2612.04649](https://arxiv.org/abs/2612.04649), [Research Square rs-11162232](https://www.researchsquare.com/article/rs-11162232/v1); I only saw snippets, and they disagree on direction). |
| **AgentDojo**, [NeurIPS 2024](https://neurips.cc/virtual/2024/poster/97522); **InjecAgent**, [ACL Findings 2024](https://aclanthology.org/2024.findings-acl.624.pdf); **ASB**, [ICLR 2025](https://www.iclr.cc/virtual/2025/poster/29432); **WASP**, [NeurIPS 2025 D&B](https://neurips.cc/virtual/2025/poster/121728) | Standard benchmarks (state-checked utility/security in AgentDojo; 1,054 cases in InjecAgent; NRP utility-security metric in ASB). | Multi-hop pipelines, finance, audit-based metrics. | Reviewers will expect numbers on at least AgentDojo. One paper argues AgentDojo and ASB attacks are weak and saturated ([arXiv 2510.05244](https://arxiv.org/abs/2510.05244)). |
| **Attacker Moves Second**, Nasr et al., [USENIX Security 2026](https://www.usenix.org/conference/usenixsecurity26/presentation/nasr) | 12 published defenses were bypassed by adaptive attacks, mostly above 90% ASR. | Our GA attacker is a start. | Our GA is weak and sim-evaluated. This paper sets the bar for "adaptive". |
| **Finance:** Fake News, Real Crashes, [arXiv 2610.26438](https://arxiv.org/abs/2610.26438); Options-agent safeguards, [arXiv 2610.24289](https://arxiv.org/abs/2610.24289); FinVault, [arXiv 2601.07853](https://arxiv.org/abs/2601.07853) | Fabricated news hits 62% ASR vs 14% for prompt injection. Only hierarchical aggregation helped, and no provenance defense was tested. Among 26 options agents, 10 of 22 order-capable ones enforce pre-trade limits outside the model and none authenticate text sources. FinVault is **withdrawn** on arXiv; do not cite it as a benchmark. | A concrete provenance defense for the fact-poisoning threat they measure. | They use real market data (15 stocks, ~10k decisions). Ours is fictional and tiny. |
| **Audit:** Agent Flight Recorder, [arXiv 2609.01931](https://arxiv.org/abs/2609.01931); IETF [draft-sharif-agent-audit-trail-06](https://datatracker.ietf.org/doc/html/draft-sharif-agent-audit-trail-06); Memory provenance laundering, [arXiv 2607.29167](https://arxiv.org/abs/2607.29167) | Hash-chained agent audit trails already exist, some with on-chain anchoring. A related paper shows memory consolidation can launder provenance. | An independent re-deriving auditor and the PVR metric. | A bare hash chain is not novel. |

### 1.2 Novelty risk (blunt)
**Not novel (do not headline):**
- Origin-trust lattice and "agent text cannot create authority". This is taint/IFC, covered by CaMeL, FIDES, Conflux, multi-CaMeL, SafeFlow.
- Hop-by-hop injection and its measurement.
- Hash-chained logs.
- Min-cut guard placement. P3 is literally s-t min-cut, so Z3 is overkill unless it handles constraints min-cut cannot.

**Plausibly novel (my search found no prior art, but absence is weak evidence):**
1. **Claim-level provenance for numeric fact poisoning at privileged finance sinks.** The deviation-from-system-of-record rule plus the proof that the directive guard is blind to this threat. The threat is now documented (2610.26438) with no provenance defense tested. Caveat: it is narrow (declared metrics, assumed-correct record).
2. **Solver-backed guard placement with proof-carrying certificates for agent topologies,** if extended with side constraints (budget, multiple clearances, guard types) where min-cut is insufficient.
3. **Audit-derived PVR as a defense-independent metric,** showing oracle-ASR undercounts realised policy violations, alongside legitimate-exception tasks that measure utility cost of over-blocking. Modest, but a real methodological point.

## 2. Positioning

### 2.1 Candidate framings
| # | Framing | Risk | Verdict |
|---|---|---|---|
| A | "Authority does not launder": provenance-gated defense for multi-hop injection (current working title) | Collides head-on with multi-CaMeL, Conflux, FIDES, SafeFlow | Do not lead with it |
| B | **"Fact poisoning, not just prompt injection": claim-level provenance, fail-closed gates and replayable audit for finance agent pipelines** | Narrow scope, needs real runs and a CaMeL-style baseline | **Recommended.** Matches the one empirically documented gap and uses all unique parts (claim guard, legitimate exceptions, audit) |
| C | Evaluation methodology: "Oracle ASR undercounts: defense-independent audit and security-utility measurement for agent pipelines" | Less exciting, needs a clear demonstration | Good second paper, or the evaluation section of B. Fits AIF and SAIS "negative results" themes |

Frame A's lattice as "background we adopt (cite CaMeL/FIDES/Conflux)", not as a contribution.

### 2.2 What a reviewer will demand that we lack
| Demand | Status | Why |
|---|---|---|
| Real-LLM results, multiple models, including one frontier model | Missing (60-row pilot, simulator rows) | Everything else is moot without it |
| A CaMeL/multi-CaMeL-style baseline, plus Progent/AuthGraph-style baselines if feasible | Missing | Nearest competing mechanisms |
| AgentDojo (and ideally a multi-agent variant such as MultiAgentDojo, availability unverified) | Missing | Standard, comparable numbers |
| Adaptive attacks per [Nasr et al.](https://www.usenix.org/conference/usenixsecurity26/presentation/nasr), aimed at the guard itself (extractor evasion, label confusion, text that mirrors the user's wording) | GA only, sim only | "Adaptive" is now a hard requirement |
| Label-integrity failure analysis | Assumed | In the options-agent study none of 26 systems authenticated text sources, so this is the weak point in practice |
| Human validation of the compromise instrument (kappa) | Missing | Regex instrument is a construct-validity risk |
| Real or realistic financial data and a comparison to the fact-poisoning benchmark | Fictional data | Needed to claim finance relevance |
| Comparison against LLM-based claim verification or cross-checking | Missing | Obvious alternative to the claim guard |

## 3. Venues (today 2026-12-06)

### 3.1 Deadlines I could verify
| Venue | Type | Deadline | Fit / note |
|---|---|---|---|
| [STALA 2027](https://www.ndss-symposium.org/?p=25367) (NDSS workshop, 22 Mar 2027) | Workshop, ISOC proceedings, not IEEE | **11 Dec 2026 AoE** (5 days) | 8 pp, or 4 pp short/position. Topics match. Not feasible with sim-only data. Skip unless a short position paper is acceptable |
| [AIF 2027](https://cybersciencelab.com/events/workshop-ai-forensics/aif-2027/) (workshop at IEEE S&P 2027, 20 May 2027) | **IEEE SPW proceedings (IEEE Xplore)** | Abstract 5 Feb, paper **12 Feb 2027 AoE** | 6 pp short or 13 pp full. Audit/replay/chain-of-custody angle fits framing C and the audit half of B. **Verified 2026-12-06** by reading the workshop page directly: co-located with IEEE S&P 2027 (20 May 2027, Montreal); abstract 5 Feb, paper 12 Feb 2027 AoE; proceedings in IEEE Xplore; notification 19 Mar, camera-ready 8 Apr; research 13 pp (+5 refs), short 6 pp (+5). An earlier cross-check that failed to find it on the S&P workshop list was wrong; it is workshop 4 on that list. |
| [SAIS '27](https://www.usenix.org/node/326600) (USENIX, 7-8 Jun 2027, Santa Clara) | Conference, not IEEE | **4 Feb 2027 AoE** | 13 pp. Explicitly invites negative results and inter-agent firewalls. Strong but needs real evals within 8 weeks |
| [IEEE SaTML 2027](https://satml.org/call-for-papers/) (3-6 May 2027) | IEEE-sponsored | 29 Sep 2026, **passed** | Next cycle likely about Sep 2027 (**unverified**, extrapolated) |
| [IEEE EuroS&P 2027](https://www.ieee-security.org/Calendar/cfps/cfp-EuroSnP2027.html) (Madrid, 5-9 Jul 2027) | IEEE | 2 Dec 2026, **passed** | Workshop CFPs not found (**unverified**) |
| [IEEE S&P 2027](https://sp2027.ieee-security.org/cfpapers.html) | IEEE | Cycle 2 17 Nov 2026, **passed** | Cycle 1 for the 2028 edition likely about June 2027 (**unverified**; the 2027 edition used 11 Jun 2026) |
| AAAI-27 workshops | AAAI | 20 Nov 2026 per [AAAI](https://aaai.org/conference/aaai/aaai-27/workshops-call/), **passed** | No agent-security workshop found |
| ICLR 2027 workshops | ML | Proposals closed 9 Oct 2026 per [ICLR](https://iclr.cc/Conferences/2027/CallForWorkshops) | Workshop paper CFPs not yet found (**unverified**) |
| ICAIF (ACM finance AI) | ACM | ICAIF 2026 (Milan, Nov 2026) deadline reportedly extended to 9 Aug 2026 (aggregator-level source, **unverified**); 2027 CFP not found | Relevant finance venue to watch for 2027 (**unverified**) |

### 3.2 Ladder (student-realistic)
1. **Workshop paper** (AIF 2027, an IEEE S&P workshop with IEEE Xplore proceedings, deadline verified in the venue table; or SAIS '27 if evals land). Needs: real-LLM grid, one baseline, honest limits.
2. **Conference** (SaTML 2028 / EuroS&P 2028 / S&P 2028; dates unverified). Needs: CaMeL baseline, AgentDojo numbers, adaptive attacker.
3. **Journal extension:** IEEE TDSC (computer.org [submission page](https://computer.org/csdl/journals/tq/write-for-us/15068); page limit 12 pages from a 2018 policy, **verify current**), or IEEE TIFS. TDSC has a CFP on trust/privacy/security in agentic systems ([URL](https://www.computer.org/digital-library/journals/tq/cfp-trust-privacy-security-agentic-systems), fetch was blocked so deadline **unverified**).
4. **Fallback:** [IEEE Access](https://ieeeaccess.ieee.org/about/article-processing-charges/) (APC listed as $2,160 plus taxes). It is an option, not a goal.

## 4. Industry relevance (guidance, not promises)

| Team type | Why they'd care | What impresses them |
|---|---|---|
| AI-security vendors (the space consolidated in 2025: [Check Point/Lakera](https://www.checkpoint.com/press-releases/check-point-acquires-lakera-to-deliver-end-to-end-ai-security-for-enterprises/), [Snyk/Invariant Labs](https://snyk.io/jp/news/snyk-acquires-invariant-labs-to-accelerate-agentic-ai-security-innovation/), others per [Forrester](https://www.forrester.com/blogs/securing-ais-ma-feeding-frenzy-is-on)) | Runtime enforcement for agents is a product category | Honest ASR with CIs, false-block rate, latency, and a policy a customer can write |
| Frontier-lab and big-tech agent platforms (DeepMind CaMeL, Microsoft FIDES in Agent Framework, Meta Rule of Two, NIST CAISI [AgentDojo-Inspect](https://www.nist.gov/blogs/caisi-research-blog/insights-ai-agent-security-large-scale-red-teaming-competition)) | They already run deterministic enforcement and adaptive red-teaming | A fair comparison to their designs, and a failure analysis that finds something they did not report |
| Bank, fintech and quant model-risk / AI-governance teams | Fed [SR 26-2](https://www.federalreserve.gov/supervisionreg/srletters/SR2602.pdf) (17 Apr 2026) replaced SR 11-7 and states generative and agentic AI are out of its scope, leaving governance to firms' broader practices. [FINOS AI Governance Framework v2.0](https://www.finos.org/blog/finos-ai-governance-framework-v2.0-addressing-agentic-ai-risks-in-a-rapidly-evolving-landscape) adds agentic risks (action authorization bypass, tool-chain injection) | A control mapped to named risks, evidence a validator can replay (hash-chained trace, PVR), and clear label-integrity assumptions |

**Fix in `docs/FINANCE.md`:** it cites "SR 11-7-style" validation. SR 11-7 was superseded in April 2026. Update the reference, and note the agentic carve-out.

### 4.1 Presenting the repo credibly
- **README.** The top-level README still leads with the old scripted 7-agent demo, a "100% pass rate" badge and "22 passed", which conflicts with "100+" and "60 tests" elsewhere. Lead with the lab and one claim. Move legacy engines to a "legacy demo" section. Make one test count true and generated.
- **Structure:** one-paragraph problem, threat model with the label-integrity assumption in the first screen, results table (real runs only, Wilson CIs, n stated), explicit "what this does not do", then reproduction in 3 commands.
- **Results table columns:** defense, ASR (with CI), utility, false-block rate on legitimate exceptions, PVR, added latency. Include CaMeL-style and spotlighting baselines. Mark every simulated number `sim` or remove it.
- **Demo (90 seconds):** an injected note changes a price/EBITDA, the pipeline blocks at the publisher, the audit chain verifies, then one flipped byte breaks the chain.
- **Write-up:** short arXiv-style PDF, with a limitations section stronger than any reviewer's. Release seeds, configs and raw JSONL. Archive on Zenodo (as SaTML does for artifacts). Hold back the highest-ASR optimised payloads, as the plan says.

## 5. Top 10 next steps
| # | Item | Effort | Why |
|---|---|---|---|
| 1 | Real-LLM main grid: >= 3 models including one frontier, >= 30 trials/cell, run H1-H5 as pre-registered; add a few models behind the free-tier backends | M (compute and keys) | Nothing is citable until this exists |
| 2 | CaMeL / multi-CaMeL-style baseline (dual-LLM with value-level capabilities) in the same harness | L | Closest competitor. Also tests whether our text-matching is much weaker than data-flow tracking |
| 3 | Adapter to AgentDojo (e.g. NIST's [agentdojo-inspect](https://catalog.data.gov/dataset/agentdojo-inspect) fork) for external-baseline numbers, and check MultiAgentDojo availability (unverified) | M-L | Comparable numbers reviewers know |
| 4 | Adaptive attacks aimed at the guard: extractor evasion, mirroring the user's words, label confusion; human red-team round, not only GA | M | [Nasr et al.](https://www.usenix.org/conference/usenixsecurity26/presentation/nasr) makes this mandatory |
| 5 | Repo credibility pass: README restructure, one true test count, fix SR 11-7 reference, `make repro`, 90-s demo, Zenodo archive | S | Cheap and removes easy reasons to dismiss the work |
| 6 | Fact-poisoning evaluation: replicate a "Fake News, Real Crashes"-style trading-agent task in our harness and compare ClaimGuard vs hierarchical aggregation vs LLM cross-check; add the planned SMT consistency check (EV = multiple x EBITDA) | M | This is the recommended paper's core |
| 7 | Label-integrity stress test: mislabel x% of segments (forwarded email, pasted text, memory consolidation) and plot ASR; test the P2 "extractor errors only cost utility" claim with an LLM extractor | S-M | The assumption that most limits the claims |
| 8 | Benign utility at scale: more legitimate-exception tasks, paraphrased, human-written; report false-block rate and token/latency cost | M | Security with no utility is trivial (deny-all) |
| 9 | Show where SMT beats min-cut: random topologies, side constraints (budgets, multiple clearances, mixed guard types), runtime scaling | S-M | Otherwise "Z3 for min-cut" is a reviewer objection |
| 10 | Construct validity: human-label 100 samples (kappa) for the regex compromise instrument, and compare the hop-decay curve with [2612.04649](https://arxiv.org/abs/2612.04649) and [rs-11162232](https://www.researchsquare.com/article/rs-11162232/v1) | S | Needed for the hop-decay claim, and gives the paper something to say about conflicting prior findings |

**Suggested timeline:** items 1, 5, 7, 8 and one baseline before 12 Feb 2027 for a 6-page AIF short paper. Items 2-4 and 6 for a full conference paper in the next cycle.

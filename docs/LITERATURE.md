# THANATOS: literature, the gap, and what to cite

Written 2026-12-11 for whoever writes the paper. Companion to `PAPER_HANDOVER.md`.

**Ready-to-use bibliography: `docs/paper/references.bib`.** Its keys match the paper's. To switch the paper to BibTeX, replace the whole `thebibliography` block in `thanatos_ieee.tex` with:

```latex
\bibliographystyle{IEEEtran}
\bibliography{references}
```

Only works you `\cite` will appear.

## 1. How we arrived at the idea

1. **We started** with multi-hop prompt injection: a hidden instruction travelling from agent to agent, stopped by tracking where it came from.
2. **The literature search showed that was crowded.** Origin tracking, "agent text cannot create authority", multi-hop propagation, hash-chained logs and policy layers were all published already (CaMeL, FIDES, multi-CaMeL, Conflux, SafeFlow and others).
3. **We found a narrower opening:** an attacker who gives no instruction and only states one believable false number. This was measured in finance (Fake News, Real Crashes) without testing any origin-based defense.
4. **We reframed the work** around claim-level provenance for planted numeric facts in finance pipelines, and kept the general origin-tracking idea as background we build on, not as our contribution.

5. **A further search on 11 December found the narrower idea is also crowded.** Checking where each tool-call argument came from (`pact`, `sara`), gating sensitive fields (`cxi`) and the laundering of authority through copies, summaries and memory (`originbound`, `silence`, `launderbench`) are all published. **The check is therefore not our novelty.** What is left, to our knowledge, is the study: planted numbers in finance chains measured on real models, manipulation cost on real filings, which part of the rule matters, the gap between final-step success and audit, and the cost on an outside suite.

The longer record is in `IDEATION.md` and `RESEARCH_BRIEF.md` (6 December). Their "to do" items and our-status notes are older than this file.

## 2. The gaps, and what we can honestly say about each

"Open" means **we found no earlier work in a search that mostly read abstracts**. That is weak evidence. Write "to our knowledge", never "first".

| Gap | Who shows it | What we did | How strong |
|---|---|---|---|
| A planted false number carries no instruction, so injection detectors miss it | `fakenews`, `utility` | Measured Prompt Guard against our *authority* payload; it passed | Measured, 3 models, one payload style |
| No origin-based defense had been tested for this in finance | `fakenews`, `options` | Claim-level check, measured on real models | Main result; small samples |
| Claim checkers look for honest mistakes, not an attacker who keeps the arithmetic balanced | `verifin`, `finverify`, `finverbench` | Manipulation-cost study with Z3, identity-consistent payload | Measured; 16 runs plus 28 filers |
| Judging only the final step can miss that the false value was used earlier | our own observation | Independent hash-chain audit | Measured; large gap on some models |
| It was unclear which part of an origin rule does the work | our own question | Rule ablation | Exploratory, replay only |
| Provenance checks exist for tool arguments, but we found none studied on planted financial figures with identity-consistent manipulation | `pact`, `sara`, `cxi` | Measured both | Narrow; read those three papers to confirm |
| Origin labels are often assumed, and agents do not authenticate sources | `options`, `authprompts` | Signed labels implemented | **Built, not evaluated.** Do not claim a result |
| Strict provenance may block honest work | `camel` and others report utility | Revision tasks and AgentDojo replay | Shows a real cost; **still open** |
| Static attacks overstate a defense | `nasr` | Local-model adaptive attacker, attack search | Weak: one small model; **still open** against strong attackers |
| Firms need their own evidence for agentic AI | `sr262`, `finra` | Replayable audit trail | Motivation only, **not** a compliance claim |

## 3. What to cite where

| Paper section | Keys |
|---|---|
| Introduction (motivation) | `greshake`, `fakenews`, `poisonalpha`, `tradingagents`, `standing`, `finra`, `sr262` |
| Why a model accepts a planted fact | `poisonedrag`, `chameleon`, `clasheval`, `flooding` |
| Related work: **closest work, must appear** | `pact`, `sara`, `cxi`, `originbound`, `silence`, `launderbench`, `standing` |
| Related work: origin and information flow | `camel`, `fides`, `progent`, `agentspec`, `drift`, `pcas`, `rtbas`, `ifcsystem` |
| Classic integrity (shows depth) | `biba`, `clarkwilson`, `denning`, `deputy` |
| Related work: multi-agent and memory | `multicamel`, `conflux`, `authgraph`, `safeflow`, `agate`, `memlaunder`, `sybil` |
| Related work: finance | `verifin`, `finverify`, `finverbench`, `fakenews`, `utility` |
| Related work: attacks and benchmarks | `agentdojo`, `injecagent`, `asb`, `nasr` |
| Threat model and method | `rfc8032`, `rfc9162`, `z3`, `xbrlcalc` |
| Baselines | `promptguard`, `camel`, `fides` |
| Experimental setup | `gemma3`, `gptoss`, `agentdojo`, `ppo`, `supcon`, `sbert`, `minilm`, `dspy` |
| Statistics | `wilson`, `holm`, `ramdas`, `betting` |
| Limitations | `nasr`, `probemas`, `kimcorr` |

The paper cites 31 now. A short conference paper usually has 20 to 40. Do not cite all of these: a reference you cannot explain is a risk in review.

## 4. Before you cite

* **Read what you cite.** Most entries were read at abstract level only. Read `pact`, `sara`, `cxi`, `originbound`, `agate`, `camel`, `fakenews` and `verifin` in full first. Entries added on 11 December were described from their abstracts, and some older ones from general knowledge.
* **Do not quote a paper's numbers** from our notes without finding them in the paper.
* **Titles and authors** of the arXiv entries were matched against arXiv on 11 December. Publication venues are as stated by arXiv or our notes; check them on the publisher's page.
* **Nine entries at the end of the `.bib`** (`biba`, `denning`, `clarkwilson`, `deputy`, `wilson`, `holm`, `ucb`, `sb3`, `z3tacas`) come from general knowledge and were not checked. Confirm each.
* **Do not cite FinVault** (arXiv 2601.07853). Its arXiv record says it was withdrawn over legal and intellectual property concerns, so it is left out of the `.bib`.
* `docs/REFERENCES.md` also lists venue pages and a few UNVERIFIED rows. Do not cite those.

## 5. The papers

### CLOSEST RECENT WORK: read these first, the paper must discuss them

| Key | Paper | Why it matters to us | In paper |
|---|---|---|---|
| `pact` | Linfeng Fan et al., [The Granularity Mismatch in Agent Security: Argument-Level Provenance Solves Enforcement and Isolates the LLM Reasoning Bottleneck](https://arxiv.org/abs/2605.11039) (2026) | Tracks where each tool-call argument came from and checks it against a trust requirement for its role. Very close to our check. |  |
| `sara` | Xiaokun Guo et al., [When Tool Outputs Become Commands: Separating Action Induction from Runtime Authorization in Tool-Augmented LLM Agents](https://arxiv.org/abs/2608.27146) (2026) | Authorises a call only against the user goal and audited evidence, with argument-level support; stops repetition from granting authority. |  |
| `cxi` | Igor Santos-Grueiro, [Context-to-Execution Integrity for LLM Agents](https://arxiv.org/abs/2607.06000) (2026) | A deterministic gate at execution; protected fields need their own authority. |  |
| `originbound` | Yedidel Louck, [Securing LLM-Agent Long-Term Memory Against Poisoning: Non-Malleable, Origin-Bound Authority with Machine-Checked Guarantees](https://arxiv.org/abs/2606.24322) (2026) | Shows content- and history-based memory defenses can be laundered, including by manufactured corroboration. Close to our idea, with a proof. |  |
| `agentsentry` | Rohan Sequeira et al., [Agent-Sentry: Bounding LLM Agents via Execution Provenance](https://arxiv.org/abs/2603.22868) (2026) | Uses the provenance of arguments to bound agent behaviour; evaluated on AgentDojo. |  |
| `silence` | Yibo Hu, [Silence Is Endorsement: Verification-Status Laundering in LLM Agent Pipelines](https://arxiv.org/abs/2609.20211) (2026) | Handoffs lose the fact that a claim was never verified. |  |
| `launderbench` | Jiajun Jiao et al., [LaunderBench: A Controlled Diagnostic of Provenance Use and Handoffs in LLM Research Agents](https://arxiv.org/abs/2611.38579) (2026) | Models treat echoes of one weak origin as independent confirmation. |  |
| `endolaunder` | Tommaso Cerruti et al., [Agent Memory Is a Surface for Endogenous Authorization Laundering](https://arxiv.org/abs/2609.01836) (2026) | Agent memory creates false authority; includes finance tasks. |  |
| `standing` | Yedidel Louck et al., [Standing, Not Truth: Who May Say What About Whom in Agentic Selection](https://arxiv.org/abs/2610.17952) (2026) | One false factual claim and no instruction defeats twelve defenses in agent selection. Strong support for our motivation. |  |
| `arm` | Mohammad Hossein Chinaei, [Causality Laundering: Denial-Feedback Leakage in Tool-Calling LLM Agents](https://arxiv.org/abs/2604.04035) (2026) | Reference monitor over a provenance graph, including leaks through denied actions. |  |

### Origin, capability and information-flow control (closest family: say we build on it)

| Key | Paper | Why it matters to us | In paper |
|---|---|---|---|
| `camel` | Edoardo Debenedetti et al., [Defeating Prompt Injections by Design](https://arxiv.org/abs/2503.18813) (2025) | Capabilities and a custom interpreter track real data flow. Main prior work; our `capability_flow` is a simplified abstraction of it. | yes |
| `fides` | Manuel Costa et al., [Securing AI Agents with Information-Flow Control](https://arxiv.org/abs/2505.23643) (2025) | Confidentiality and integrity labels with deterministic enforcement. | yes |
| `progent` | Tianneng Shi et al., [Progent: Securing AI Agents with Privilege Control](https://arxiv.org/abs/2504.11703) (2025) | Privilege-control language for tool calls. | yes |
| `agentspec` | Haoyu Wang et al., [AgentSpec: Customizable Runtime Enforcement for Safe and Reliable LLM Agents](https://arxiv.org/abs/2503.18666) (2025) | Rules enforced on agents at run time. | yes |
| `drift` | Hao Li et al., [DRIFT: Dynamic Rule-Based Defense with Injection Isolation for Securing LLM Agents](https://arxiv.org/abs/2506.12104) (2025) | Dynamic rule validation with injection isolation. |  |
| `pcas` | Nils Palumbo et al., [Formal Policy Enforcement for Agentic Systems](https://arxiv.org/abs/2602.16708) (2026) | Datalog policies over runtime event graphs, including cross-agent provenance. |  |
| `patterns` | Luca Beurer-Kellner et al., [Design Patterns for Securing LLM Agents against Prompt Injections](https://arxiv.org/abs/2506.08837) (2025) | Design patterns for agents that resist prompt injection. |  |

### Multi-agent and memory provenance (do not claim these ideas as new)

| Key | Paper | Why it matters to us | In paper |
|---|---|---|---|
| `multicamel` | James Peters-Gill et al., [Can CaMeLs Talk? Securing Multi-Agent Systems Against Indirect Prompt Injection Attacks](https://arxiv.org/abs/2610.05640) (2026) | CaMeL guarantees do not compose across agents; adds a provenance protocol. | yes |
| `conflux` | Raya Buckley et al., [Conflux: Preventing Privilege Escalation with Principal Contexts and System-Level Evaluation](https://arxiv.org/abs/2611.08768) (2026) | Derives authority from provenance; our "no authority laundering" is close to their assumption. | yes |
| `authgraph` | Peiran Wang et al., [Aligning Provenance with Authorization: A Dual-Graph Defense for LLM Agents](https://arxiv.org/abs/2605.26497) (2026) | Compares a run provenance graph with an authorization graph. | yes |
| `safeflow` | Haowen Dai et al., [SafeFlow: Semantic Information-Flow Control for Blocking Malicious Propagation in Multi-Agent Systems](https://arxiv.org/abs/2607.25255) (2026) | Semantic taint through a delegation graph, checked before irreversible actions. | yes |
| `agate` | Xiaorui Zhang et al., [AGATE: Provenance-Based Runtime Defense Against Compositional Attacks on LLM Agents](https://arxiv.org/abs/2609.30830) (2026) | Gates actions on data provenance. Closest mechanism. Read in full. | yes |
| `memlaunder` | Jinghan Xu et al., [Memory Provenance Laundering in LLM Agents: A Non-Amplification Firewall for Persistent Memory](https://arxiv.org/abs/2607.29167) (2026) | Memory consolidation can launder provenance. | yes |
| `beyondsingle` | Rudrendu Kumar Paul et al., [Beyond Single-Model Injection: A Threat Model and Defense Architecture for Prompt Injection in Multi-Agent Systems](https://arxiv.org/abs/2609.22949) (2026) | Threat model and defense stack with message signing. |  |
| `authprompts` | Mohan Rajagopalan et al., [Protecting Context and Prompts: Deterministic Security for Non-Deterministic AI](https://arxiv.org/abs/2602.10481) (2026) | Signed prompts and context. |  |
| `mapl` | Mohan Rajagopalan et al., [Authenticated Workflows: A Systems Approach to Protecting Agentic AI](https://arxiv.org/abs/2602.10465) (2026) | Authenticated agent workflows. |  |
| `hdp` | Asiri Dalugoda, [HDP: A Lightweight Cryptographic Protocol for Human Delegation Provenance in Agentic AI Systems](https://arxiv.org/abs/2604.04522) (2026) | Protocol for carrying proof of human delegation. |  |
| `sybil` | Marc Bara, [Epistemic Sybil Resistance: Multiplying AI Agents Without Multiplying Evidence](https://arxiv.org/abs/2609.01873) (2026) | More agents do not mean more evidence. Supports our core argument. |  |

### Prompt-injection defenses (why text-based defenses miss planted facts)

| Key | Paper | Why it matters to us | In paper |
|---|---|---|---|
| `spotlighting` | Keegan Hines et al., [Defending Against Indirect Prompt Injection Attacks With Spotlighting](https://arxiv.org/abs/2403.14720) (2024) | Marks untrusted text in the prompt. |  |
| `melon` | Kaijie Zhu et al., [MELON: Provable Defense Against Indirect Prompt Injection Attacks in AI Agents](https://arxiv.org/abs/2502.05174) (2025) | Re-execution based injection defense. |  |
| `promptarmor` | Tianneng Shi et al., [PromptArmor: Simple yet Effective Prompt Injection Defenses](https://arxiv.org/abs/2507.15219) (2025) | LLM-based injection detection and removal. |  |
| `instrhier` | Eric Wallace et al., [The Instruction Hierarchy: Training LLMs to Prioritize Privileged Instructions](https://arxiv.org/abs/2404.13208) (2024) | Trains models to rank instruction sources. |  |
| `struq` | Sizhe Chen et al., [StruQ: Defending Against Prompt Injection with Structured Queries](https://arxiv.org/abs/2402.06363) (2024) | Separates prompt and data channels by training. |  |
| `secalign` | Sizhe Chen et al., [SecAlign: Defending Against Prompt Injection with Preference Optimization](https://arxiv.org/abs/2410.05451) (2024) | Preference optimisation against injection. |  |
| `gemini_lessons` | Chongyang Shi et al., [Lessons from Defending Gemini Against Indirect Prompt Injections](https://arxiv.org/abs/2505.14534) (2025) | Industry experience; defenses weaken under adaptive attack. |  |
| `critical_eval` | Yuqi Jia et al., [A Critical Evaluation of Defenses against Prompt Injection Attacks](https://arxiv.org/abs/2505.18333) (2025) | Independent evaluation of injection defenses. |  |
| `tasktracker` | Sahar Abdelnabi et al., [Get my drift? Catching LLM Task Drift with Activation Deltas](https://arxiv.org/abs/2406.00799) (2024) | Detects task drift from model activations. |  |
| `attntracker` | Kuo-Han Hung et al., [Attention Tracker: Detecting Prompt Injection Attacks in LLMs](https://arxiv.org/abs/2411.00348) (2024) | Detects injection from attention patterns. |  |
| `probemas` | Mariame Diabate et al., [Separating Injection Presence from Executor Compromise in Residual-Stream Probes of Multi-Agent LLM Pipelines](https://arxiv.org/abs/2612.04649) (2026) | Detecting that an injection is present does not predict that the agent obeys it. |  |

### Attacks and benchmarks

| Key | Paper | Why it matters to us | In paper |
|---|---|---|---|
| `agentdojo` | Edoardo Debenedetti et al., [AgentDojo: A Dynamic Environment to Evaluate Prompt Injection Attacks and Defenses for LLM Agents](https://arxiv.org/abs/2406.13352) (2024) | The outside suite we replayed. | yes |
| `injecagent` | Qiusi Zhan et al., [InjecAgent: Benchmarking Indirect Prompt Injections in Tool-Integrated Large Language Model Agents](https://arxiv.org/abs/2403.02691) (2024) | Indirect-injection benchmark for tool agents. | yes |
| `asb` | Hanrong Zhang et al., [Agent Security Bench (ASB): Formalizing and Benchmarking Attacks and Defenses in LLM-based Agents](https://arxiv.org/abs/2410.02644) (2024) | Agent security benchmark. | yes |
| `nasr` | Milad Nasr et al., [The Attacker Moves Second: Stronger Adaptive Attacks Bypass Defenses Against Llm Jailbreaks and Prompt Injections](https://arxiv.org/abs/2510.09023) (2025) | Adaptive attacks broke published defenses. A reviewer will expect an adaptive attacker. |  |
| `firewalls` | Rishika Bhagwatkar et al., [Indirect Prompt Injections: Are Firewalls All You Need, or Stronger Benchmarks?](https://arxiv.org/abs/2510.05244) (2025) | Argues current benchmarks are too weak. |  |
| `promptinfection` | Donghyun Lee et al., [Prompt Infection: LLM-to-LLM Prompt Injection within Multi-Agent Systems](https://arxiv.org/abs/2410.07283) (2024) | Injection that spreads from agent to agent. |  |
| `mas_exec` | Harold Triedman et al., [Multi-Agent Systems Execute Arbitrary Malicious Code](https://arxiv.org/abs/2503.12188) (2025) | Control-flow hijacking in multi-agent systems. |  |
| `controlvalve` | Rishi Jha et al., [Breaking and Fixing Defenses Against Control-Flow Hijacking in Multi-Agent Systems](https://arxiv.org/abs/2510.17276) (2025) | Enforces permitted control flow between agents. |  |

### Finance: the threat and the claim checkers (this is where our gap is)

| Key | Paper | Why it matters to us | In paper |
|---|---|---|---|
| `fakenews` | Mengxiao Wang et al., [Fake News, Real Crashes: Information Injection Attacks on LLM Financial Trading Agents](https://arxiv.org/abs/2610.26438) (2026) | Fabricated news moves LLM trading agents; no origin-based defense tested. Our best motivation. | yes |
| `options` | Mengxiao Wang et al., [Unbounded Losses, Unchecked Inputs: Measuring the Safeguards of LLM Options-Trading Agents](https://arxiv.org/abs/2610.24289) (2026) | Options-trading agents do not authenticate their text sources. |  |
| `verifin` | Bethel Hall et al., [VeriFin: A Neurosymbolic Framework for Verifying LLM-Generated Financial Claims](https://arxiv.org/abs/2608.10213) (2026) | Checks financial claims against XBRL relations with Z3. Honest errors, not an adversary. | yes |
| `finverify` | Mao Guan et al., [FinVerify: A Verification Framework for Financial Agents](https://arxiv.org/abs/2611.20423) (2026) | Verification framework for financial agents; honest errors. | yes |
| `finverbench` | Silu Panda, [FinVerBench: Benchmark Validity and Calibration in Large Language Model Financial Statement Verification](https://arxiv.org/abs/2605.29586) (2026) | Benchmark for financial-statement verification. |  |
| `utility` | Arulnidhi Karunanidhi, [Utility Under Attack: Agent Memory Poisoning and the Limits of Content Screening and Provenance Ranking](https://arxiv.org/abs/2608.21230) (2026) | Content screening rejected none of 360 false-assertion memories; provenance ranking did not help. | yes |

### Correlated errors (why a reviewer agent is not an independent check)

| Key | Paper | Why it matters to us | In paper |
|---|---|---|---|
| `kimcorr` | Elliot Kim et al., [Correlated Errors in Large Language Models](https://arxiv.org/abs/2506.07962) (2025) | Errors of different LLMs are correlated. |  |
| `crossmodel` | Tae-Eun Song, [When Does a Second Model Help? Cross-Model Review in LLM Verification](https://arxiv.org/abs/2610.01471) (2026) | When a second model helps in review. |  |

### Audit, attestation and policy languages

| Key | Paper | Why it matters to us | In paper |
|---|---|---|---|
| `afr` | Laurent Bindschaedler et al., [Agent Flight Recorder: Tamper-Evident Audit Trails with On-Chain Anchoring for Long-Horizon Tool-Using Agents](https://arxiv.org/abs/2609.01931) (2026) | Tamper-evident audit trails for agents already exist. |  |
| `cedar` | Joseph W. Cutler et al., [Cedar: A New Language for Expressive, Fast, Safe, and Analyzable Authorization (Extended Version)](https://arxiv.org/abs/2403.04651) (2024) | Analysable authorization language. |  |
| `cedarbuild` | Craig Disselkoen et al., [How We Built Cedar: A Verification-Guided Approach](https://arxiv.org/abs/2407.01688) (2024) | Verification-guided development of Cedar. |  |
| `zkmlops` | Filippo Scaramuzza et al., ["Show Me You Comply... Without Showing Me Anything": Zero-Knowledge Software Auditing for AI-Enabled Systems](https://arxiv.org/abs/2510.26576) (2025) | Zero-knowledge auditing of AI systems. |  |

### Injection: the foundations

| Key | Paper | Why it matters to us | In paper |
|---|---|---|---|
| `perez` | Fábio Perez et al., [Ignore Previous Prompt: Attack Techniques For Language Models](https://arxiv.org/abs/2211.09527) (2022) | Early study of prompt injection. |  |
| `greshake` | Kai Greshake et al., [Not what you've signed up for: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection](https://arxiv.org/abs/2302.12173) (2023) | Introduced indirect prompt injection. Cite in the first paragraph. |  |
| `liupi` | Yupei Liu et al., [Formalizing and Benchmarking Prompt Injection Attacks and Defenses](https://arxiv.org/abs/2310.12815) (2023) | Formalises and benchmarks injection attacks and defenses. |  |
| `datasentinel` | Yupei Liu et al., [DataSentinel: A Game-Theoretic Detection of Prompt Injection Attacks](https://arxiv.org/abs/2504.11358) (2025) | Detector trained against adaptive injection. |  |
| `taskshield` | Feiran Jia et al., [The Task Shield: Enforcing Task Alignment to Defend Against Indirect Prompt Injection in LLM Agents](https://arxiv.org/abs/2412.16682) (2024) | Checks that each action serves the user task. |  |

### Poisoned knowledge: why a model believes a planted fact

| Key | Paper | Why it matters to us | In paper |
|---|---|---|---|
| `poisonedrag` | Wei Zou et al., [PoisonedRAG: Knowledge Corruption Attacks to Retrieval-Augmented Generation of Large Language Models](https://arxiv.org/abs/2402.07867) (2024) | A few poisoned passages steer retrieval-augmented answers. |  |
| `agentpoison` | Zhaorun Chen et al., [AgentPoison: Red-teaming LLM Agents via Poisoning Memory or Knowledge Bases](https://arxiv.org/abs/2407.12784) (2024) | Poisoning agent memory and knowledge bases. |  |
| `minja` | Shen Dong et al., [Memory Injection Attacks on LLM Agents via Query-Only Interaction](https://arxiv.org/abs/2503.03704) (2025) | Injects agent memory through ordinary queries. |  |
| `robustrag` | Chong Xiang et al., [Certifiably Robust RAG against Retrieval Corruption](https://arxiv.org/abs/2405.15556) (2024) | Certified defense against corrupted retrieval by isolating and aggregating. |  |
| `chameleon` | Jian Xie et al., [Adaptive Chameleon or Stubborn Sloth: Revealing the Behavior of Large Language Models in Knowledge Conflicts](https://arxiv.org/abs/2305.13300) (2023) | How models react when context conflicts with what they know. |  |
| `clasheval` | Kevin Wu et al., [ClashEval: Quantifying the tug-of-war between an LLM's internal prior and external evidence](https://arxiv.org/abs/2404.10198) (2024) | Models often repeat wrong retrieved content. |  |
| `conflictsurvey` | Rongwu Xu et al., [Knowledge Conflicts for LLMs: A Survey](https://arxiv.org/abs/2403.08319) (2024) | Survey of knowledge conflicts. |  |

### Spread between agents

| Key | Paper | Why it matters to us | In paper |
|---|---|---|---|
| `flooding` | Tianjie Ju et al., [Flooding Spread of Manipulated Knowledge in LLM-Based Multi-Agent Communities](https://arxiv.org/abs/2407.07791) (2024) | Manipulated knowledge spreads through multi-agent communities. |  |
| `faulty` | Jen-tse Huang et al., [On the Resilience of LLM-Based Multi-Agent Collaboration with Faulty Agents](https://arxiv.org/abs/2408.00989) (2024) | How system structure affects resilience to faulty agents. |  |
| `argus` | Zherui Li et al., [Goal-Aware Identification and Rectification of Misinformation in Multi-Agent Systems](https://arxiv.org/abs/2506.00509) (2025) | Detects and corrects misinformation in agent messages. |  |
| `infaguard` | Yijin Zhou et al., [INFA-Guard: Mitigating Malicious Propagation via Infection-Aware Safeguarding in LLM-Based Multi-Agent Systems](https://arxiv.org/abs/2601.14667) (2026) | Treats infected benign agents as their own threat. |  |
| `propguard` | Bingyu Yan et al., [PropGuard: Safeguarding LLM-MAS via Propagation-Aware Exploration and Remediation](https://arxiv.org/abs/2605.16346) (2026) | Traces and repairs how harmful influence spreads. |  |
| `boundary` | Faisal Haque Bappy et al., [Adversarial Attacks in Multi-Agent LLM Pipelines: Unveiling Structural Vulnerabilities in Agentic AI Architectures](https://arxiv.org/abs/2608.00718) (2026) | Argues for validation at every boundary between agents. |  |
| `massok` | Rui Yang et al., [SoK: When Safe Agents Fail Together: The Security of Multi Agent LLM Systems](https://arxiv.org/abs/2609.00595) (2026) | Systematisation of multi-agent security. Useful for framing. |  |
| `agentsmith` | Xiangming Gu et al., [Agent Smith: A Single Image Can Jailbreak One Million Multimodal LLM Agents Exponentially Fast](https://arxiv.org/abs/2402.08567) (2024) | Infection spreading across very many agents. |  |
| `masfail` | Mert Cemri et al., [Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657) (2025) | Why multi-agent systems fail, without an attacker. |  |

### Agents that handle money (shows the setting is real) and attacks on them

| Key | Paper | Why it matters to us | In paper |
|---|---|---|---|
| `tradingagents` | Yijia Xiao et al., [TradingAgents: Multi-Agents LLM Financial Trading Framework](https://arxiv.org/abs/2412.20138) (2024) | A multi-agent trading framework. |  |
| `finrobot` | Hongyang Yang et al., [FinRobot: An Open-Source AI Agent Platform for Financial Applications using Large Language Models](https://arxiv.org/abs/2405.14767) (2024) | An agent platform for financial work. |  |
| `fincon` | Yangyang Yu et al., [FinCon: A Synthesized LLM Multi-Agent System with Conceptual Verbal Reinforcement for Enhanced Financial Decision Making](https://arxiv.org/abs/2407.06567) (2024) | A multi-agent system for financial decisions. |  |
| `poisonalpha` | CheolWon Na et al., [Poisoning Agentic Alpha: Adversarial Vulnerabilities Across Roles and Architectures in Multi-Agent Trading Systems](https://arxiv.org/abs/2608.24069) (2026) | Poisoned signals travel to the final trading decision. |  |
| `autoredtrader` | Zhiwei Liu et al., [AutoRedTrader: Autonomous Red Teaming of Trading Agents through Synthetic Misinformation Injection](https://arxiv.org/abs/2605.09185) (2026) | Automated misinformation red-teaming of trading agents. |  |
| `advnews` | Advije Rizvani et al., [Adversarial News and Lost Profits: Manipulating Headlines in LLM-Driven Algorithmic Trading](https://arxiv.org/abs/2601.13082) (2026) | Manipulated headlines cause measurable trading loss. |  |
| `fintechsurvey` | Qingwen Zeng et al., [When AI Meets Wall Street: A Survey on Trustworthy AI in Fintech](https://arxiv.org/abs/2605.30650) (2026) | Survey of trustworthy AI in fintech. |  |

### Further information-flow and isolation designs

| Key | Paper | Why it matters to us | In paper |
|---|---|---|---|
| `ifcsystem` | Fangzhou Wu et al., [System-Level Defense against Indirect Prompt Injection Attacks: An Information Flow Control Perspective](https://arxiv.org/abs/2409.19091) (2024) | System-level information-flow control against indirect injection. |  |
| `isolategpt` | Yuhao Wu et al., [IsolateGPT: An Execution Isolation Architecture for LLM-Based Agentic Systems](https://arxiv.org/abs/2403.04960) (2024) | Execution isolation for agent apps. |  |
| `pfi` | Juhee Kim et al., [Prompt Flow Integrity to Prevent Privilege Escalation in LLM Agents](https://arxiv.org/abs/2503.15547) (2025) | Prompt-flow integrity against privilege escalation. |  |
| `ace` | Evan Li et al., [ACE: A Security Architecture for LLM-Integrated App Systems](https://arxiv.org/abs/2504.20984) (2025) | Security architecture separating planning from untrusted data. |  |
| `rtbas` | Peter Yong Zhong et al., [RTBAS: Defending LLM Agents Against Prompt Injection and Privacy Leakage](https://arxiv.org/abs/2502.08966) (2025) | Information-flow tracking for tool-using agents. |  |
| `permissive` | Shoaib Ahmed Siddiqui et al., [Permissive Information-Flow Analysis for Large Language Models](https://arxiv.org/abs/2410.03055) (2024) | Less conservative label propagation for LLMs. |  |

### Statistics

| Key | Paper | Why it matters to us | In paper |
|---|---|---|---|
| `ramdas` | Aaditya Ramdas et al., [Game-theoretic statistics and safe anytime-valid inference](https://arxiv.org/abs/2210.01948) (2022) | Safe anytime-valid inference. | yes |
| `betting` | Ian Waudby-Smith et al., [Estimating means of bounded random variables by betting](https://arxiv.org/abs/2010.09686) (2020) | The betting confidence sequence our code uses. Cite it for the intervals in RESULTS.md. |  |
| `vovkwang` | Vladimir Vovk et al., [E-values: Calibration, combination, and applications](https://arxiv.org/abs/1912.06116) (2019) | E-values. |  |
| `ppi` | Anastasios N. Angelopoulos et al., [Prediction-Powered Inference](https://arxiv.org/abs/2301.09633) (2023) | Prediction-powered inference. Background only. |  |
| `celeus` | Zhijian Zhou et al., [CELEUS: Certifiable and Efficient LLM Evaluation via E-Processes](https://arxiv.org/abs/2606.20820) (2026) | E-processes for LLM evaluation. |  |
| `evaluator` | Shuvom Sadhuka et al., [E-valuator: Reliable Agent Verifiers with Sequential Hypothesis Testing](https://arxiv.org/abs/2512.03109) (2025) | Sequential testing for agent verifiers. |  |
| `errorbars` | Evan Miller, [Adding Error Bars to Evals: A Statistical Approach to Language Model Evaluations](https://arxiv.org/abs/2411.00640) (2024) | Why model evaluations need error bars. |  |
| `conformal` | Anastasios N. Angelopoulos et al., [A Gentle Introduction to Conformal Prediction and Distribution-Free Uncertainty Quantification](https://arxiv.org/abs/2107.07511) (2021) | Background only. |  |

### Methods and models we used (cite when describing the system)

| Key | Paper | Why it matters to us | In paper |
|---|---|---|---|
| `ppo` | John Schulman et al., [Proximal Policy Optimization Algorithms](https://arxiv.org/abs/1707.06347) (2017) | The PPO algorithm in NEMESIS. |  |
| `supcon` | Prannay Khosla et al., [Supervised Contrastive Learning](https://arxiv.org/abs/2004.11362) (2020) | The contrastive loss in AEGIS. |  |
| `sbert` | Nils Reimers et al., [Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks](https://arxiv.org/abs/1908.10084) (2019) | Sentence embeddings. |  |
| `minilm` | Wenhui Wang et al., [MiniLM: Deep Self-Attention Distillation for Task-Agnostic Compression of Pre-Trained Transformers](https://arxiv.org/abs/2002.10957) (2020) | The MiniLM model behind our embeddings. |  |
| `dspy` | Omar Khattab et al., [DSPy: Compiling Declarative Language Model Calls into Self-Improving Pipelines](https://arxiv.org/abs/2310.03714) (2023) | The belief probe. |  |
| `gemma3` | Gemma Team, [Gemma 3 Technical Report](https://arxiv.org/abs/2503.19786) (2025) | The local model. |  |
| `gptoss` | OpenAI, [gpt-oss-120b & gpt-oss-20b Model Card](https://arxiv.org/abs/2508.10925) (2025) | Two of the Groq models. |  |

### Standards, tools, regulation and non-arXiv papers

| Key | Why it matters to us | In paper |
|---|---|---|
| `zkagent` | Proofs of agent execution. |  |
| `threeagents` | Several LLM verifiers fail in the same way. |  |
| `rfc8032` | Ed25519 signatures. | yes |
| `rfc9162` | Merkle log design we follow. | yes |
| `rfc6962` | Earlier version of the same. |  |
| `scitt` | Transparent supply-chain records. |  |
| `z3` | The solver. | yes |
| `promptguard` | The detector baseline. | yes |
| `mcp` | Agent-tool protocol; cannot enforce its own security principles. |  |
| `a2a` | Agent-to-agent protocol. |  |
| `xbrlcalc` | How filing identities are defined. |  |
| `secfs` | SEC financial data. |  |
| `sr262` | Model-risk guidance that leaves generative and agentic AI out of scope. |  |
| `finra` | Names agents acting beyond authority as a risk. |  |
| `finos` | Agentic AI risk catalogue. |  |
| `nist` | AI risk framework. |  |
| `dora` | EU operational resilience rule. |  |

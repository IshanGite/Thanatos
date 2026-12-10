# THANATOS references (2026-12-06)

Status rule. **VERIFIED** = I opened the URL on 2026-12-06 and the title, authors and date/venue shown below match what the page said. **UNVERIFIED** = page blocked, empty, or only seen in a search snippet; the entry says what is missing. For most arXiv entries I read the abstract page only, not the full text, so claims about content are abstract-level. "arXiv comments" means the arXiv comments field; where it names no venue I say so and do not assume one. Keys are used in `docs/IDEATION.md`.

## A. Prompt-injection defenses, benchmarks, adaptive attacks

| # | Key | Authors | Title | Venue / year | URL | Status |
|---|---|---|---|---|---|---|
| 1 | CaMeL | E. Debenedetti, I. Shumailov, T. Fan, J. Hayes, N. Carlini, D. Fabian, C. Kern, C. Shi, A. Terzis, F. Tramèr | Defeating Prompt Injections by Design | arXiv 2503.18813, v1 24 Mar 2025, v2 24 Jun 2025; no venue listed | https://arxiv.org/abs/2503.18813 | VERIFIED |
| 2 | FIDES | M. Costa, B. Köpf, A. Kolluri, A. Paverd, M. Russinovich, A. Salem, S. Tople, L. Wutschitz, S. Zanella-Béguelin | Securing AI Agents with Information-Flow Control | arXiv 2505.23643, v1 29 May 2025, v2 3 Sep 2025; no venue listed | https://arxiv.org/abs/2505.23643 | VERIFIED |
| 3 | AgentDojo | E. Debenedetti, J. Zhang, M. Balunović, L. Beurer-Kellner, M. Fischer, F. Tramèr | AgentDojo: A Dynamic Environment to Evaluate Prompt Injection Attacks and Defenses for LLM Agents | arXiv 2406.13352, v1 19 Jun 2024, v3 24 Nov 2024. arXiv page names no venue (NeurIPS 2024 D&B is claimed in `docs/RESEARCH_BRIEF.md`; not confirmed by me) | https://arxiv.org/abs/2406.13352 | VERIFIED (arXiv metadata); venue UNVERIFIED |
| 4 | InjecAgent | Q. Zhan, Z. Liang, Z. Ying, D. Kang | InjecAgent: Benchmarking Indirect Prompt Injections in Tool-Integrated Large Language Model Agents | arXiv 2403.02691; ACL 2024 Findings (arXiv comments) | https://arxiv.org/abs/2403.02691 | VERIFIED |
| 5 | ASB | H. Zhang, J. Huang, K. Mei, Y. Yao, Z. Wang, C. Zhan, H. Wang, Y. Zhang | Agent Security Bench (ASB): Formalizing and Benchmarking Attacks and Defenses in LLM-based Agents | arXiv 2410.02644; ICLR 2025 (arXiv comments) | https://arxiv.org/abs/2410.02644 | VERIFIED |
| 6 | Progent | T. Shi, J. He, Z. Wang, H. Li, L. Wu, W. Guo, D. Song | Progent: Securing AI Agents with Privilege Control | arXiv 2504.11703, v1 16 Apr 2025, v3 14 May 2026; no venue listed. Uses an SMT solver to classify policy updates as narrowing or expanding | https://arxiv.org/abs/2504.11703 | VERIFIED |
| 7 | MELON | K. Zhu, X. Yang, J. Wang, W. Guo, W. Y. Wang | MELON: Provable Defense Against Indirect Prompt Injection Attacks in AI Agents | arXiv 2502.05174; ICML 2025 (arXiv comments) | https://arxiv.org/abs/2502.05174 | VERIFIED |
| 8 | Spotlight | K. Hines, G. Lopez, M. Hall, F. Zarfati, Y. Zunger, E. Kiciman | Defending Against Indirect Prompt Injection Attacks With Spotlighting | arXiv 2403.14720, 20 Mar 2024; no venue listed | https://arxiv.org/abs/2403.14720 | VERIFIED |
| 9 | Patterns | L. Beurer-Kellner, B. Buesser, A.-M. Creţu, E. Debenedetti, D. Dobos, D. Fabian, M. Fischer, D. Froelicher, K. Grosse, D. Naeff, E. Ozoani, A. Paverd, F. Tramèr, V. Volhejn | Design Patterns for Securing LLM Agents against Prompt Injections | arXiv 2506.08837, v1 10 Jun 2025; no venue listed | https://arxiv.org/abs/2506.08837 | VERIFIED |
| 10 | Nasr | M. Nasr, N. Carlini, C. Sitawarin, S. V. Schulhoff, J. Hayes, M. Ilie, J. Pluto, S. Song, H. Chaudhari, I. Shumailov, A. G. Thakurta, K. Y. Xiao, A. Terzis, F. Tramèr | The Attacker Moves Second: Stronger Adaptive Attacks Bypass Defenses Against LLM Jailbreaks and Prompt Injections | arXiv 2510.09023 (10 Oct 2025); USENIX Security '26, pp. 1467-1486 (per USENIX page) | https://arxiv.org/abs/2510.09023 ; https://www.usenix.org/conference/usenixsecurity26/presentation/nasr | VERIFIED |
| 11 | PromptArmor | T. Shi, K. Zhu, Z. Wang, Y. Jia, W. Cai, W. Liang, H. Wang, H. Alzahrani, J. Lu, K. Kawaguchi, B. Alomair, X. Zhao, W. Y. Wang, N. Gong, W. Guo, D. Song | PromptArmor: Simple yet Effective Prompt Injection Defenses | arXiv 2507.15219, 21 Jul 2025; no venue listed | https://arxiv.org/abs/2507.15219 | VERIFIED |
| 12 | AgentSpec | H. Wang, C. M. Poskitt, J. Sun | AgentSpec: Customizable Runtime Enforcement for Safe and Reliable LLM Agents | arXiv 2503.18666; ICSE 2026, pp. 2938-2950 (arXiv page) | https://arxiv.org/abs/2503.18666 | VERIFIED |
| 13 | PromptGuard2 | Meta | Llama Prompt Guard 2 86M (model card) | Hugging Face `meta-llama/Llama-Prompt-Guard-2-86M`; card says it detects prompt injection and jailbreaks; Llama 4 Community License; no release date on card | https://huggingface.co/meta-llama/Llama-Prompt-Guard-2-86M | VERIFIED |

## B. Multi-agent provenance, information flow, policy enforcement (closest prior work)

| # | Key | Authors | Title | Venue / year | URL | Status |
|---|---|---|---|---|---|---|
| 14 | multiCaMeL | J. Peters-Gill, A. Semler, H. Bartsch, I. Shumailov, C. Schroeder de Witt | Can CaMeLs Talk? Securing Multi-Agent Systems Against Indirect Prompt Injection Attacks | arXiv 2610.05640, 5 Oct 2026, "Preprint" | https://arxiv.org/abs/2610.05640 | VERIFIED |
| 15 | Conflux | R. Buckley, C. Schroeder de Witt | Conflux: Preventing Privilege Escalation with Principal Contexts and System-Level Evaluation | arXiv 2611.08768, v1 5 Nov 2026, v2 12 Nov 2026; no venue listed | https://arxiv.org/abs/2611.08768 | VERIFIED |
| 16 | PCAS | N. Palumbo, S. Choudhary, J. Choi, G. Amir, P. Chalasani, I. Dillig, S. Jha | Formal Policy Enforcement for Agentic Systems (v1 title: "Policy Compiler for Secure Agentic Systems") | arXiv 2602.16708, v1 18 Feb 2026, v4 12 Oct 2026; no venue listed. Datalog policies over event/dependency graphs | https://arxiv.org/abs/2602.16708 | VERIFIED (v1 title seen via search result snippet, v4 title via arXiv page) |
| 17 | AuthGraph | P. Wang, Y. Li, Y. Tian | Aligning Provenance with Authorization: A Dual-Graph Defense for LLM Agents | arXiv 2605.26497, 26 May 2026; no venue listed | https://arxiv.org/abs/2605.26497 | VERIFIED |
| 18 | SafeFlow | H. Dai, Z. Ying, W. Li, X. Wu, Y. Xiao, T. Zhang, J. Lin, L. Wei, G. Dong, X. Ling, X. Lin, Q. Zou, X. Zhang | SafeFlow: Semantic Information-Flow Control for Blocking Malicious Propagation in Multi-Agent Systems | arXiv 2607.25255, v1 28 Jul 2026; no venue listed | https://arxiv.org/abs/2607.25255 | VERIFIED |
| 19 | BeyondSingle | R. K. Paul, S. Nandy | Beyond Single-Model Injection: A Threat Model and Defense Architecture for Prompt Injection in Multi-Agent Systems | arXiv 2609.22949, 19 Sep 2026; AIWILD Workshop, ICML 2026 (arXiv comments) | https://arxiv.org/abs/2609.22949 | VERIFIED |
| 20 | MemLaunder | J. Xu, Y. Xiao, W. Shao, H. Liu, X. Li | Memory Provenance Laundering in LLM Agents: A Non-Amplification Firewall for Persistent Memory | arXiv 2607.29167, 31 Jul 2026; "EMNLP2026 submitted" | https://arxiv.org/abs/2607.29167 | VERIFIED |
| 21 | AuthPrompts | M. Rajagopalan, V. Rao | Protecting Context and Prompts: Deterministic Security for Non-Deterministic AI | arXiv 2602.10481, 11 Feb 2026; no venue listed. Abstract-level only; its "100% detection" claim not checked | https://arxiv.org/abs/2602.10481 | VERIFIED |
| 22 | MAPL | M. Rajagopalan, V. Rao | Authenticated Workflows: A Systems Approach to Protecting Agentic AI | arXiv 2602.10465, 11 Feb 2026; no venue listed | https://arxiv.org/abs/2602.10465 | VERIFIED |
| 23 | HDP | A. Dalugoda | HDP: A Lightweight Cryptographic Protocol for Human Delegation Provenance in Agentic AI Systems | arXiv 2604.04522, 6 Apr 2026; also IETF Internet-Draft draft-helixar-hdp-agentic-delegation-00 (arXiv comments); no evaluation described | https://arxiv.org/abs/2604.04522 | VERIFIED |
| 24 | FakeNews | M. Wang, N. Saxena | Fake News, Real Crashes: Information Injection Attacks on LLM Financial Trading Agents | arXiv 2610.26438, 19 Oct 2026; no venue listed | https://arxiv.org/abs/2610.26438 | VERIFIED |
| 25 | OptionsAgents | M. Wang, N. Saxena | Unbounded Losses, Unchecked Inputs: Measuring the Safeguards of LLM Options-Trading Agents | arXiv 2610.24289, 16 Oct 2026; no venue listed | https://arxiv.org/abs/2610.24289 | VERIFIED |
| 79 | AGATE | X. Zhang, Z. Cheng, K. Liu, Z. Sun, S. Fan, T. Yuan, B. Yuan, W. Qiang, D. Zou | AGATE: Provenance-Based Runtime Defense Against Compositional Attacks on LLM Agents | arXiv 2609.30830, 25 Sep 2026; no venue listed. Checked 2026-12-10, abstract page only: authorization/data-provenance gate at harness boundaries; the abstract does not mention false numeric values | https://arxiv.org/abs/2609.30830 | VERIFIED (abstract) |
| 80 | UtilityUnderAttack | A. Karunanidhi | Utility Under Attack: Agent Memory Poisoning and the Limits of Content Screening and Provenance Ranking | arXiv 2608.21230, 21 Aug 2026; no venue listed. Checked 2026-12-10, abstract page only: write-time screening rejected 0 of 360 false-assertion memories; a provenance retrieval weight was not significantly better than none | https://arxiv.org/abs/2608.21230 | VERIFIED (abstract) |

## C. Representation-based detection

| # | Key | Authors | Title | Venue / year | URL | Status |
|---|---|---|---|---|---|---|
| 26 | TaskTracker | S. Abdelnabi, A. Fay, G. Cherubin, A. Salem, M. Fritz, A. Paverd | Get my drift? Catching LLM Task Drift with Activation Deltas | arXiv 2406.00799; SaTML 2025 (arXiv comments) | https://arxiv.org/abs/2406.00799 | VERIFIED |
| 27 | AttnTracker | K.-H. Hung, C.-Y. Ko, A. Rawat, I-H. Chung, W. H. Hsu, P.-Y. Chen | Attention Tracker: Detecting Prompt Injection Attacks in LLMs | arXiv 2411.00348, v1 1 Nov 2024; no venue listed | https://arxiv.org/abs/2411.00348 | VERIFIED |
| 28 | ProbeMAS | M. Diabate, O. A. Houmed, E. Oladipo, I. Jayeola, E. Ajayi, C. Ubajaka, A. Late, L. Wagner | Separating Injection Presence from Executor Compromise in Residual-Stream Probes of Multi-Agent LLM Pipelines | arXiv 2612.04649, 2 Dec 2026; New in ML Workshop, NeurIPS 2026 (arXiv comments) | https://arxiv.org/abs/2612.04649 | VERIFIED |

## D. Provenance, attestation, transparency logs, zero-knowledge

| # | Key | Authors | Title | Venue / year | URL | Status |
|---|---|---|---|---|---|---|
| 29 | RFC9162 | B. Laurie, E. Messeri, R. Stradling | Certificate Transparency Version 2.0 (RFC 9162) | IETF, Dec 2021, Experimental; defines Merkle inclusion and consistency proofs | https://www.rfc-editor.org/rfc/rfc9162 | VERIFIED (first 100k of 140k characters read) |
| 30 | RFC6962 | B. Laurie, A. Langley, E. Kasper | Certificate Transparency (RFC 6962) | IETF, Jun 2013, Experimental; obsoleted by RFC 9162 | https://www.rfc-editor.org/rfc/rfc6962 | VERIFIED |
| 31 | SCITT | H. Birkholz, A. Delignat-Lavaud, C. Fournet, Y. Deshpande, S. Lasker | An Architecture for Trustworthy and Transparent Digital Supply Chains (RFC 9943, from draft-ietf-scitt-architecture) | IETF, Jun 2026, Proposed Standard (datatracker last update 2026-06-30) | https://datatracker.ietf.org/doc/draft-ietf-scitt-architecture/ | VERIFIED (RFC number read from the datatracker page; RFC text itself not opened) |
| 32 | AFR | L. Bindschaedler, Q. Botha, C. Siebenbrunner | Agent Flight Recorder: Tamper-Evident Audit Trails with On-Chain Anchoring for Long-Horizon Tool-Using Agents | arXiv 2609.01931, 1 Sep 2026; IEEE BCCA 2026 (arXiv comments); synthetic-workload results | https://arxiv.org/abs/2609.01931 | VERIFIED |
| 33 | Macaroons | A. Birgisson, J. G. Politz, Ú. Erlingsson, A. Taly, M. Vrable, M. Lentczner | Macaroons: Cookies with Contextual Caveats for Decentralized Authorization in the Cloud | NDSS 2014 (briefing paper) | https://www.ndss-symposium.org/ndss2014/programme/macaroons-cookies-contextual-caveats-decentralized-authorization-cloud/ | VERIFIED |
| 34 | Biscuit | Eclipse Biscuit project | Eclipse Biscuit (authorization token: offline attenuation, Datalog policies, public-key signatures) | Project site and spec repo; no paper named on the page | https://www.biscuitsec.org/ | VERIFIED (project page) |
| 35 | inToto | in-toto project (CNCF graduated, per its site) | in-toto: software supply-chain integrity framework | Project site; no paper cited on the page | https://in-toto.io/ | VERIFIED (project page) |
| 36 | SLSA | OpenSSF SLSA project | SLSA specification v1.0 (page marked "Retired"; v1.2 is current) | Spec site | https://slsa.dev/spec/v1.0/ | VERIFIED |
| 37 | C2PA | C2PA | C2PA Specifications (page lists 2.2; 2.5 newest) | Spec site, copyright 2026; page gave no publication date or content detail | https://spec.c2pa.org/specifications/specifications/2.2/index.html | UNVERIFIED (page opened but gave no manifest/claim/signing detail; do not cite specifics) |
| 38 | Sigstore | Z. Newman, J. S. Meyers, S. Torres-Arias | Sigstore: Software Signing for Everybody | ACM CCS 2022 (authors from the Sigstore blog byline; paper text not opened) | https://blog.sigstore.dev/sigstore-software-signing-for-everybody-has-been-published-in-the-proceedings-of-the-acm-bb7e7d679a73/ | UNVERIFIED (blog byline only; sigstore.dev home page did not load) |
| 39 | zkAgent | L. Wang, H. Lou, C. Li, Y. Yu, Y. Hu | zkAgent: Verifiable LLM Agent Execution via One-Shot Transcript Proofs | IACR ePrint 2026/199 (received 7 Feb 2026, revised 13 Sep 2026); proves inference, not policy compliance | https://eprint.iacr.org/2026/199 | VERIFIED |
| 40 | ZKMLOps | F. Scaramuzza, R. C. Ferreira, G. Quattrocchi, D. A. Tamburri, W.-J. van den Heuvel | "Show Me You Comply... Without Showing Me Anything": Zero-Knowledge Software Auditing for AI-Enabled Systems | arXiv 2510.26576, v1 30 Oct 2025, v2 8 May 2026; submitted to IEEE TSE | https://arxiv.org/abs/2510.26576 | VERIFIED |

## E. Authorization and policy languages, SMT

| # | Key | Authors | Title | Venue / year | URL | Status |
|---|---|---|---|---|---|---|
| 41 | Cedar | J. W. Cutler, C. Disselkoen, A. Eline, S. He, K. Headley, M. Hicks, K. Hietala, E. Ioannidis, J. Kastner, A. Mamat, D. McAdams, M. McCutchen, N. Rungta, E. Torlak, A. Wells | Cedar: A New Language for Expressive, Fast, Safe, and Analyzable Authorization (Extended Version) | arXiv 2403.04651, 7 Mar 2024; no venue listed | https://arxiv.org/abs/2403.04651 | VERIFIED |
| 42 | CedarBuild | C. Disselkoen, A. Eline, S. He, K. Headley, M. Hicks, K. Hietala, J. Kastner, A. Mamat, M. McCutchen, N. Rungta, B. Shah, E. Torlak, A. Wells | How We Built Cedar: A Verification-Guided Approach | arXiv 2407.01688, 1 Jul 2024; no venue listed | https://arxiv.org/abs/2407.01688 | VERIFIED |
| 43 | Z3 | Microsoft Research | Z3 theorem prover (MIT licence) | GitHub repository | https://github.com/Z3Prover/z3 | VERIFIED (repository page; the 2008 TACAS paper not opened, so not cited) |
| 44 | MCP | Model Context Protocol project | MCP specification (latest page is schema dated 2026-07-28); says MCP cannot enforce its security principles at protocol level and treats tool annotations as untrusted unless from a trusted server | Spec site | https://modelcontextprotocol.io/specification/latest | VERIFIED |
| 45 | A2A | A2A project | Agent2Agent (A2A) Protocol specification, latest release 1.0.0; covers auth schemes and signed Agent Cards; the excerpt I read did not describe message-content provenance | Spec site (first 100k of 257k characters read) | https://a2a-protocol.org/latest/specification/ | VERIFIED |

## F. Financial-statement verification (XBRL)

| # | Key | Authors | Title | Venue / year | URL | Status |
|---|---|---|---|---|---|---|
| 46 | XBRLCalc | XBRL International; editor P. Warren (contributors M. Goodhand, O. Jones, B. Kail) | Calculations 1.1 (Recommendation, 22 Feb 2023; errata to 14 Feb 2024) | XBRL International spec | https://www.xbrl.org/Specification/calculation-1.1/REC-2023-02-22/calculation-1.1-REC-2023-02-22.html | VERIFIED |
| 47 | SECFS | U.S. SEC | Financial Statement Data Sets (quarterly, 2009 Q1 to Sep 2026 on the page; free download; NUM file; no calculation relationships described on the page) | SEC web page | https://www.sec.gov/data-research/sec-markets-data/financial-statement-data-sets | VERIFIED |
| 48 | VeriFin | B. Hall, S. Shome, W. Eiers | VeriFin: A Neurosymbolic Framework for Verifying LLM-Generated Financial Claims | arXiv 2608.10213, v1 10 Aug 2026, v3 23 Oct 2026; 9 pages; no venue listed; abstract-level: XBRL calculation relationships plus Z3; no adversarial inputs mentioned | https://arxiv.org/abs/2608.10213 | VERIFIED |
| 49 | FinVerify | M. Guan, Q. Chen, G. Meng, X.-Y. Liu | FinVerify: A Verification Framework for Financial Agents | arXiv 2611.20423, 16 Nov 2026; NeurIPS 2026 Workshop "Who Verifies the Agents? Toward Reliable Agent Development" (arXiv comments); honest-error focus | https://arxiv.org/abs/2611.20423 | VERIFIED |
| 50 | FinVerBench | S. Panda | FinVerBench: Benchmark Validity and Calibration in Large Language Model Financial Statement Verification | arXiv 2605.29586, 28 May 2026; 37 pages; no venue listed; 43 S&P 500 10-K XBRL filings | https://arxiv.org/abs/2605.29586 | VERIFIED |

## G. Evaluation statistics

| # | Key | Authors | Title | Venue / year | URL | Status |
|---|---|---|---|---|---|---|
| 51 | Ramdas | A. Ramdas, P. Grünwald, V. Vovk, G. Shafer | Game-theoretic statistics and safe anytime-valid inference | arXiv 2210.01948, v1 4 Oct 2022, v2 17 Jun 2023; "under review" per arXiv comments | https://arxiv.org/abs/2210.01948 | VERIFIED |
| 52 | VovkWang | V. Vovk, R. Wang | E-values: Calibration, combination, and applications | Annals of Statistics 49(3), 1736-1754, 2021 (arXiv 1912.06116) | https://arxiv.org/abs/1912.06116 | VERIFIED |
| 53 | PPI | A. N. Angelopoulos, S. Bates, C. Fannjiang, M. I. Jordan, T. Zrnic | Prediction-Powered Inference | arXiv 2301.09633, v1 23 Jan 2023, v4 9 Nov 2023 (Science 2023 per search results, not confirmed on the page) | https://arxiv.org/abs/2301.09633 | VERIFIED (arXiv); journal venue UNVERIFIED |
| 54 | CELEUS | Z. Zhou, Z. Ye, Z. Chen, B. Li, F. Liu | CELEUS: Certifiable and Efficient LLM Evaluation via E-Processes | arXiv 2606.20820, v1 18 Jun 2026, v3 7 Nov 2026; no venue listed | https://arxiv.org/abs/2606.20820 | VERIFIED |
| 55 | Evaluator | S. Sadhuka, D. Prinster, C. Fannjiang, G. Scalia, B. Berger, A. Regev, H. Wang | E-valuator: Reliable Agent Verifiers with Sequential Hypothesis Testing | arXiv 2512.03109, v1 2 Dec 2025, v2 28 May 2026; no venue listed | https://arxiv.org/abs/2512.03109 | VERIFIED |
| 56 | Miller | E. Miller | Adding Error Bars to Evals: A Statistical Approach to Language Model Evaluations | arXiv 2411.00640, 1 Nov 2024; no venue listed | https://arxiv.org/abs/2411.00640 | VERIFIED |
| 57 | Conformal | A. N. Angelopoulos, S. Bates | A Gentle Introduction to Conformal Prediction and Distribution-Free Uncertainty Quantification | arXiv 2107.07511, v1 15 Jul 2021 | https://arxiv.org/abs/2107.07511 | VERIFIED |

## H. Maker-checker correlation and shared evidence

| # | Key | Authors | Title | Venue / year | URL | Status |
|---|---|---|---|---|---|---|
| 58 | KimCorr | E. Kim, A. Garg, K. Peng, N. Garg | Correlated Errors in Large Language Models | arXiv 2506.07962, 9 Jun 2025; ICML 2025 (arXiv comments) | https://arxiv.org/abs/2506.07962 | VERIFIED |
| 59 | Sybil | M. Bara | Epistemic Sybil Resistance: Multiplying AI Agents Without Multiplying Evidence | arXiv 2609.01873, 1 Sep 2026; no venue listed; synthetic documents | https://arxiv.org/abs/2609.01873 | VERIFIED |
| 60 | CrossModel | T.-E. Song | When Does a Second Model Help? Cross-Model Review in LLM Verification | arXiv 2610.01471, v1 1 Oct 2026, v2 6 Oct 2026; no venue listed | https://arxiv.org/abs/2610.01471 | VERIFIED |
| 61 | ThreeAgents | A. Agrawal | Three Agents Are Not Three Verifiers: Measuring Common-Mode Failure in LLM Verification | NeurIPS 2026 workshop "AI for Verifiable Coding" poster (code and proofs, not finance) | https://neurips.cc/virtual/2026/171491 | VERIFIED |

## I. Regulation and governance (illustrative mappings only, not compliance advice)

| # | Key | Issuer | Title | Date / note | URL | Status |
|---|---|---|---|---|---|---|
| 62 | SR26-2 | Federal Reserve Board, OCC, FDIC | SR 26-2, Revised Guidance on Model Risk Management | 17 Apr 2026; supersedes SR 11-7 and SR 21-8. Footnote 3, quoted: "Generative AI and agentic AI models are novel and rapidly evolving. As such, they are not within the scope of this guidance." Read from the PDF text | https://www.federalreserve.gov/supervisionreg/srletters/SR2602.pdf | VERIFIED |
| 63 | FINOS | FINOS | FINOS AI Governance Framework v2.0: Addressing Agentic AI Risks | 12 Nov 2025; adds an agentic risk catalogue (six new risk/mitigation pairs; page names four, including prompt injection and memory poisoning) | https://www.finos.org/blog/finos-ai-governance-framework-v2.0-addressing-agentic-ai-risks-in-a-rapidly-evolving-landscape | VERIFIED |
| 64 | FINRA2026 | FINRA | 2026 Regulatory Oversight Report (news release) | 9 Dec 2025; first discussion of AI agents; risks listed include autonomy without human validation, acting beyond scope or authority, outcomes hard to trace or explain | https://www.finra.org/media-center/newsreleases/2025/finra-publishes-2026-regulatory-oversight-report-empower-member-firm | VERIFIED |
| 65 | NISTRMF | NIST | AI Risk Management Framework 1.0 (NIST AI 100-1, 26 Jan 2023) and Generative AI Profile (NIST AI 600-1, 26 Jul 2024); page mentions no agentic profile | NIST page | https://www.nist.gov/itl/ai-risk-management-framework | VERIFIED |
| 66 | DORA | EU; ESMA summary page | Regulation (EU) 2022/2554 on digital operational resilience (DORA); applies from 17 Jan 2025; covers ICT risk, incidents, testing, third parties | ESMA page (EUR-Lex text did not load) | https://www.esma.europa.eu/digital-operational-resilience-act-dora | VERIFIED (via ESMA summary, not the regulation text) |
| 67 | AIAct12 | EU AI Act, Article 12 (unofficial mirror, artificialintelligenceact.eu) | Article 12: Record-Keeping | Page says high-risk systems must support automatic event logging; page states application from 2 Dec 2027 (Annex III) and 2 Aug 2028 (Annex I). Search results disagreed on whether the Digital Omnibus delay is final; recheck before citing dates | https://artificialintelligenceact.eu/article/12/ | VERIFIED (mirror, not the Official Journal; dates UNVERIFIED) |
| 68 | ISO42001 | ISO/IEC | ISO/IEC 42001 AI management systems | ISO pages returned HTTP 403 | https://www.iso.org/standard/42001 | UNVERIFIED (not opened; mention only by name) |
| 69 | AIActOJ | EU | Regulation (EU) 2024/1689 (AI Act), Official Journal text | EUR-Lex fetch returned empty | https://eur-lex.europa.eu/eli/reg/2024/1689/oj | UNVERIFIED (not opened) |

## J. Venue pages (deadline evidence; same status rule)

| # | Key | Page | Seen | Status |
|---|---|---|---|---|
| 70 | V-AIF | https://cybersciencelab.com/events/workshop-ai-forensics/aif-2027/ , listed as workshop 4 at https://sp2027.ieee-security.org/workshops.html | 2026-12-06 | VERIFIED |
| 71 | V-SAIS | https://www.usenix.org/node/326600 | 2026-12-06 | VERIFIED |
| 72 | V-STALA | https://www.ndss-symposium.org/?p=25367 | 2026-12-06 | VERIFIED |
| 73 | V-USESEC27 | https://www.usenix.org/conference/usenixsecurity27/call-for-papers | 2026-12-06 | VERIFIED |
| 74 | V-SATML | https://satml.org/call-for-papers/ | 2026-12-06 | VERIFIED |
| 75 | V-SP27 | https://sp2027.ieee-security.org/cfpapers.html and https://sp2027.ieee-security.org/cfworkshops.html | 2026-12-06 | VERIFIED |
| 76 | V-EUROSP27 | https://www.ieee-security.org/Calendar/cfps/cfp-EuroSnP2027.html | 2026-12-06 | VERIFIED |
| 77 | V-CAIN27 | https://conf.researchr.org/track/cain-2027/cain-2027-call-for-papers | 2026-12-06 | VERIFIED |
| 78 | V-TDSC | https://www.computer.org/digital-library/journals/tq/cfp-trust-privacy-security-agentic-systems | HTTP 403; deadline only from a search snippet | UNVERIFIED |

- Josefsson, S., Liusvaara, I. (2017). *Edwards-Curve Digital Signature Algorithm (EdDSA).* RFC 8032. https://www.rfc-editor.org/rfc/rfc8032 (used by `packages/core/lab/attest.py`; tests check the RFC's own vectors).
- Debenedetti, E., Shumailov, I., Fan, T., Hayes, J., Carlini, N., Fabian, D., Kern, C., Shi, C., Terzis, A., Tramèr, F. (2025). *Defeating Prompt Injections by Design* (CaMeL). arXiv:2503.18813. https://arxiv.org/abs/2503.18813 (verified on arxiv.org 2026-12-06; basis of the `capability_flow` baseline: value capabilities, policies at tool calls; our baseline is an abstraction of the policy idea, not the dual-LLM system).

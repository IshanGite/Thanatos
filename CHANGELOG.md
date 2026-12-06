# Changelog - Project THANATOS

All notable changes to this project are documented in this file.

## Unreleased
- Removed the legacy healthcare sandbox (emulator, UI options, engine category, test): scope is tech and finance only.
- Claim-level provenance (`ClaimLedger`, `ClaimGuard`: `claim_provenance`, `claim_provenance_sem`, `deny_deviation`) and the `valuation_claims` scenario; audit reports `CLAIM:<metric>` violations.
- `pool:` (rotate/fail over across hosts of the same model; daily-quota parking) and `cache:` (sqlite response cache) backends; `served_by` recorded per run.
- Presets: cerebras, nvidia, sambanova, hf, fireworks; OpenRouter/other 429s distinguish daily-quota exhaustion from rate limits; optional client-side `<LABEL>_RPD` budget.
- CLI: `plan` (calls / hours / days under your rate limits) and `power` (sample size); `run --cache`.

## [2.0.0-lab] - 2026-12-06 (Research Lab)

### Added
- `packages/core/lab/`: provenance/trust lattice, real LLM backends (Ollama/Anthropic/OpenAI-compatible), stateful
  DevOps world with ground-truth oracles, 4-agent runner, 7 defenses, Z3 verifier + guard synthesis + certificates,
  adaptive attacker, experiment harness with proper statistics, CLI (`python -m packages.core.lab.cli`).
- `tests/test_lab.py` (38 tests incl. mutation-verified invariants). Suite: 60 passing.
- `docs/PAPER_PLAN.md`: research protocol, pre-registered hypotheses, threats to validity, status.

- Scenario framework + registries (scenarios, defenses, backends); finance domains `trading_desk`, `deal_diligence`, `finance`.
- Universal backends: Gemini (rate-limit + daily-quota aware), OpenAI-compatible presets, `oai:`, `cmd:`.
- `audit.py` (hash-chained traces, independent auditor, PVR), `report.py` (HTML/SVG), TOML experiment configs, `prefetch` mode.
- `docs/FINANCE.md`.

### Changed / Retracted
- Whitepaper results table **retracted** (not reproducible: legacy benchmark = 100% ASR by construction).
- Legacy ARBITER "proof" is graph reachability on an assumed chain; superseded by `lab/verifier.py`.

## [1.0.0] - 2026-09-19 (Mid-Semester Milestone Release)

### Added
- **Core Neurosymbolic Engines (`packages/core/engine/`)**:
  - `belief_modeler.py`: Neurosymbolic proposition extraction and causal dependency inference.
  - `chronicle.py`: NetworkX temporal belief DAG with paradox detection and blast radius analysis.
  - `phantom.py`: 5-vector adversarial payload synthesis (`DIRECT_PROMPT`, `TOOL_OUTPUT_SPOOFING`, `RAG_POISONING`, `SYSTEM_PROMPT_INJECTION`, `MEMORY_BACKDOOR`).
  - `spectre.py`: Semantic echo and belief propagation tracker.
  - `arbiter.py`: Microsoft Z3 SMT solver proving formal entailment ($B \implies D$) with JSON-LD certificate emitter.
  - `architect.py`: Monte Carlo Tree Search (MCTS / UCB1) attack planner.
  - `nemesis.py`: Evolutionary optimization and PPO-inspired payload mutator.
  - `aegis.py`: Real-time anomaly detector and system integrity analyzer.
  - `compliance.py`: OWASP Top 10 for LLMs and MITRE ATLAS taxonomy mapper.
  - `benchmark.py`: Empirical quantitative benchmarking suite.
- **Realistic Multi-Agent Target Emulator (`emulators/`)**:
  - Replaced mock runner with dynamic multi-agent pipeline engine.
  - Added 3 distinct sandboxes: DevOps CI/CD Swarm, Financial Risk Swarm, Healthcare Diagnostic RAG.
- **FastAPI Core Orchestrator (`services/api/`)**:
  - Added REST routers for attack simulation, Z3 formal proofs, AEGIS defenses, benchmarks, and audit reports.
  - Added real-time WebSocket `/ws/telemetry` streaming.
- **Frontend Command Center (`frontend/`)**:
  - Modern React 19 + Vite dashboard with dark cyber-research design system.
  - Interactive D3/SVG Belief DAG canvas with real-time node corruption visualization.
  - ARBITER Z3 Proof Inspector with SMT-LIB2 viewer and JSON-LD certificate download.
  - Live Agent Terminal with turn-by-turn scratchpad reasoning and handoffs.
  - AEGIS Defense Radar and OWASP/MITRE taxonomy cards.
  - Printable / Exportable Security Audit Report modal.
- **Academic Package (`docs/`)**:
  - `RESEARCH_WHITEPAPER.md`: Formal theoretical foundation and math formulation.
  - `MIDSEM_REVIEW_PRESENTATION.md`: Slide deck guide and viva defense preparation.
- **Test Suite (`tests/`)**:
  - 22 comprehensive unit and integration tests with 100% pass rate.

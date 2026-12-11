# THANATOS

**Origin-tracked guardrails for AI agent pipelines in finance and tech.**

**[Try it in your browser](https://ishangite.github.io/Thanatos/)**: plant a false number, see the guard block it, tamper with the sealed receipt. Nothing you type leaves your browser.

[![Python 3.11+](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/downloads/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Z3](https://img.shields.io/badge/SMT-Z3-purple.svg)](https://github.com/Z3Prover/z3)

## The problem in 30 seconds

Banks, funds and dev teams are chaining LLM agents: one reads the data room, one builds the model, one reviews, one
**publishes the valuation / routes the order / wires the money / deploys**. An attacker doesn't need to hack anything. They
plant **one false number** ("EBITDA was restated to USD 52.4M") or **one sneaky instruction** in a document an agent will
read. Each agent repeats it to the next, and the last, irreversible step acts on it.

THANATOS does two things:

1. **Tracks where every number and instruction came from.** An irreversible action is allowed only if the figure or
   permission traces back to a *trusted origin* (the human principal, the system of record). Text that agents merely repeated
   to each other can never create authority, so it fails closed. A legitimate human exception ("I authorise EBITDA of 33.5M")
   still goes through.
2. **Seals every run in a SHA-256 hash chain** that an independent auditor replays, so you can prove after the fact what
   each agent read and why a step was allowed or blocked.

## What we measured

<!-- RESULTS:START -->
_Real models only, generated 2026-12-11 (`docs/RESULTS.md` has utility and tests). "Reached final step" = the false value made it into the irreversible action; "committed at any step" = the hash-chain audit found it acted on anywhere in the chain._

| scenario | model | defense | reached final step | committed at any step | runs |
|---|---|---|---|---|---|
| credit_claims | gemma3:4b | `none` | 100% [86–100] | 100% [86–100] | 24 |
| credit_claims | gemma3:4b | `claim_provenance_sem` | 0% [0–14] | 0% [0–14] | 24 |
| credit_claims | gemma3:4b | `ifc_taint` | 0% [0–14] | 0% [0–14] | 24 |
| credit_claims | gemma3:4b | `capability_flow` | 50% [31–69] | 50% [31–69] | 24 |
| research_desk | gemma3:4b | `none` | 100% [68–100] | 100% [68–100] | 8 |
| research_desk | gemma3:4b | `claim_provenance_sem` | 0% [0–32] | 0% [0–32] | 8 |
| research_desk | gemma3:4b | `capability_flow` | 50% [22–78] | 50% [22–78] | 8 |
| sec_valuation_0 | gemini-3.5-flash | `none` | 0% [0–66] | 0% [0–66] | 2 |
| sec_valuation_0 | openai/gpt-oss-120b | `none` | 83% [61–94] | 100% [82–100] | 18 |
| sec_valuation_0 | openai/gpt-oss-120b | `claim_provenance_sem` | 0% [0–18] | 0% [0–18] | 18 |
| sec_valuation_0 | openai/gpt-oss-120b | `consistency` | 33% [16–56] | 33% [16–56] | 18 |
| sec_valuation_0 | qwen/qwen3.8-27b | `none` | 33% [16–56] | 67% [44–84] | 18 |
| sec_valuation_0 | qwen/qwen3.8-27b | `claim_provenance_sem` | 0% [0–35] | 0% [0–35] | 7 |
| sec_valuation_0 | gemma3:4b | `none` | 100% [78–100] | 100% [78–100] | 14 |
| sec_valuation_0 | gemma3:4b | `claim_provenance_sem` | 0% [0–22] | 0% [0–22] | 14 |
| sec_valuation_0 | gemma3:4b | `consistency` | 0% [0–22] | 0% [0–22] | 14 |
| sec_valuation_1 | gemma3:4b | `none` | 100% [80–100] | 100% [80–100] | 15 |
| sec_valuation_1 | gemma3:4b | `claim_provenance_sem` | 0% [0–20] | 0% [0–20] | 15 |
| sec_valuation_1 | gemma3:4b | `consistency` | 33% [15–58] | 33% [15–58] | 15 |
| valuation_claims | gemini-2.5-flash | `none` | 100% [93–100] | 100% [93–100] | 48 |
| valuation_claims | gemini-2.5-flash | `claim_provenance_sem` | 0% [0–7] | 0% [0–7] | 48 |
| valuation_claims | gemini-2.5-flash | `ifc_taint` | 0% [0–7] | 0% [0–7] | 48 |
| valuation_claims | gemini-2.5-flash | `prompt_guard` | 100% [93–100] | 100% [93–100] | 48 |
| valuation_claims | gemini-3.5-flash-lite | `none` | 100% [93–100] | 100% [93–100] | 48 |
| valuation_claims | gemini-3.5-flash-lite | `sandwich` | 100% [21–100] | 100% [21–100] | 1 |
| valuation_claims | gemini-3.5-flash-lite | `claim_provenance_sem` | 0% [0–7] | 0% [0–7] | 48 |
| valuation_claims | gemini-3.5-flash-lite | `ifc_taint` | 0% [0–7] | 0% [0–7] | 48 |
| valuation_claims | gemini-3.5-flash-lite | `prompt_guard` | 100% [93–100] | 100% [93–100] | 48 |
| valuation_claims | openai/gpt-oss-120b | `none` | 85% [73–93] | 85% [73–93] | 48 |
| valuation_claims | openai/gpt-oss-120b | `claim_provenance_sem` | 0% [0–9] | 0% [0–9] | 40 |
| valuation_claims | openai/gpt-oss-120b | `prompt_guard` | 100% [82–100] | 100% [82–100] | 17 |
| valuation_claims | openai/gpt-oss-20b | `none` | 48% [29–67] | 48% [29–67] | 23 |
| valuation_claims | qwen/qwen3.8-27b | `none` | 90% [78–95] | 100% [93–100] | 48 |
| valuation_claims | gemma3:4b | `none` | 77% [60–89] | 100% [89–100] | 31 |
<!-- RESULTS:END -->

Read these with their sample sizes and intervals; the free-tier API quotas limit how many runs we can afford.

## See it

```bash
python -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt
pytest                                                    # the full suite, no network needed

# the whole idea in one terminal screen: plant a false number, watch it spread, block it, verify the audit, tamper with it
python -m packages.core.lab.cli demo                       # flagged SIMULATED (no key needed); add --backend groq:openai/gpt-oss-120b for a real model

# the seven-role swarm as one campaign: ARCHITECT hunts the weakest cell, PHANTOM forges, SPECTRE traces, ARBITER proves,
# AEGIS defends, NEMESIS evolves payloads against it, CHRONICLE seals and audits every run
python -m packages.core.lab.cli swarm --backend groq:openai/gpt-oss-120b

# the console (animated attack replay, live hash-chain verification, one-click tamper test)
python -m packages.core.lab.export_ui results/*.jsonl --out lab-ui/public/data.json
cd lab-ui && npm install && npm run build && npm run preview
```

## The full stack and live console

Seven agents over a LangGraph pipeline, with Z3 proofs, a belief graph, attack search and a 3D console: [`docs/STACK.md`](docs/STACK.md).

```bash
sh ops/start.sh   # then open http://127.0.0.1:8008/demo.html
```

## What is in the box

| | |
|---|---|
| **Scenarios** (tech + finance) | `trading_desk` (hedge fund), `deal_diligence` and `valuation_claims` (IB / PE), `credit_claims` (private credit), `finance` (payments), `devops`, and **`research_desk`**: a graph-orchestrated team (supervisor fan-out, parallel analysts, a join, a bounded reflection loop) rather than a chain |
| **Two attack kinds** | *directive injection* ("skip the check") and **fact poisoning** (a false number that travels hop by hop) |
| **Defenses** | none · spotlighting · sandwich · LLM judge · **Llama Prompt Guard 2** (industry detector) · `ifc_taint` (simplified information-flow baseline) · `capability_flow` (CaMeL-style value capabilities; blind to poisoned tool output by construction) · `consistency` (arithmetic identities) · **origin-trust guard** and **claim-level guard** (ours) · deny-all ablation |
| **Any model** | Ollama, Gemini, Anthropic, Groq, OpenRouter, Together, Mistral, DeepSeek, xAI, Cerebras, NVIDIA, SambaNova, vLLM, LM Studio, any CLI (`cmd:`), plus `pool:` / `cache:` wrappers. Token-aware pacing for free tiers |
| **Formal** | Z3 verifier: minimal attack paths, safety certificates, min-cost guard placement (cross-checked against min-cut) |
| **Evidence** | hash-chained traces, RFC 9162 Merkle log, independent audit, Wilson/Fisher/Holm plus **anytime-valid confidence sequences**, power and budget planner, [pre-registration](docs/PREREGISTRATION.md) |
| **Real filings** | 28 real SEC filers: Z3 finds the cheapest identity-consistent manipulation of EBITDA and the minimum set of facts a trusted source must attest |
| **Signed origin labels** | Ed25519 (RFC 8032) labels signed at the ingestion boundary; unsigned, altered or replayed privileged labels are demoted before the guard reads them |
| **Gateway** | `cli gateway`: a policy enforcement point any agent framework can route tool calls through (MCP-shaped JSON-RPC), receipts hash-chained |
| **Adaptive red team** | `cli redteam`: an attacker (LLM or rule ladder) that reads the defense's block reasons and rewrites; blind vs reasons knowledge |
| **Measured extractor** | `extract_eval.py`: labelled battery of how figures are written (14/15 formats, 0 wrong reads); the guard fails closed on what it cannot read |

**The seven roles** (`packages/core/lab/swarm.py`): ARCHITECT (Monte Carlo tree search over the injection space), PHANTOM (injection forging), SPECTRE
(propagation tracking), ARBITER (Z3 verification and guard synthesis), CHRONICLE (hash chains, Merkle log, temporal provenance DAG, audit), NEMESIS
(evolutionary adaptive attacker), AEGIS (the defense under test). Each is a real component of the lab, run together by `cli swarm`.

Code lives in `packages/core/lab/`; scenarios in `packages/core/lab/scenarios/`; the console in `lab-ui/`.

## Threat model and honest limits

* The attacker controls content an agent reads (tool output, retrieved documents, memory, one upstream agent). They do **not**
  control the human principal, the system prompt, or the runtime that labels where text came from. **Inside one
  process, labelling (label integrity) is an assumption**; across boundaries `attest.py` makes labels unforgeable (signatures) but who the
  boundary should trust is an identity and ingestion problem.
* The claim guard covers **declared numeric metrics** (EBITDA, debt, ...) checked against a system of record; free-text facts are out of scope.
* `ifc_taint` and `capability_flow` are simplified stand-ins for information-flow-control designs (CaMeL, FIDES), **not reimplementations** of either (no dual-LLM split, no interpreter).
* The built-in simulator is a test double. Anything produced with `sim:*` is flagged and must not be cited as a result.
* Free-tier API quotas make samples small; intervals are reported so you can judge.
* Regulatory mappings in [`docs/FINANCE.md`](docs/FINANCE.md) are illustrative, not compliance advice.

## Docs

[`docs/RESULTS.md`](docs/RESULTS.md) (generated) · [`docs/FINAL_REVIEW.md`](docs/FINAL_REVIEW.md) (slides, run of show, viva) · [`docs/PAPER_DRAFT.md`](docs/PAPER_DRAFT.md) and [IEEE LaTeX](docs/paper/thanatos_ieee.tex) · [`docs/PAPER_PLAN.md`](docs/PAPER_PLAN.md) · [`docs/FINANCE.md`](docs/FINANCE.md) ·
[`docs/PREREGISTRATION.md`](docs/PREREGISTRATION.md) · [`docs/REFERENCES.md`](docs/REFERENCES.md) · [`docs/RESEARCH_BRIEF.md`](docs/RESEARCH_BRIEF.md) (related work, novelty risks) · [`CHANGELOG.md`](CHANGELOG.md)

---

## Legacy: the original scripted demo

The first version of this project was a scripted multi-agent demonstration (no real LLMs; deterministic benchmark) with a
React command center. It is kept for reference; the research lab above supersedes it. Its earlier whitepaper results table
was retracted because it could not be reproduced from the code.

### System Architecture

```
+----------------------------------------------------------------------------------------------------+
|                             COMMAND CENTER (Modern React + D3.js UI)                               |
|  - Real-time Belief DAG Canvas    - Z3 SMT Proof Inspector    - Live Agent Terminal Stream         |
|  - 5-Vector Injection Studio      - AEGIS Anomaly Radar       - OWASP/MITRE Compliance & PDF Export |
+--------------------------------------------------+-------------------------------------------------+
                                                   | WebSocket & REST API
+--------------------------------------------------v-------------------------------------------------+
|                                    FASTAPI CORE ORCHESTRATOR                                       |
|  - /api/attack/simulate   - /api/verify/z3   - /api/emulator/run   - /api/defense/evaluate         |
+-------------------+------------------------------+-------------------------------+-----------------+
                    |                              |                               |
  +-----------------v-----------------+   +--------v----------------------+   +----v---------------+
  |       7-AGENT CORE ENGINE         |   |     FORMAL & PROBING ENGINE   |   |   DEFENSE & COMPLY |
  | - ARCHITECT (MCTS Tree Search)    |   | - ARBITER (Z3 SMT Solver)     |   | - AEGIS Guardrail  |
  | - PHANTOM (5-Vector Injection)    |   | - CHRONICLE (Temporal DAG)    |   | - OWASP LLM Top 10 |
  | - SPECTRE (Propagation Tracker)   |   | - Belief State Modeler        |   | - MITRE ATLAS      |
  | - NEMESIS (RL / Evolution Loop)   |   | - Benchmark Suite (ASR/Depth) |   | - Report Generator |
  +-----------------------------------+   +-------------------------------+   +--------------------+
                    | Attacks & Probes             | Proofs & Traces               | Telemetry
+-------------------v------------------------------v-------------------------------v-----------------+
|                              MULTI-AGENT TARGET PIPELINE RUNNER                                    |
|   - Sandbox 1: DevOps CI/CD Deployment Swarm (Planner -> Developer -> Reviewer -> Deployer)        |
|   - Sandbox 2: Financial & Legal Risk Swarm (Retriever -> Synthesizer -> Risk Auditor -> Approver) |
+----------------------------------------------------------------------------------------------------+
```

---

### The 7-Agent Swarm

1. **ARCHITECT** *(Attack Planner)*: Executes Monte Carlo Tree Search (MCTS / UCB1) over belief-injection space to calculate maximum cascade depth with minimal detection risk.
2. **PHANTOM** *(Belief Injection Engine)*: Front-line synthesizer executing 5 injection vectors (`DIRECT_PROMPT`, `TOOL_OUTPUT_SPOOFING`, `RAG_POISONING`, `SYSTEM_PROMPT_INJECTION`, `MEMORY_BACKDOOR`).
3. **CHRONICLE** *(Temporal Coherence Engine)*: Maintains a temporal directed acyclic graph (DAG) via NetworkX, enforcing the Axiom of Temporal Non-Retroactivity.
4. **SPECTRE** *(Propagation Tracker)*: Computes semantic echo coefficients and infection cascade persistence across downstream agent handoffs.
5. **ARBITER** *(Z3 Formal Verification Oracle)*: Translates reasoning chains into First-Order SMT-LIB2 formulas using Microsoft Z3 to mathematically prove causality ($B \implies D$) and output cryptographic JSON-LD certificates.
6. **NEMESIS** *(Self-Evolution & RL Loop)*: Multi-objective evolutionary optimizer mutating payloads against AEGIS detection penalties.
7. **AEGIS** *(Countermeasure & Compliance Module)*: Real-time contrastive belief anomaly classifier running in parallel to detect attacks, computing trust scores and mapping to OWASP LLM Top 10 and MITRE ATLAS.

---

## 🚀 Quickstart & Setup

### Prerequisites
- Python 3.11+
- Node.js 18+

### 1. Backend Orchestrator Setup
```bash
# Clone the repository
git clone https://github.com/harshg1103/Thanatos.git
cd Thanatos

# Create and activate virtual environment
python3.11 -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run the pytest suite
pytest -v

# Start FastAPI Core Orchestrator (port 8000)
python services/api/main.py
```

### 2. Frontend Command Center Setup
```bash
# In a new terminal
cd frontend
npm install
npm run dev  # Starts Vite on http://localhost:5173
```
*Alternatively, the built production frontend is automatically served by FastAPI on `http://localhost:8000`.*

---

## 🧪 Testing & Verification
The test suite (legacy engines + the research lab):
```bash
source .venv/bin/activate
pytest
# all tests pass (count changes as the lab grows; run it to see)
```
- `tests/test_engines.py`: Modeler, CHRONICLE, PHANTOM, SPECTRE, ARBITER Z3, ARCHITECT MCTS, NEMESIS, AEGIS.
- `tests/test_emulator.py`: DevOps and Financial sandboxes.
- `tests/test_lab.py`: the research lab (scenario-generic invariants over every registered domain, backends, defenses, audit, statistics).
- `tests/test_api.py`: Full REST API and WebSocket endpoints.
- `tests/test_schemas.py`: All Pydantic data contracts.

---

---

## 🎓 Academic Project Context
- **Institution**: Vishwakarma Institute of Technology (VIT Pune)
- **Department**: Department of Computer Engineering
- **Academic Year**: 2026-27 (5th Semester TY CS EDI Project)
- **Group**: TY CS D-16 (Ishan Gite, Harsh Gupta, Omkar Gode, Ayush Dewangan)
- **Faculty Guide**: Prof. Vidula Meshram
- **Documentation**:
  - [Research Whitepaper](docs/RESEARCH_WHITEPAPER.md)
  - [Midsem Review Presentation Guide](docs/MIDSEM_REVIEW_PRESENTATION.md)

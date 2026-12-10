# THANATOS lab ui (v2)

Two pages: the site (`index.html`) and the live console (`demo.html`, `src/console/`). In the console you plant a lie, watch four agents pass it on, and see the real guard decide. Agents are scripted by default; when the page is served from `localhost` and Ollama is running, they can be a real local model. With the Python stack running (`sh ops/start.sh` from the project root, see [`../docs/STACK.md`](../docs/STACK.md)) the console can drive a real LangGraph run and the seven agent screens work live; without it they show recorded data. `console.json` comes from `experiments/export_console.py`, `stack.json` from `experiments/stack_figures.py`.

A single-page, scroll-driven site plus explorer for the THANATOS lab results. It opens on a live animation of one recorded
run (a poisoned number travelling through a four-agent pipeline), then walks through the attack, the origin gate, the
oracle-vs-audit measurement gap, the defense frontier, hop decay, in-browser hash-chain forensics, the scenario domains and
the honest limits. Vite + React, canvas hero, hand-rolled SVG charts, fonts bundled locally (works offline).

```bash
cd lab-ui
npm install
npm run export     # results/*.jsonl + results/legacy/*.jsonl -> public/data.json (needs the repo .venv; ~30 s with the 217 MB sim file)
npm run dev        # http://localhost:5173
npm run build && npm run preview -- --port 4174 --host 127.0.0.1
```

## The story, top to bottom

Relay hero, why it matters (chatbot vs agent chain, five domains), cited real-world analogies, "four voices, one origin",
a recorded run, why text detectors miss it, the fix, the demo, the lab internals, results (one square per real run),
limits, closing screen.

**Presentation mode:** press `P` (or the Present button). Arrow keys or Page Up/Down step through 15 stops with one
speaker line each; `Esc` exits.

Real-world anchors in `src/story/World.jsx` are analogies with their source links, not results of this lab.
Effects in `src/fx/` are adapted from Magic UI (MIT, licence kept alongside).

## Data rules

* Everything on screen comes from `public/data.json` (written by `packages/core/lab/export_ui.py`); findings sentences are composed from it.
* Real and simulated records are never pooled. Each real file is its own run set; all `is_simulated` records form one `simulated` set.
* Default view: the largest traced REAL run set with at least 60 attack runs (`min_attack_for_default`), otherwise explicit
  "Demo mode (simulated harness data)". Switch run sets from the pill in the top bar or with Cmd/Ctrl+K, or `?ds=<id>` in the URL.
* Simulated data is marked by a persistent pill in the nav and a chip on every chart or number derived from it.
* The hero and the attack/gate sections replay the best recorded REAL fact-poisoning trace (any real run set) and say so;
  "origin gate on" is a counterfactual replay of the same recorded trace through the gate rule, not a new model run.
* Every chain is re-verified (SHA-256, browser-side in Forensics, exporter-side for the whole set).

## Layout

`src/App.jsx` page, `src/sections/*` the nine sections, `src/lib/heroScene.js` canvas renderer (pure function of time and mode),
`src/lib/data.js` selectors and generated findings, `src/components/*` nav, command palette, dot plot.

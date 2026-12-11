// The whole system as a stack of layers, with the one check that guards the irreversible step. Every name is in docs/STACK.md.
import React, { useState } from "react";
import { Head } from "../components/Head.jsx";

const LAYERS = [
  { name: "Console", does: "What you see and drive: the live attack, step by step.", tech: ["React", "three.js", "FastAPI", "WebSockets"] },
  { name: "Seven agents", does: "Plan, attack, record, trace, prove, learn and defend.", tech: ["LangGraph", "DSPy", "Instructor", "YAML pipelines"] },
  { name: "Origin gate", does: "The one check before an irreversible step.", tech: ["Provenance ledger", "Trust levels", "LangGraph middleware"], gold: true },
  { name: "Reasoning", does: "Proofs, search and learning.", tech: ["Z3", "PPO", "Tree search", "NetworkX"] },
  { name: "Memory", does: "Beliefs, events and past attacks, kept across sessions.", tech: ["PostgreSQL", "Redis", "LanceDB", "Qdrant"] },
  { name: "Models", does: "The language models under test, local or hosted.", tech: ["Ollama", "gemma3:4b", "Groq / Gemini by key"] },
  { name: "Telemetry", does: "Every run is counted and logged.", tech: ["Prometheus", "Grafana", "Weights & Biases"] },
];

export default function Machine() {
  const [k, setK] = useState(2);
  const l = LAYERS[k];
  return (
    <section id="machine" className="sec machine" aria-label="The technology stack, layer by layer">
      <div className="wrap">
        <Head id="machine" meta={<>under the hood<br />{LAYERS.length} layers</>} title="The machine." />
        <div className="mc">
          <ol className="mc-stack" role="tablist" aria-label="Layers">
            {LAYERS.map((x, i) => (
              <li key={x.name} style={{ "--d": i }}>
                <button type="button" role="tab" aria-selected={i === k} className={x.gold ? "gate" : ""} onClick={() => setK(i)} onPointerEnter={() => setK(i)}>
                  <span className="mc-i">{String(i + 1).padStart(2, "0")}</span><b>{x.name}</b><span className="mc-t">{x.tech.join(" · ")}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="mc-read" role="tabpanel" aria-live="polite">
            <span className="mc-big">{String(k + 1).padStart(2, "0")}</span>
            <h3>{l.name}</h3>
            <p>{l.does}</p>
            <ul>{l.tech.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        </div>
      </div>
    </section>
  );
}

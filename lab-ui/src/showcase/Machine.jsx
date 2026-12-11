// The whole system as layers that pull apart. Every name here is something in the repository (docs/STACK.md).
import React from "react";
import { useSteps } from "./shared.js";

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
  const { ref, step, go } = useSteps(LAYERS.length, 0.45);
  const layer = LAYERS[step];
  return (
    <section id="machine" ref={ref} className="show machine" aria-label="The technology stack, layer by layer">
      <div className="machine-words">
        <p className="kicker">Under the hood</p>
        <h2 className="mega">The machine.</h2>
        <ol>
          {LAYERS.map((l, i) => (
            <li key={l.name} className={l.gold ? "gold" : ""}>
              <button type="button" aria-current={i === step} onClick={() => go(i)}>{l.name}</button>
              {i === step && <div><p>{l.does}</p><ul>{l.tech.map((x) => <li key={x}>{x}</li>)}</ul></div>}
            </li>
          ))}
        </ol>
      </div>
      <div className="iso" aria-hidden="true">
        <div className="iso-stack">
          {LAYERS.map((l, i) => (
            <div key={l.name} className={`plate ${i === step ? "on" : ""} ${l.gold ? "gold" : ""}`} style={{ "--z": LAYERS.length - 1 - i, "--lift": i < step ? 1 : 0 }}>
              <b>{l.name}</b>
              <div>{l.tech.map((x) => <span key={x}>{x}</span>)}</div>
            </div>
          ))}
          {[[18, 22], [82, 30], [30, 80], [72, 74], [52, 12], [10, 58]].map(([x, y], i) => <i key={i} className="packet" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${-i * 0.55}s` }} />)}
        </div>
      </div>
      <p className="sr">{layer.name}: {layer.does}</p>
    </section>
  );
}

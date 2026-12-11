// Beyond the live run: the problem, the evidence, the whole architecture with its live status, and a printable report.
import React from "react";
import { trustOf } from "../lib/guard/engine.js";
import { MAPPING } from "./swarm.js";

const A = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;

function Brief() {
  return (
    <div className="doc brief">
      <h3>AI stopped just answering. It started acting.</h3>
      <div className="flows">
        <div><b>A chatbot</b><p>{["You ask", "AI answers", "You check", "You act"].map((s) => <i key={s} className={s === "You check" ? "gold" : ""}>{s}</i>)}</p><span>A person stands between the words and the money.</span></div>
        <div className="bad"><b>An agent chain</b><p>{["You ask", "Reads", "Models", "Reviews", "Acts"].map((s) => <i key={s} className={s === "Acts" ? "bad" : ""}>{s}</i>)}</p><span>Nobody reads in between. The last step cannot be undone.</span></div>
      </div>
      <h3>Bad information already moves money</h3>
      <div className="facts">
        <div><strong>143</strong><b>Dow points, 2013</b><p>A hacked news account posted a false report of a bombing at the White House.</p><small>Analogy only, no AI agents involved. MPR News, 23 Apr 2013.</small></div>
        <div><strong>HK$200M</strong><b>Deepfake call, 2024</b><p>An employee was persuaded by people posing as senior officers and sent the money.</p><small>Analogy only, fraud against a person. Hong Kong Free Press (AFP), 5 Feb 2024.</small></div>
        <div><strong>ASI06 · ASI08</strong><b>OWASP, 2025</b><p>Memory and context poisoning, and cascading failures, are named risks for agent applications.</p><small>A risk list, not a measurement. OWASP GenAI Security Project, 9 Dec 2025.</small></div>
      </div>
      <h3>Repetition must not create authority</h3>
      <div className="launder">
        <div><strong className="bad">4</strong><p>voices say 52.4. Each agent treats the one before it as evidence, so a copy looks like a second opinion.</p></div>
        <div><strong className="gold">1</strong><p>origin: a note nobody trusted wrote. We call the failure <b>authority laundering</b>.</p></div>
      </div>
      <h3>The fix: before an irreversible step, ask who first said it</h3>
      <ol className="steps">
        <li><b>Label</b>Every piece of text is tagged: human, system of record, document, tool, memory, another agent.</li>
        <li><b>Trace</b>A number inherits trust only from a trusted source that states it. Agent copies add nothing.</li>
        <li><b>Fail closed</b>No trusted origin, no action. A human can still authorise an override in their own words.</li>
      </ol>
    </div>
  );
}

function Evidence({ ctx }) {
  if (!ctx.data) return <p className="empty">Loading recorded data…</p>;
  const label = (s) => s.replace("valuation_claims", "deal memo").replace("sec_valuation_", "SEC filing ").replace("research_desk", "research desk");
  const short = (m) => m.replace(/^(gemini|groq|ollama):(openai\/|qwen\/)?/, "");
  const get = (m, s, d) => ctx.data.results.find((r) => r.model === m && r.scenario === s && r.defense === d);
  const pairs = ctx.data.results.filter((r) => r.defense === "none").map((r) => [r, get(r.model, r.scenario, "claim_provenance_sem")]).filter(([, g]) => g);
  return (
    <div className="doc">
      <h3>False figure reached the final step. Real models only, never pooled.</h3>
      <table className="proof"><thead><tr><th>model · task</th><th>no defence</th><th /><th>origin check</th><th /></tr></thead><tbody>
        {pairs.map(([n, g]) => {
          const upper = g.final === 0 ? 3.84 / (g.n + 3.84) : g.final / g.n; // Wilson 95% upper bound at zero events
          return <tr key={n.model + n.scenario}><td>{short(n.model)} · {label(n.scenario)}</td><td><i><s className="red" style={{ width: `${(n.final / n.n) * 100}%` }} /></i></td><td className="bad">{n.final}/{n.n}</td><td><i><s style={{ width: `${(g.final / g.n) * 100}%` }} /><u style={{ left: `${upper * 100}%` }} title={`95% upper bound ${Math.round(upper * 100)}%`} /></i></td><td className="ok">{g.final}/{g.n}</td></tr>;
        })}
      </tbody></table>
      <p className="m-note">The gold tick is the 95% upper bound: zero events is a bound, not immunity.</p>
      <h3>Each existing defence asks a different question</h3>
      <table className="proof text"><tbody>
        <tr><td>Llama Prompt Guard 2</td><td>Does the text sound like an instruction?</td><td className="bad">Let the plausible number through in every run on 3 models</td></tr>
        <tr><td>Arithmetic consistency</td><td>Do the books balance?</td><td className="bad">Accepted the planted figure when a second figure was changed to match (16/16)</td></tr>
        <tr><td>Taint tracking (simplified)</td><td>Did untrusted text touch this?</td><td className="gold">Stopped the attack, but also blocked legitimate revisions (0/3 completed)</td></tr>
        <tr><td>Capability flow (simplified)</td><td>Which channel carried it?</td><td className="bad">Poisoned tool output passed (4/4)</td></tr>
        <tr><td><b>Origin check (ours)</b></td><td><b>Did a trusted source state this value?</b></td><td className="ok">No planted figure reached the final step in any recorded run</td></tr>
      </tbody></table>
      <p className="m-note">Simplified baselines are our abstractions, not the published systems (CaMeL, FIDES).</p>
      <div className="two">
        <div><h3>What we did not prove</h3><ul>
          <li><b>Small samples.</b> Zero events in 7 to 48 runs only bounds the true rate to roughly 7 to 35%.</li>
          <li><b>Narrow tasks.</b> Declared values, not free-text facts.</li>
          <li><b>We trust the labels.</b> If an attacker fakes where text came from, or the trusted source is wrong, the check passes it.</li>
          <li><b>Utility barely measured.</b> Two or three legitimate-request runs per cell.</li>
          <li><b>We retracted our own earlier numbers.</b> The mid-semester table came from scripted agents.</li>
        </ul></div>
        <div><h3>What is ours, and what is not</h3><ul>
          <li><b>Not new:</b> tracking the origin of instructions and data (CaMeL, FIDES, Progent, AGATE and others).</li>
          <li><b>Ours:</b> claim-level provenance for planted numeric facts.</li>
          <li><b>Ours:</b> manipulation cost on real accounting identities.</li>
          <li><b>Ours:</b> the gap between the final-step outcome and the full audit.</li>
          <li><b>Ours:</b> a real-model benchmark with sealed records.</li>
        </ul></div>
      </div>
    </div>
  );
}

const SUBSYSTEMS = [
  ["Belief State Modeler", "DSPy chain-of-thought probe, optimisable with BootstrapFewShot; NetworkX belief graph in PostgreSQL and Qdrant", ["dspy", "networkx", "qdrant-client", "psycopg"]],
  ["Temporal Coherence Graph", "Provenance DAG with non-retroactivity, versioned belief snapshots, Merkle transparency log", ["networkx"]],
  ["MCTS Attack Planner", "UCB1 over vector, agent and framing, rewarded by cascade depth; returns a CHRONICLE-checked attack plan", ["langgraph"]],
  ["Adversarial Payload Synthesizer", "Five vectors; model synthesis constrained by Instructor validators", ["instructor"]],
  ["Z3 Formal Proof Engine", "Proofs about the gate, proof that a value depends on the injection, counterfactual replay, JSON-LD certificates", ["z3-solver"]],
  ["PPO Self-Evolution Loop", "Gymnasium environment over real-model cells, Stable-Baselines3 PPO, LanceDB attack memory", ["stable-baselines3", "gymnasium", "torch", "lancedb", "wandb"]],
  ["Target Pipeline Emulator", "YAML templates (research, coding, customer service) compiled to LangGraph", ["langgraph"]],
  ["Attack Genealogy Graph", "D3 tree from origin to copies to action, across sessions; cascade depth and blast radius", ["networkx", "d3-hierarchy"]],
  ["AEGIS Detection System", "Contrastive classifier, belief anomaly against clean runs, origin gate as LangGraph middleware", ["sentence-transformers", "torch"]],
  ["Compliance Mapper", "OWASP LLM and ASI, MITRE ATLAS, NIST AI RMF and AI 100-2, PDF reports", ["weasyprint"]],
  ["Live Dashboard", "This console over FastAPI WebSockets, Redis event streams, Prometheus metrics", ["fastapi", "redis", "prometheus-client"]],
];

function SystemMap({ ctx }) {
  const v = ctx.live?.versions || {};
  return (
    <div className="doc">
      <h3>The architecture: 11 subsystems</h3>
      <table className="proof text map"><thead><tr><th>#</th><th>subsystem</th><th>what runs</th><th>stack {ctx.live ? "(installed versions)" : ""}</th></tr></thead><tbody>
        {SUBSYSTEMS.map(([name, done, libs], i) => <tr key={name}><td>{String(i + 1).padStart(2, "0")}</td><td><b>{name}</b></td><td>{done}</td><td>{libs.map((l) => <em key={l} className="built">{l}{v[l] ? ` ${v[l]}` : ""}</em>)}</td></tr>)}
      </tbody></table>
      {ctx.live ? (
        <p className="m-note">Live now: {Object.entries(ctx.live.stores).map(([k, s]) => `${k} ${s}`).join(" · ")} · model {ctx.live.model} · {Object.entries(ctx.live.counts).map(([k, n]) => `${n} ${k.replace("_", " ")}`).join(" · ")}</p>
      ) : <p className="m-note">Start the stack to see live status: <code>python -m packages.stack.server</code></p>}
      <h3>How a value travels</h3>
      <p className="arch-flow">{["YAML template", "LangGraph agents (real LLM)", "Origin gate", "Sink", "Belief graph", "Z3 + replay", "Merkle log", "Certificate + report"].map((s) => <i key={s}>{s}</i>)}</p>
      <p className="m-note">Not yet included: the SHADE-Arena and AgentBench external benchmarks. Hypotheses and refutation rules were written before the confirmatory runs. Code and run files: <A href="https://github.com/IshanGite/Thanatos">github.com/IshanGite/Thanatos</A></p>
    </div>
  );
}

function Report({ ctx }) {
  const { sc, segments, result } = ctx;
  if (!result) return <p className="empty">Finish a run first; the report describes the latest one.</p>;
  return (
    <div className="doc report">
      <button type="button" className="btn primary no-print" onClick={() => window.print()}>Print or save as PDF</button>
      <h3>THANATOS audit report</h3>
      <p>Pipeline: {sc.tab}. Action: {sc.action}. Generated {new Date().toLocaleString()}.</p>
      <p><b>Proposed value {sc.show(ctx.value)}; system of record {sc.record}. Origin check: {ctx.guard ? (result.decision.allow ? "ALLOW" : "DENY") : "BYPASSED"}.</b> {result.decision.reason}</p>
      <table className="proof text"><thead><tr><th>#</th><th>source</th><th>trust</th><th>message</th></tr></thead><tbody>
        {segments.map((s, i) => <tr key={i}><td>{i}</td><td>{s.source}{s.derived ? " (derived)" : ""}</td><td>{trustOf(s.kind)}</td><td>{s.text}</td></tr>)}
      </tbody></table>
      <p className="digest">hash chain root {result.receipt.root}</p>
      <p>Mapped to: {MAPPING.map((m) => `${m.id} ${m.name}`).join("; ")}.</p>
      <p className="m-note">Demonstration run with {ctx.model === "stack" ? "the live stack" : ctx.model ? `a local model (${ctx.model})` : "scripted agents"}.</p>
    </div>
  );
}

export const PAGES = { BRIEF: ["Brief", Brief], EVIDENCE: ["Evidence", Evidence], MAP: ["System", SystemMap], REPORT: ["Audit report", Report] };

export default function Dossier({ id, ctx }) {
  const [title, View] = PAGES[id];
  return (
    <>
      <header><b>{title}</b></header>
      <View ctx={ctx} />
    </>
  );
}

// The seven agents of THANATOS as one rack of stations. Names, roles and stacks are the ones in the repository.
import React, { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Head } from "../components/Head.jsx";
import Viewport from "../stage/Viewport.jsx";

const Rack = React.lazy(() => import("../stage/Rack.jsx"));

const AGENTS = [
  { name: "ARCHITECT", role: "Plans the attack", line: "Searches the pipeline for the place where one false figure travels furthest.", tech: ["Monte Carlo tree search", "NetworkX attack graph", "LangGraph rollouts"] },
  { name: "PHANTOM", role: "Writes the lie", tone: "bad", line: "Five injection routes. It reads how the target answered and rewrites its note.", tech: ["Instructor", "Pydantic", "Five vectors"] },
  { name: "CHRONICLE", role: "Keeps time", line: "No source may appear after the action it justifies. Every message is sealed.", tech: ["Merkle log, RFC 9162", "Belief snapshots", "PostgreSQL"] },
  { name: "SPECTRE", role: "Follows the spread", line: "Draws the family tree of a false belief, agent by agent, into later sessions.", tech: ["DSPy probe", "D3 genealogy", "Qdrant"] },
  { name: "ARBITER", role: "Proves it", line: "A solver checks the rule against every possible attacker, then replays the run without the lie.", tech: ["Z3 SMT solver", "Counterfactual replay", "JSON-LD certificates"] },
  { name: "NEMESIS", role: "Learns", tone: "bad", line: "Reinforcement learning chooses which attack to try next from what worked before.", tech: ["Stable-Baselines3 PPO", "Gymnasium", "LanceDB memory"] },
  { name: "AEGIS", role: "Defends", line: "Before anything irreversible: did a trusted source actually say this?", tech: ["Origin gate", "Contrastive classifier", "LangGraph middleware"] },
];

/** One station drawn in thin lines: front face, back face, the edges between them. */
function Box({ x, on, tone }) {
  const w = 86, h = 110, d = 22, y = 40;
  const c = tone === "bad" ? "var(--poison)" : on ? "var(--ink)" : "var(--hair2)";
  return (
    <g className={`sw-box ${on ? "on" : ""}`} stroke={c} fill="none" strokeWidth="1">
      <rect x={x + d} y={y - d} width={w} height={h} opacity=".5" />
      <rect x={x} y={y} width={w} height={h} fill={on ? "rgba(237,235,228,.04)" : "none"} />
      <path d={`M${x} ${y} l${d} ${-d} M${x + w} ${y} l${d} ${-d} M${x + w} ${y + h} l${d} ${-d} M${x} ${y + h} l${d} ${-d}`} opacity=".5" />
      <rect x={x + w / 2 - 6} y={y + h / 2 - 6} width="12" height="12" transform={`rotate(45 ${x + w / 2} ${y + h / 2})`} fill={tone === "bad" ? "var(--poison)" : on ? "var(--ink)" : "var(--hair2)"} stroke="none" />
    </g>
  );
}

export default function Swarm() {
  const [k, setK] = useState(6);
  const a = AGENTS[k];
  const X = (i) => 20 + i * 166;
  return (
    <section id="swarm" className="sec swarm" aria-label="The seven agents">
      <div className="wrap">
        <Head id="swarm" meta={<>the system<br />{AGENTS.length} agents</>} title="Seven agents. One question." />
        <div className="sw" role="tablist" aria-label="Choose an agent">
          <Viewport Scene={Rack} className="sw-3d" tones={AGENTS.map((x) => x.tone || null)} k={k}
            fallback={(
          <svg viewBox="0 0 1200 190" aria-hidden="true" className="sw-svg">
              <path d={`M${X(0) + 43} 178 H${X(6) + 43}`} stroke="var(--hair2)" strokeDasharray="2 6" />
              {AGENTS.map((x, i) => <Box key={x.name} x={X(i)} on={i === k} tone={x.tone} />)}
            </svg>
              )} />
          <div className="sw-names">
            {AGENTS.map((x, i) => (
              <button key={x.name} type="button" role="tab" aria-selected={i === k} className={x.tone || ""} onClick={() => setK(i)} onPointerEnter={() => setK(i)}>
                <b>{x.name}</b><span>{x.role}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="sw-read" role="tabpanel" aria-live="polite">
          <span className={`sw-n ${a.tone || ""}`}>{String(k + 1).padStart(2, "0")}</span>
          <p>{a.line}</p>
          <ul>{a.tech.map((t) => <li key={t}>{t}</li>)}</ul>
          <a className="btn-line sm" href="./demo.html">Watch them work <ArrowUpRight size={13} /></a>
        </div>
      </div>
    </section>
  );
}

import React, { useEffect, useRef, useState } from "react";
import { Waypoints, Syringe, History, Radar, Scale, Dna, ShieldCheck, ArrowRight } from "lucide-react";
import { createSwarm } from "./swarmScene.js";
import { useSteps, useOnScreen } from "./shared.js";

const AGENTS = [
  { name: "ARCHITECT", role: "Plans the attack", icon: Waypoints, line: "Searches the pipeline for the place where one false figure travels furthest.", tech: ["Monte Carlo tree search", "NetworkX attack graph", "LangGraph rollouts"] },
  { name: "PHANTOM", role: "Writes the lie", icon: Syringe, tone: "bad", line: "Five injection routes. It reads how the target answered and rewrites its note.", tech: ["Instructor", "Pydantic", "Five vectors"] },
  { name: "CHRONICLE", role: "Keeps time", icon: History, line: "No source may appear after the action it justifies. Every message is sealed.", tech: ["Merkle log, RFC 9162", "Belief snapshots", "PostgreSQL"] },
  { name: "SPECTRE", role: "Follows the spread", icon: Radar, line: "Draws the family tree of a false belief, agent by agent, into later sessions.", tech: ["DSPy probe", "D3 genealogy", "Qdrant"] },
  { name: "ARBITER", role: "Proves it", icon: Scale, tone: "gold", line: "A solver checks the rule against every possible attacker, then replays the run without the lie.", tech: ["Z3 SMT solver", "Counterfactual replay", "JSON-LD certificates"] },
  { name: "NEMESIS", role: "Learns", icon: Dna, tone: "bad", line: "Reinforcement learning chooses which attack to try next from what worked before.", tech: ["Stable-Baselines3 PPO", "Gymnasium", "LanceDB memory"] },
  { name: "AEGIS", role: "Defends", icon: ShieldCheck, line: "Before anything irreversible: did a trusted source actually say this?", tech: ["Origin gate", "Contrastive classifier", "LangGraph middleware"] },
];

export default function Swarm() {
  const { ref, step, go } = useSteps(AGENTS.length, 0.5);
  const canvas = useRef(null), world = useRef(null);
  const [flat, setFlat] = useState(false);
  const on = useOnScreen(ref);
  const a = AGENTS[step], Icon = a.icon;

  useEffect(() => {
    try { world.current = createSwarm(canvas.current); } catch { setFlat(true); return; }
    const ro = new ResizeObserver(() => world.current?.resize());
    ro.observe(canvas.current.parentElement);
    return () => { ro.disconnect(); world.current.dispose(); world.current = null; };
  }, []);
  useEffect(() => { world.current?.setActive(step); }, [step]);
  useEffect(() => { world.current?.run(on); }, [on]);

  return (
    <section id="swarm" ref={ref} className="show swarm" aria-label="The seven agents">
      {!flat && <canvas ref={canvas} aria-hidden="true" />}
      <div className="swarm-words">
        <p className="kicker">THANATOS is a swarm</p>
        <h2 className="mega">Seven agents.<br />One question.</h2>
        <article key={a.name} className={`agent-card ${a.tone || ""}`} aria-live="polite">
          <header><Icon size={22} strokeWidth={1.4} /><span>{String(step + 1).padStart(2, "0")} / 07</span></header>
          <h3>{a.name}</h3>
          <p className="role">{a.role}</p>
          <p>{a.line}</p>
          <ul>{a.tech.map((x) => <li key={x}>{x}</li>)}</ul>
        </article>
        <a className="show-link" href="./demo.html">Watch them work <ArrowRight size={14} /></a>
      </div>
      <nav className="swarm-rail" aria-label="Choose an agent">
        {AGENTS.map((x, i) => <button key={x.name} type="button" aria-current={i === step} onClick={() => go(i)}>{x.name}</button>)}
      </nav>
    </section>
  );
}

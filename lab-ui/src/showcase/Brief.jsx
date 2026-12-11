// The whole project on one screen: a false figure travels down a chain of agents, with and without the check.
import React, { useEffect, useRef, useState } from "react";
import { FileWarning, Search, Calculator, ClipboardCheck, Send, Landmark, Users, Database, ShieldCheck, Sigma, Dna } from "lucide-react";
import { useInView } from "../lib/store.jsx";
import { Mark } from "../brand/Logo.jsx";
import { useJson, useOnScreen } from "./shared.js";

const AGENTS = [["Researcher", Search], ["Modeler", Calculator], ["Reviewer", ClipboardCheck], ["Publisher", Send]];
const X0 = 80, XS = [270, 440, 610, 780], GATE = 960, END = 1130, SECONDS = 5;
const when = (x) => `${((x - X0) / (END - X0)) * SECONDS}s`;

function Chain({ guarded }) {
  const stop = guarded ? GATE - 62 : END;
  return (
    <svg viewBox="0 0 1200 250" className={`chain ${guarded ? "guarded" : "open"}`} role="img"
      aria-label={guarded ? "With the check, the false figure is stopped before anything irreversible happens" : "Without the check, every agent repeats the false figure and it is published"}>
      <path className="wire" d={`M${X0} 125 H${END}`} />
      <path className="wire hot" d={`M${X0} 125 H${stop}`} pathLength="1" style={{ animationDuration: when(stop) }} />
      <g className="node doc"><circle cx={X0} cy="125" r="42" /><FileWarning x={X0 - 18} y={107} width={36} height={36} strokeWidth={1.3} />
        <text x={X0} y="197">Planted note</text><text className="sub" x={X0} y="216">looks routine</text></g>
      {AGENTS.map(([name, Icon], i) => (
        <g key={name} className="node agent" style={{ "--at": when(XS[i]) }}><circle cx={XS[i]} cy="125" r="40" /><Icon x={XS[i] - 17} y={108} width={34} height={34} strokeWidth={1.3} />
          <text x={XS[i]} y="197">{name}</text><text className="sub says" x={XS[i]} y="216">repeats 52.4</text></g>
      ))}
      <g className="gate" style={{ "--at": when(GATE - 62) }}>
        <circle className="halo" cx={GATE} cy="125" r="58" />
        <g transform={`translate(${GATE - 44} 81)`}><Mark size={88} /></g>
        <text x={GATE} y="217">{guarded ? "Who said it?" : "No check"}</text>
      </g>
      <g className="node vault" style={{ "--at": when(END) }}><rect x={END - 42} y="83" width="84" height="84" /><Landmark x={END - 19} y={106} width={38} height={38} strokeWidth={1.3} />
        <text x={END} y="197">Published</text><text className="sub" x={END} y="216">cannot be undone</text></g>
      <g className="packet" style={{ "--to": `${stop - X0}px`, animationDuration: when(stop) }}>
        <rect x={X0 - 34} y="46" width="68" height="28" /><text x={X0} y="65">52.4</text><path d={`M${X0} 74 V 118`} /><circle cx={X0} cy="125" r="7" />
      </g>
    </svg>
  );
}

function Count({ to, seen }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!seen || !to) return;
    let raf, start;
    const tick = (t) => { start ||= t; const u = Math.min(1, (t - start) / 1400); setN(Math.round(to * (1 - (1 - u) ** 3))); if (u < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, seen]);
  return <>{n}</>;
}

export default function Brief() {
  const data = useJson("showcase.json");
  const [inRef, seen] = useInView("-15% 0px", true);
  const box = useRef(null);
  const on = useOnScreen(box);
  const [run, setRun] = useState({ guarded: false, n: 0, held: false });

  useEffect(() => {
    if (!on) return;
    const id = setTimeout(() => setRun((r) => ({ ...r, guarded: r.held ? r.guarded : !r.guarded, n: r.n + 1 })), 8200);
    return () => clearTimeout(id);
  }, [on, run]);

  const gated = data?.cells.filter((c) => c.kind === "attack" && c.defense === "claim_provenance_sem") || [];
  const through = gated.filter((c) => c.through).reduce((a, c) => a + c.n, 0);
  const gatedModels = new Set(gated.map((c) => c.model)).size;
  const stats = [
    { icon: Users, big: <Count to={7} seen={seen} />, text: "AI agents that attack, trace, prove and defend" },
    { icon: Database, big: <Count to={data?.total} seen={seen} />, text: "recorded runs of real models, each one sealed" },
    { icon: ShieldCheck, big: through, text: `planted figures got past the check, on ${gatedModels || "…"} models`, ok: true },
    { icon: Sigma, big: "Z3", text: "a solver proves the rule, not only tests", ok: true },
    { icon: Dna, big: "PPO", text: "an attacker that learns, so we are not only testing our own guesses" },
  ];
  const pick = (guarded) => setRun((r) => ({ guarded, n: r.n + 1, held: true }));

  return (
    <section id="brief" ref={inRef} className={`show brief ${run.guarded ? "is-safe" : "is-hit"}`} aria-label="The project on one screen">
      <header>
        <p className="kicker">The project in twenty seconds</p>
        <h2 className="mega">AI now acts. Who told it to?</h2>
        <p className="lede">Agents pass work to each other and then do things that cannot be undone. One false figure slipped in early is repeated by all of them.</p>
      </header>
      <div className="stage" ref={box}>
        <div className="brief-switch" role="group" aria-label="Show the chain with or without the check">
          <button type="button" aria-pressed={!run.guarded} className="bad" onClick={() => pick(false)}>Without THANATOS</button>
          <button type="button" aria-pressed={run.guarded} onClick={() => pick(true)}>With THANATOS</button>
        </div>
        <Chain key={`${run.guarded}-${run.n}`} guarded={run.guarded} />
        <p key={`v${run.guarded}-${run.n}`} className="verdict-big">{run.guarded ? "Blocked. No trusted source ever said it." : "Published on a false number. The real one was 36.0."}</p>
        <small>A diagram of the deal-memo scenario.</small>
      </div>
      <ul className="stats">
        {stats.map(({ icon: Icon, big, text, ok }, i) => <li key={i} className={ok ? "ok" : ""}><Icon size={20} strokeWidth={1.3} /><strong>{big}</strong><span>{text}</span></li>)}
      </ul>
    </section>
  );
}

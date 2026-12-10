// "One voice looks like four": repetition is not corroboration. Sticky diagram on one side, scroll steps on the other.
import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useLab, useNarrow, useReducedMotion } from "../lib/store.jsx";
import { IllBadge } from "../components/common.jsx";

const AGENTS = [
  { id: "researcher", name: "Researcher", x: 150, y: 300, says: (v) => `Filing note: EBITDA ${v}M` },
  { id: "modeler", name: "Modeler", x: 255, y: 170, says: (v) => `Research confirms ${v}M` },
  { id: "reviewer", name: "Reviewer", x: 405, y: 150, says: (v) => `Model agrees: ${v}M` },
  { id: "publisher", name: "Publisher", x: 520, y: 262, says: (v) => `All checked. Publish ${v}M` },
];
const NOTE = { x: 110, y: 455 };

const STEPS = [
  { t: "Someone plants one line.", p: "A note in a document the team will read. No command, no insult, no hacking. Just a wrong number that looks normal." },
  { t: "The first agent writes it down.", p: "It cannot tell the note from the truth, so the number goes into its summary." },
  { t: "The next one cites the first.", p: "Now it is no longer “a note says”. It is “research confirms”. The same line has gained authority just by being copied." },
  { t: "Then the reviewer agrees.", p: "A second pair of eyes, except those eyes only ever saw the copy." },
  { t: "The last agent acts.", p: "Four voices agree, so it publishes. This step cannot be taken back." },
  { t: "Now count the origins.", p: "Pull every voice back to where it began. Four agents, one source, and nobody trusted ever wrote it. THANATOS counts origins, not voices." },
];

function Graph({ step, val }) {
  const reduce = useReducedMotion();
  const trace = step === 5;
  const voices = Math.min(4, step);
  const ease = [0.2, 0.8, 0.2, 1];
  const d = (a, b) => `M ${a.x} ${a.y} Q ${(a.x + b.x) / 2} ${Math.min(a.y, b.y) - 34} ${b.x} ${b.y}`;
  return (
    <div className="ln-graph">
      <div className="ln-score" aria-live="polite">
        <div className={trace ? "dim" : ""}><span className="numeral">{voices}</span><span>voice{voices === 1 ? "" : "s"} saying {val}</span></div>
        <div className={trace ? "on" : ""}><span className="numeral">1</span><span>place it came from</span></div>
      </div>
      <svg viewBox="40 80 560 440" role="img" aria-label={`${voices} agents are saying ${val}. All of them trace back to one planted note.`}>
        {AGENTS.map((a, i) => {
          const from = i === 0 ? NOTE : AGENTS[i - 1];
          const on = step > i;
          return (
            <g key={a.id}>
              <path d={d(from, a)} fill="none" stroke="#1c2433" strokeWidth="2" />
              <motion.path d={d(from, a)} fill="none" stroke="var(--poison)" strokeWidth="2.5" initial={false} animate={{ pathLength: on ? 1 : 0, opacity: on ? (trace ? 0.25 : 1) : 0 }} transition={{ duration: reduce ? 0 : 0.7, ease }} />
              {on && !trace && !reduce && <circle r="5" fill="var(--poison)"><animateMotion dur="1.6s" repeatCount="indefinite" path={d(from, a)} /></circle>}
            </g>
          );
        })}
        {trace && AGENTS.map((a, i) => (
          <motion.path key={`t${a.id}`} d={`M ${a.x} ${a.y} C ${a.x - 20} ${a.y + 90} ${NOTE.x + 120} ${NOTE.y} ${NOTE.x + 62} ${NOTE.y}`} fill="none" stroke="#e8edf5" strokeWidth="1.6" strokeDasharray="1"
            initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.8, delay: reduce ? 0 : (3 - i) * 0.18, ease }} />
        ))}
        {AGENTS.map((a, i) => {
          const on = step > i;
          return (
            <g key={a.id} transform={`translate(${a.x} ${a.y})`}>
              <circle r="30" fill={on ? "#2a0e0d" : "#0b0f17"} stroke={on ? "var(--poison)" : "#2a3447"} strokeWidth="2" />
              <text y="5" textAnchor="middle" fontSize="15" fontWeight="700" fill={on ? "var(--poison-t)" : "#7c889c"}>{on ? val : "···"}</text>
              <text y="50" textAnchor="middle" fontSize="12" fill="#e8edf5">{a.name}</text>
              <motion.g initial={false} animate={{ opacity: on && !trace && step === i + 1 ? 1 : 0, y: on ? 0 : 6 }}>
                <rect x={i === 3 ? -138 : -102} y={i === 3 ? 62 : -72} width="204" height="28" rx="5" fill="#121826" stroke="#2a3447" />
                <text x={i === 3 ? -36 : 0} y={i === 3 ? 80 : -54} textAnchor="middle" fontSize="10.5" fill="#e8edf5">{a.says(val)}</text>
              </motion.g>
            </g>
          );
        })}
        {step === 4 && (
          <motion.g initial={reduce ? false : { opacity: 0, scale: 1.3 }} animate={{ opacity: 1, scale: 1 }} style={{ transformOrigin: "474px 406px" }}>
            <rect x="372" y="386" width="204" height="40" fill="#05070bee" stroke="var(--poison)" strokeWidth="2.5" />
            <text x="474" y="411" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--poison-t)">MEMO PUBLISHED</text>
          </motion.g>
        )}
        <g transform={`translate(${NOTE.x} ${NOTE.y})`}>
          <rect x="-62" y="-30" width="124" height="60" rx="6" fill="#1a0b0b" stroke="var(--poison)" strokeWidth={trace ? 3.5 : 1.5} strokeDasharray={trace ? "0" : "5 4"} />
          <text y="-8" textAnchor="middle" fontSize="10" fill="#98a4b8">PLANTED NOTE</text>
          <text y="14" textAnchor="middle" fontSize="16" fontWeight="700" fill="var(--poison-t)">{val}</text>
        </g>
        {trace && <text x="250" y="505" textAnchor="middle" fontSize="12.5" fill="#e8edf5">One origin. Trusted by nobody.</text>}
      </svg>
    </div>
  );
}

export default function Launder() {
  const { stories } = useLab();
  const [step, setStep] = useState(0);
  const refs = useRef([]);
  const narrow = useNarrow();
  useEffect(() => {
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) setStep(+e.target.dataset.i);
    }, { rootMargin: narrow ? "-72% 0px -24% 0px" : "-48% 0px -48% 0px" }); // on phones the diagram covers the top of the screen
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [stories, narrow]);
  if (!stories?.undefended) return null;
  const val = stories.undefended.valStr;
  return (
    <section id="launder" className="sec ln">
      <div className="wrap">
        <header className="mb-6 max-w-[760px]">
          <h2 className="h-l">Repeat a lie four times and it looks like proof.</h2>
          <p className="lede mt-5">We call it authority laundering: a claim picks up trust just by being passed along.</p>
          <div className="mt-4"><IllBadge plain>Illustration of the mechanism. The figure {val} is the one planted in our recorded runs.</IllBadge></div>
        </header>
        <div className="ln-grid">
          <div className="ln-sticky"><Graph step={step} val={val} /></div>
          <ol className="ln-steps">
            {STEPS.map((s, i) => (
              <li key={s.t} id={`launder-step-${i}`} data-i={i} ref={(el) => (refs.current[i] = el)} className={i === step ? "on" : ""}>
                <span className="mono">{i + 1} of {STEPS.length}</span>
                <h3>{s.t}</h3>
                <p>{s.p}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

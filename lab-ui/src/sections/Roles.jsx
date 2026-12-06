import React from "react";
import { useLab } from "../lib/store.jsx";
import { agentLabel } from "../lib/data.js";

// The testing system around the four-agent pipeline. Static copy: nothing here is measured, so nothing here is a number.
export const ROLES = [
  { id: "ARCHITECT", does: "Plans where to attack: picks the weakest cell." },
  { id: "PHANTOM", does: "Forges the planted text." },
  { id: "SPECTRE", does: "Traces how it spreads." },
  { id: "ARBITER", does: "Proves, with a solver, where untrusted text can reach." },
  { id: "CHRONICLE", does: "Seals every run in a tamper-evident log." },
  { id: "NEMESIS", does: "Evolves attacks against the defense." },
  { id: "AEGIS", does: "The defense under test." },
];

const cap = (s) => s.charAt(0) + s.slice(1).toLowerCase();

/** Static 7-node diagram. Red outline = the attacker side, mint outline = the defense, grey = the rest. */
function RolesDiagram() {
  const node = (id, x, y, w = 112, tone) => (
    <g key={id}>
      <rect x={x - w / 2} y={y - 15} width={w} height={30} rx="6" fill="#0b0f17" stroke={tone === "bad" ? "#ff4a3d" : tone === "good" ? "#2fe3b5" : "#2a3447"} strokeWidth="1.5" />
      <text x={x} y={y + 4} textAnchor="middle" fontSize="10.5" fontWeight="600" letterSpacing="0.8" fill={tone === "bad" ? "#ff6b5e" : tone === "good" ? "#2fe3b5" : "#e8edf5"}>{id}</text>
    </g>
  );
  const arrow = (x1, y1, x2, y2, dashed) => <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#3a465c" strokeWidth="1.5" strokeDasharray={dashed ? "3 4" : undefined} markerEnd="url(#ra)" />;
  return (
    <svg viewBox="0 0 360 410" className="mx-auto block h-auto w-full max-w-[380px]" role="img" aria-label="Static diagram, no data. ARCHITECT plans, PHANTOM forges the planted text, the four-agent pipeline runs with AEGIS defending, SPECTRE and ARBITER analyse the run, CHRONICLE seals it, and NEMESIS evolves new attacks from the results.">
      <defs><marker id="ra" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="#3a465c" /></marker></defs>
      {node("ARCHITECT", 130, 24)}
      {arrow(130, 40, 130, 64)}
      {node("PHANTOM", 130, 80, 112, "bad")}
      {arrow(130, 96, 130, 134)}
      {node("NEMESIS", 296, 80, 104)}
      {arrow(244, 80, 190, 80, true)}
      {arrow(296, 96, 296, 216, true)}
      <rect x="16" y="136" width="328" height="132" rx="10" fill="none" stroke="#2a3447" strokeWidth="1.5" strokeDasharray="5 5" />
      <text x="30" y="158" fontSize="9.5" letterSpacing="1" fill="#7c889c">THE PIPELINE UNDER TEST</text>
      {[0, 1, 2, 3].map((i) => <g key={i}><circle cx={56 + i * 70} cy="192" r="15" fill="#121826" stroke="#98a4b8" strokeWidth="1.5" />{i < 3 && arrow(72 + i * 70, 192, 110 + i * 70, 192)}</g>)}
      <text x="30" y="256" fontSize="9.5" letterSpacing="1" fill="#7c889c">4 AGENTS IN A ROW</text>
      {node("AEGIS", 296, 232, 80, "good")}
      {arrow(110, 268, 80, 290)}
      {arrow(220, 268, 250, 290)}
      {node("SPECTRE", 80, 306, 104)}
      {node("ARBITER", 250, 306, 104)}
      {arrow(80, 322, 140, 362)}
      {arrow(250, 322, 190, 362)}
      {node("CHRONICLE", 165, 378, 124)}
    </svg>
  );
}

export default function Roles() {
  const { stories } = useLab();
  const agents = (stories?.undefended?.agents || []).map((a) => cap(agentLabel(a)));
  const list = agents.length ? ` (${agents.join(", ")})` : "";
  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
      <div>
        <p className="body m-0 mb-8 max-w-[56ch]">The pipeline being tested has <b>four agents</b>{list}. The seven roles below are the <b>testing system</b> around it, not part of the pipeline.</p>
        <ol className="m-0 grid list-none gap-0 p-0">
          {ROLES.map((r, i) => (
            <li key={r.id} className="grid grid-cols-[32px_112px_minmax(0,1fr)] items-baseline gap-x-3 border-t border-[var(--hair)] py-4 max-sm:grid-cols-[28px_minmax(0,1fr)] max-sm:gap-y-1">
              <span className="font-mono text-[11px] text-[var(--ink3)]">{String(i + 1).padStart(2, "0")}</span>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em]" style={{ color: r.id === "AEGIS" ? "var(--verified)" : r.id === "PHANTOM" ? "var(--poison-t)" : "var(--ink)" }}>{r.id}</span>
              <span className="text-[15px] leading-snug text-[var(--ink2)] max-sm:col-start-2">{r.does}</span>
            </li>
          ))}
        </ol>
      </div>
      <figure className="m-0">
        <RolesDiagram />
        <figcaption className="mt-4 text-center font-mono text-[11px] text-[var(--ink3)]">Diagram only. It shows no data.</figcaption>
      </figure>
    </div>
  );
}

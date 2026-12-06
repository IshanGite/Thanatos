import React from "react";
import { useNarrow, useReducedMotion, useInView } from "../lib/store.jsx";
import { Stage, NODE, useTip } from "./ui.jsx";

// Real module names from packages/core/lab. The map is a diagram; nothing on it is a measurement.
const STAGES = [
  { id: "in", label: "What agents read", sub: "four doors in", tip: "Everything an agent reads. Four doors: a tool result, a retrieved document, a memory, or a message from another agent. Code: packages/core/lab/scenario.py, attacks.py" },
  { id: "tag", label: "Origin label", sub: "who said it?", tip: "Each piece of text is stamped with where it came from before an agent sees it. Code: packages/core/lab/provenance.py (Segment, KIND_TRUST)" },
  { id: "agents", label: "Four agents", sub: "researcher to publisher", tip: "The pipeline under test: four agents pass work along. Code: packages/core/lab/pipeline.py" },
  { id: "gate", label: "Origin check", sub: "gate", tip: "Before the irreversible step: block unless an authorised human is the origin of every committed number. Code: packages/core/lab/defenses.py (ClaimGuard)" },
  { id: "act", label: "Point of no return", sub: "publish the memo", tip: "The step nobody can take back. Code: packages/core/lab/scenarios (publish_memo)" },
  { id: "log", label: "Sealed log", sub: "chain + Merkle", tip: "Every step is written to a hash chain and the runs are combined into a Merkle log. Code: packages/core/lab/audit.py, merkle.py" },
];

/** inputs -> origin labelling -> four agents -> gate -> irreversible action -> evidence log, with an animated token flow. */
export default function SystemMap() {
  const narrow = useNarrow(), rm = useReducedMotion();
  const [ref, vis] = useInView("0px");
  const { box, bind, node } = useTip();
  const W = narrow ? 360 : 1040, H = narrow ? 560 : 180;
  const pos = (i) => (narrow ? { x: 180, y: 46 + i * 92 } : { x: 88 + i * 173, y: 86 });
  const bw = narrow ? 210 : 152, bh = 62;
  const path = STAGES.map((_, i) => pos(i)).map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");
  const gate = pos(3), act = pos(4);
  const edge = (a, b, k, red) => {
    const A = pos(a), B = pos(b);
    return narrow
      ? <line key={k} x1={A.x} y1={A.y + bh / 2} x2={B.x} y2={B.y - bh / 2 - 2} stroke={red ? NODE.red : NODE.struct} strokeOpacity={red ? 0.6 : 0.55} strokeWidth="1.5" markerEnd="url(#sm-a)" />
      : <line key={k} x1={A.x + bw / 2} y1={A.y} x2={B.x - bw / 2 - 2} y2={B.y} stroke={red ? NODE.red : NODE.struct} strokeOpacity={red ? 0.6 : 0.55} strokeWidth="1.5" markerEnd="url(#sm-a)" />;
  };
  return (
    <Stage className="p-3 sm:p-5" aria-label="System map">
      <div ref={(el) => { box.current = el; ref.current = el; }} className="relative">
        <svg data-sans viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="group" aria-label="System map: what agents read, origin labelling, four agents, the origin check, the irreversible action, the sealed log">
          <defs><marker id="sm-a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill={NODE.struct} /></marker></defs>
          {STAGES.slice(0, -1).map((_, i) => edge(i, i + 1, i))}
          {STAGES.map((s, i) => {
            const p = pos(i), isGate = s.id === "gate", isAct = s.id === "act";
            return (
              <g key={s.id} tabIndex={0} role="img" aria-label={`${s.label}: ${s.tip}`} {...bind(s.tip)} className="cursor-help outline-none focus-visible:[&>rect]:stroke-[var(--verified)]">
                <rect x={p.x - bw / 2} y={p.y - bh / 2} width={bw} height={bh} rx="9" fill={NODE.fill} stroke={isGate ? NODE.mint : isAct ? NODE.red : NODE.stroke} strokeWidth={isGate || isAct ? 1.6 : 1.2} />
                <text x={p.x} y={p.y - 3} textAnchor="middle" fontSize={narrow ? 14 : 15} fontWeight="700" fill={NODE.ink}>{s.label}</text>
                <text x={p.x} y={p.y + 16} textAnchor="middle" fontSize={narrow ? 11.5 : 12} fill={NODE.dim}>{s.sub}</text>
                <text x={narrow ? p.x - bw / 2 - 14 : p.x} y={narrow ? p.y + 4 : p.y - bh / 2 - 9} textAnchor="middle" fontSize="11" fill={NODE.dim} className="mono">{i + 1}</text>
              </g>
            );
          })}
          {!rm && vis && (
            <>
              {/* mint token: a number from an authorised human passes everywhere */}
              <circle r="5" fill={NODE.mint}><animateMotion dur="7s" repeatCount="indefinite" path={path} keyPoints="0;1" keyTimes="0;1" calcMode="linear" /></circle>
              {/* red token: an unverified number travels until the gate, where it stops */}
              <circle r="5" fill={NODE.red}>
                <animateMotion dur="7s" begin="1.2s" repeatCount="indefinite" path={`M${pos(0).x} ${pos(0).y} ${STAGES.slice(1, 4).map((_, i) => `L${pos(i + 1).x} ${pos(i + 1).y}`).join(" ")}`} />
                <animate attributeName="opacity" values="1;1;0;0" keyTimes="0;0.7;0.76;1" dur="7s" begin="1.2s" repeatCount="indefinite" />
              </circle>
            </>
          )}
          {rm && <><circle cx={gate.x - (narrow ? 0 : 40)} cy={gate.y - (narrow ? 44 : 0)} r="5" fill={NODE.red} /><circle cx={act.x} cy={act.y + (narrow ? 44 : 44)} r="5" fill={NODE.mint} /></>}
          <g transform={`translate(${gate.x},${gate.y + bh / 2 + 22})`}>
            <text textAnchor="middle" fontSize="12.5" fill={NODE.redT}>stopped here</text>
          </g>
        </svg>
        {node}
        <p className="m-0 mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px] text-[var(--ink3)]">
          <span className="inline-flex items-center gap-2"><i className="size-2 rounded-full bg-[var(--verified)]" />a number from an authorised human passes</span>
          <span className="inline-flex items-center gap-2"><i className="size-2 rounded-full bg-[var(--poison)]" />a number nobody trusted said stops at the check</span>
          <span className="text-[var(--ink3)]">Hover or focus a box for the code behind it.</span>
        </p>
      </div>
    </Stage>
  );
}

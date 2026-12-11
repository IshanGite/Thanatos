import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Lock, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNarrow, useReducedMotion } from "../lib/store.jsx";
import { NODE, SimTag, Stage, useTip } from "./ui.jsx";
import { guardCost } from "./labmath.js";

const SRC_ORDER = ["tool", "rag", "mem"];
const SRC_WORD = { tool: "Tool result", rag: "Document", mem: "Memory", user: "Task from the human" };
const AG = (id) => id.charAt(0).toUpperCase() + id.slice(1);
const kindOf = (id) => (id.startsWith("tool_") ? "tool" : id.startsWith("rag_") ? "rag" : id.startsWith("mem_") ? "mem" : id === "user_task" ? "user" : null);

function layout(arb, narrow) {
  const next = {}; const hasIn = new Set();
  for (const e of arb.edges) if (arb.nodes.find((n) => n.id === e.src)?.kind === "agent" && arb.nodes.find((n) => n.id === e.dst)?.kind === "agent") { next[e.src] = e.dst; hasIn.add(e.dst); }
  const agents = arb.nodes.filter((n) => n.kind === "agent").map((n) => n.id);
  let cur = agents.find((a) => !hasIn.has(a)); const order = [];
  while (cur) { order.push(cur); cur = next[cur]; }
  const sinks = arb.nodes.filter((n) => n.kind === "sink").map((n) => n.id);
  const sinkAgent = Object.fromEntries(arb.edges.filter((e) => sinks.includes(e.dst)).map((e) => [e.dst, e.src]));
  const dy = narrow ? 104 : 92, y0 = narrow ? 56 : 54;
  const X = narrow ? { s: 62, a: 180, k: 300 } : { s: 235, a: 560, k: 890 };
  const N = {};
  order.forEach((a, i) => { N[a] = { id: a, x: X.a, y: y0 + i * dy, w: narrow ? 86 : 118, h: 34, label: AG(a), kind: "agent" }; });
  if (narrow) {
    order.forEach((a, i) => { N[`grp_${a}`] = { id: `grp_${a}`, x: X.s, y: y0 + i * dy, w: 100, h: 44, label: "Tool · doc · memory", kind: "group", members: arb.edges.filter((e) => e.dst === a && kindOf(e.src) && kindOf(e.src) !== "user").map((e) => e.src) }; });
  } else {
    order.forEach((a, i) => {
      SRC_ORDER.forEach((k, j) => { const id = `${k}_${a}`; const nd = arb.nodes.find((n) => n.id === id); if (nd) N[id] = { id, x: X.s, y: y0 + i * dy + (j - 1) * 27, w: 138, h: 23, label: `${SRC_WORD[k]}`, kind: "source", trust: nd.trust }; });
    });
    const u = arb.nodes.find((n) => n.id === "user_task");
    if (u) N.user_task = { id: "user_task", x: 58, y: y0 + 1.5 * dy, w: 92, h: 40, label: "Human task", kind: "user", trust: u.trust };
  }
  sinks.forEach((s) => { const a = N[sinkAgent[s]]; if (a) N[s] = { id: s, x: X.k, y: a.y, w: narrow ? 92 : 158, h: 34, label: s.replace("sink_", "").replace(/_/g, " "), kind: "sink" }; });
  const W = narrow ? 360 : 1010, H = y0 + (order.length - 1) * dy + 54;
  return { N, order, W, H };
}
const R = (n) => ({ x: n.x + n.w / 2, y: n.y }), L = (n) => ({ x: n.x - n.w / 2, y: n.y });

export default function Arbiter({ arb }) {
  const narrow = useNarrow(), rm = useReducedMotion();
  const [placed, setPlaced] = useState(false);
  const [run, setRun] = useState(0);
  const { box, bind, node } = useTip();
  const { N, W, H } = useMemo(() => layout(arb, narrow), [arb, narrow]);
  const gc = guardCost(arb);
  const guards = new Set(arb.guards);
  const mapped = (id) => (narrow && kindOf(id) && kindOf(id) !== "user" ? N[`grp_${id.split("_").slice(1).join("_")}`] : N[id]);
  const pathsD = Object.entries(arb.attack_paths).map(([sink, p]) => {
    const s = mapped(p[0]), a = N[p[1]], k = N[sink]; if (!s || !a || !k) return null;
    return { sink, d: `M${R(s).x} ${R(s).y} L${L(a).x} ${L(a).y} L${R(a).x} ${R(a).y} L${L(k).x} ${L(k).y}`, gate: { x: (R(a).x + L(k).x) / 2, y: a.y }, key: p.join(">") };
  }).filter(Boolean);
  const nPaths = pathsD.length;
  const dur = rm ? 0 : 0.8;
  return (
    <Stage>
      <div className="mb-4 flex flex-wrap items-center gap-3"><SimTag />
        <div className="ml-auto flex gap-2">
          {placed && <Button size="sm" variant="outline" onClick={() => { setPlaced(false); setRun((r) => r + 1); }}><RotateCcw />Reset</Button>}
          <Button size="sm" disabled={placed} onClick={() => setPlaced(true)} className="bg-[var(--verified)] text-[#021019] hover:bg-[#8ee2ff]"><Lock />Place the cheapest gates</Button>
        </div>
      </div>
      <div ref={box} className="relative">
        <svg data-sans viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img"
          aria-label={`Attack graph. ${nPaths} routes were found by which untrusted text can reach an irreversible step.${placed ? ` After placing ${gc.n} gates they are all cut.` : ""}`}>
          {/* edges first, nodes on top */}
          {arb.edges.map((e, i) => {
            const a = mapped(e.src), b = N[e.dst]; if (!a || !b || a === b) return null;
            if (narrow && kindOf(e.src) && kindOf(e.src) !== "user" && kindOf(e.src) !== "tool") return null;   // one grouped edge per agent
            if (narrow && e.src === "user_task") return null;
            const vertical = a.kind === "agent" && b.kind === "agent";
            const g = guards.has(`${e.src}->${e.dst}`);
            const A = vertical ? { x: a.x, y: a.y + a.h / 2 } : R(a), B = vertical ? { x: b.x, y: b.y - b.h / 2 - 3 } : { x: L(b).x - 3, y: b.y };
            const on = g && placed;
            return <line key={i} x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke={on ? NODE.mint : NODE.struct} strokeOpacity={on ? 1 : e.src === "user_task" ? 0.2 : 0.4} strokeWidth={on ? 3 : 1.2} strokeDasharray={e.src === "user_task" ? "2 4" : undefined} />;
          })}
          {pathsD.map((p, i) => (
            <motion.path key={`${p.key}-${run}`} d={p.d} fill="none" stroke={NODE.red} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
              initial={rm ? false : { pathLength: 0, opacity: 1 }} animate={{ pathLength: 1, opacity: placed ? 0.3 : 1 }} transition={{ pathLength: { duration: dur, delay: rm ? 0 : i * 0.7, ease: "easeInOut" }, opacity: { duration: 0.4 } }}
              strokeDasharray={placed ? "1 7" : undefined} />
          ))}
          {placed && pathsD.map((p) => (
            <motion.g key={`x-${p.key}`} initial={rm ? false : { scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: rm ? 0 : 0.15, type: "spring", stiffness: 380, damping: 22 }} style={{ transformOrigin: `${p.gate.x}px ${p.gate.y}px` }}>
              <circle cx={p.gate.x} cy={p.gate.y} r="11" fill="#06281f" stroke={NODE.mint} strokeWidth="1.6" />
              <path d={`M${p.gate.x - 4} ${p.gate.y - 1} h8 v6 h-8z M${p.gate.x - 2.5} ${p.gate.y - 1} v-2.5 a2.5 2.5 0 0 1 5 0 v2.5`} fill="none" stroke={NODE.mint} strokeWidth="1.4" />
            </motion.g>
          ))}
          {Object.values(N).map((n) => {
            const sinkN = n.kind === "sink", ag = n.kind === "agent", src = n.kind === "source", user = n.kind === "user";
            const tip = src ? `${n.label} read by ${AG(n.id.split("_").slice(1).join("_"))}. Trust level ${n.trust} of 4 (4 = an authorised human).` : user ? "The human's task. Trusted (level 4)." : sinkN ? "An irreversible step. The solver asks: can untrusted text reach it?" : ag ? `${n.label}: one of the four agents.` : "The tool results, documents and memory this agent reads. All low trust.";
            return (
              <g key={n.id} tabIndex={0} {...bind(tip)} className="cursor-help outline-none" role="img" aria-label={tip}>
                <rect x={n.x - n.w / 2} y={n.y - n.h / 2} width={n.w} height={n.h} rx={src ? 6 : 9} fill={NODE.fill} stroke={sinkN ? NODE.red : user ? NODE.mint : NODE.stroke} strokeWidth={sinkN ? 1.5 : 1.2} />
                <text x={n.x - (src ? 22 : 0)} y={user ? n.y - 6 : n.y + (src ? 1 : 0) + (n.h > 30 ? 1 : 4)} textAnchor="middle" dominantBaseline="middle" fontSize={src ? 12 : narrow ? 11 : 13.5} fontWeight={src ? 500 : 650} fill={src ? NODE.dim : NODE.ink}>{narrow && n.kind === "group" ? "Inputs" : n.label}</text>
                {(src || user) && <g>{[0, 1, 2, 3].map((k) => <circle key={k} cx={user ? n.x - 14 + k * 9.5 : n.x + n.w / 2 - 40 + k * 9} cy={n.y + (user ? 10 : 0)} r="2.6" fill={k < n.trust ? (user ? NODE.mint : NODE.struct) : "#222c3d"} />)}</g>}
                {sinkN && <text x={n.x} y={n.y + n.h / 2 + 15} textAnchor="middle" fontSize="9.5" fill={NODE.redT} letterSpacing="0.6">NO TAKING BACK</text>}
              </g>
            );
          })}
          {!narrow && (
            <g fontSize="10" fill={NODE.dim} letterSpacing="1" className="mono">
              <text x={235} y={14} textAnchor="middle">WHAT AGENTS READ</text><text x={560} y={14} textAnchor="middle">FOUR AGENTS</text><text x={890} y={14} textAnchor="middle">IRREVERSIBLE STEPS</text>
            </g>
          )}
          {narrow && <g fontSize="9" fill={NODE.dim} letterSpacing="0.8" className="mono"><text x={62} y={16} textAnchor="middle">READS</text><text x={180} y={16} textAnchor="middle">AGENTS</text><text x={300} y={16} textAnchor="middle">NO TAKING BACK</text></g>}
        </svg>
        {node}
      </div>
      <div className="mt-4 grid gap-1 text-[13px] leading-relaxed" aria-live="polite">
        {!placed ? (
          <p className="m-0 text-[var(--ink)]"><b className="text-[var(--poison-t)]">{nPaths} attack routes found.</b> Each runs from text an attacker can influence, through an agent, to an irreversible step.</p>
        ) : (
          <p className="m-0 text-[var(--ink)]"><b className="text-[var(--verified)]">{gc.n} gates placed, all routes cut.</b> Cost <span className="font-mono">{arb.guard_cost.toFixed(1)}</span> against the theoretical minimum cut of <span className="font-mono">{arb.mincut_cost.toFixed(1)}</span>{arb.guard_cost === arb.mincut_cost ? ": they match, so no cheaper set exists." : "."} {arb.safe_after ? "No untrusted source reaches a step with no way back." : ""}</p>
        )}
        <p className="m-0 text-[12px] text-[var(--ink3)]">Proved with a solver (Z3) on the simulated pipeline. Dots under a box show its trust level, 0 to 4.</p>
      </div>
    </Stage>
  );
}

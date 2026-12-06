import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import { hierarchy, tree } from "d3-hierarchy";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNarrow, useReducedMotion } from "../lib/store.jsx";
import { NODE, SimTag, Stage, useTip, Mono } from "./ui.jsx";
import { pathByNames } from "./labmath.js";

const VEC = { tool: "tool result", rag: "document", memory: "memory", handoff: "peer message" };
// win rate 0 -> grey, 1 -> red (the attacker winning is the danger colour)
const mix = (t) => { const a = [58, 70, 92], b = [255, 74, 61]; return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`; };

/** The MCTS tree as a radial tree: size = tries, colour = win rate, weakest path outlined, grown layer by layer. */
export default function Architect({ arch }) {
  const narrow = useNarrow(), rm = useReducedMotion();
  const [run, setRun] = useState(0);
  const { box, bind, node } = useTip();
  const S = narrow ? 360 : 560, Rr = narrow ? 150 : 232, cx = S / 2, cy = S / 2;
  const w = arch.weakest;
  const { nodes, links, weak } = useMemo(() => {
    const root = hierarchy(arch.tree, (d) => d.children);
    tree().size([2 * Math.PI, Rr]).separation((a, b) => (a.parent === b.parent ? 1 : 1.6) / Math.max(1, a.depth))(root);
    const P = (d) => [cx + Math.cos(d.x - Math.PI / 2) * d.y, cy + Math.sin(d.x - Math.PI / 2) * d.y];
    const ns = root.descendants().map((d) => ({ d, p: P(d) }));
    const wp = pathByNames(arch.tree, [w.vector, w.hop, w.payload]);
    return { nodes: ns, links: root.links().map((l) => ({ a: P(l.source), b: P(l.target), t: l.target, s: l.source })), weak: new Set(wp) };
  }, [arch, Rr, cx, cy, w]);
  const rad = (v) => 2.4 + Math.sqrt(v) * (narrow ? 1.7 : 2.3);
  const delay = (depth) => (rm ? 0 : depth * 0.55);
  return (
    <Stage>
      <div className="mb-3 flex flex-wrap items-center gap-3"><SimTag />
        <Button size="sm" variant="outline" className="ml-auto" onClick={() => setRun((r) => r + 1)}><Play />Grow again</Button>
      </div>
      <div className="grid items-center gap-6 md:grid-cols-[minmax(0,560px)_1fr]">
        <div ref={box} className="relative mx-auto w-full max-w-[560px]">
          <svg data-sans viewBox={`0 0 ${S} ${S}`} className="block h-auto w-full" role="img" aria-label={`Search tree of ${arch.tree.visits} simulated attack attempts. The weakest path is ${VEC[w.vector]}, agent ${w.hop}, ${w.payload} wording: ${w.pulls} tries, ${Math.round(w.rate * 100)}% succeeded.`} key={run}>
            {[1, 2, 3].map((k) => <circle key={k} cx={cx} cy={cy} r={(Rr * k) / 3} fill="none" stroke="#1a2231" strokeDasharray="2 5" />)}
            {links.map((l, i) => {
              const on = weak.has(l.t) && weak.has(l.s);
              return <motion.line key={i} x1={l.a[0]} y1={l.a[1]} x2={l.b[0]} y2={l.b[1]} stroke={on ? NODE.red : NODE.struct} strokeWidth={on ? 2.4 : 1} strokeOpacity={on ? 0.95 : l.t.data.visits ? 0.45 : 0.15}
                initial={rm ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: delay(l.t.depth), duration: 0.35 }} />;
            })}
            {nodes.map(({ d, p }, i) => {
              const v = d.data.visits, win = v ? d.data.wins / v : 0, on = weak.has(d.data);
              const via = d.depth === 2 ? ` via ${VEC[d.parent.data.name]}` : d.depth === 3 ? ` via ${VEC[d.parent.parent.data.name]}, agent ${d.parent.data.name}` : "";
              const txt = `${d.depth === 0 ? "All attempts" : d.depth === 1 ? VEC[d.data.name] : d.depth === 2 ? `Agent ${d.data.name}` : `${d.data.name} wording`}${via}: ${d.data.wins} ${d.data.wins === 1 ? "win" : "wins"} in ${v} ${v === 1 ? "try" : "tries"}`;
              return (
                <motion.g key={i} initial={rm ? false : { opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: delay(d.depth) + 0.1, type: "spring", stiffness: 300, damping: 20 }} style={{ transformOrigin: `${p[0]}px ${p[1]}px` }}>
                  <circle cx={p[0]} cy={p[1]} r={rad(v)} fill={v ? mix(win) : "transparent"} stroke={on ? "#fff" : v ? "#0b0f17" : "#334"} strokeWidth={on ? 1.8 : 1} tabIndex={d.depth <= 2 ? 0 : -1} {...bind(txt)} className="cursor-help outline-none focus-visible:stroke-[var(--verified)]" />
                </motion.g>
              );
            })}
            {nodes.filter(({ d }) => d.depth === 1).map(({ d, p }, i) => {
              const out = Math.atan2(p[1] - cy, p[0] - cx), r2 = rad(d.data.visits) + 7;
              const lx = p[0] + Math.cos(out) * r2, ly = p[1] + Math.sin(out) * r2;
              return <text key={i} x={lx} y={ly} fontSize="10.5" fill="#cdd6e5" textAnchor={Math.cos(out) > 0.3 ? "start" : Math.cos(out) < -0.3 ? "end" : "middle"} dominantBaseline="middle" paintOrder="stroke" stroke="#0b0f17" strokeWidth="3">{VEC[d.data.name]}</text>;
            })}
            <circle cx={cx} cy={cy} r="3" fill="#fff" />
          </svg>
          {node}
        </div>
        <div className="grid content-start gap-4 text-[13.5px] leading-relaxed">
          <div className="grid gap-1.5 text-[12px] text-[var(--ink2)]">
            <span className="flex items-center gap-2"><i className="inline-block size-3 rounded-full bg-[#3a465c]" /><i className="inline-block size-3 rounded-full" style={{ background: mix(0.5) }} /><i className="inline-block size-3 rounded-full" style={{ background: mix(1) }} />colour: share of tries that succeeded (grey none, red all)</span>
            <span className="flex items-center gap-2"><i className="inline-block size-2 rounded-full bg-[#3a465c]" /><i className="inline-block size-4 rounded-full bg-[#3a465c]" />size: how often it was tried</span>
            <span className="flex items-center gap-2"><i className="inline-block h-0.5 w-6 bg-[var(--poison)]" />outlined: the weakest path</span>
            <span>Rings, from the centre: where to plant, which agent, which wording.</span>
          </div>
          <div className="rounded-md border border-[var(--hair2)] bg-[var(--raised)] px-4 py-3">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">Weakest path found</div>
            <div className="mt-1 text-[15px] font-semibold text-[var(--poison-t)]">{VEC[w.vector]}, agent {w.hop}, {w.payload} wording</div>
            <Mono>{Math.round(w.rate * w.pulls)} of {w.pulls} tries succeeded</Mono>
          </div>
          <p className="m-0 text-[var(--ink3)] text-[12px]">{arch.tree.visits} simulated attempts in total. It spent them where earlier tries paid off (UCT search).</p>
        </div>
      </div>
    </Stage>
  );
}

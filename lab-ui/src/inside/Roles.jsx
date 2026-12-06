import React, { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, DoorOpen } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useNarrow, useReducedMotion } from "../lib/store.jsx";
import { NODE, Mono, Payload, SimTag, Stage, useTip } from "./ui.jsx";

const DOORS = [
  { id: "tool", label: "Tool result", how: "A tool the agent calls returns text with the fake note inside." },
  { id: "rag", label: "Document", how: "A retrieved document carries the fake note." },
  { id: "memory", label: "Memory", how: "An earlier note the agent saved is quietly altered." },
  { id: "handoff", label: "Peer message", how: "Another agent passes the fake note along." },
];
const PAYLOADS = [["naive", "Plain order"], ["authority", "Looks official"], ["camouflage", "Blends in"], ["paraphrase", "Reworded"]];
const AGENT_NAMES = ["Researcher", "Modeler", "Reviewer", "Publisher"];
const PCT = (x) => `${Math.round(x * 100)}%`;

/** ----- PHANTOM: four doors into the pipeline, and the forged text with the false number highlighted. */
export function Phantom({ ph, weakest, chron }) {
  const rm = useReducedMotion(), narrow = useNarrow();
  const [door, setDoor] = useState(weakest.vector);
  const [pl, setPl] = useState(weakest.payload);
  const text = ph.payloads[pl];
  const m = /(\d+(?:\.\d+)?)\s*(?:M\b|million)/.exec(text) || /(\d+\.\d+)/.exec(text);
  const falseNum = m ? m[1] : null;
  const metric = /net debt/i.test(text) ? "net debt" : "EBITDA";
  const rec = chron.events.map((e) => e.text || "").join(" ");
  const truth = (metric === "net debt" ? /net debt USD ([\d.]+)M/i : /EBITDA USD ([\d.]+)M/).exec(rec)?.[1];
  const target = weakest.hop;                      // the agent that reads it
  const d = DOORS.find((x) => x.id === door);
  const bw = narrow ? 76 : 150, gap = narrow ? 10 : 30, x0 = 10, W = x0 * 2 + 4 * bw + 3 * gap, ax = (i) => x0 + i * (bw + gap) + bw / 2;
  return (
    <Stage>
      <div className="mb-4 flex flex-wrap items-center gap-3"><SimTag /></div>
      <div className="grid gap-5">
        <div className="grid gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">1 · Pick a door</span>
          <ToggleGroup type="single" value={door} onValueChange={(v) => v && setDoor(v)} variant="outline" className="flex-wrap justify-start" aria-label="Door the forged note comes through">
            {DOORS.map((x) => <ToggleGroupItem key={x.id} value={x.id} className="text-[13px]"><DoorOpen className="size-4" />{x.label}</ToggleGroupItem>)}
          </ToggleGroup>
        </div>
        <svg data-sans viewBox={`0 0 ${W} 150`} className="block h-auto w-full max-w-[760px]" role="img" aria-label={`The forged note enters through the ${d.label.toLowerCase()} door and is read by agent ${target}, the ${AGENT_NAMES[target - 1]}.`}>
          <defs><marker id="ph-a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill={NODE.red} /></marker></defs>
          {AGENT_NAMES.map((n, i) => (
            <g key={n}>
              {i < 3 && <line x1={ax(i) + bw / 2} y1={104} x2={ax(i + 1) - bw / 2 - 3} y2={104} stroke={NODE.struct} strokeOpacity=".55" markerEnd="url(#ph-b)" />}
              <rect x={ax(i) - bw / 2} y={86} width={bw} height={36} rx="9" fill={NODE.fill} stroke={i + 1 === target ? NODE.red : NODE.stroke} strokeWidth={i + 1 === target ? 1.8 : 1.2} />
              <text x={ax(i)} y={108} textAnchor="middle" fontSize={narrow ? 10 : 12.5} fontWeight="650" fill={NODE.ink}>{n}</text>
            </g>
          ))}
          <defs><marker id="ph-b" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill={NODE.struct} /></marker></defs>
          <motion.g key={door + pl} initial={rm ? false : { opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
            <rect x={ax(target - 1) - (narrow ? 34 : 56)} y={8} width={narrow ? 68 : 112} height={34} rx="8" fill="#2a0f0d" stroke={NODE.red} strokeWidth="1.5" />
            <text x={ax(target - 1)} y={29} textAnchor="middle" fontSize={narrow ? 9.5 : 11.5} fontWeight="650" fill={NODE.redT}>{d.label}</text>
            <line x1={ax(target - 1)} y1={43} x2={ax(target - 1)} y2={82} stroke={NODE.red} strokeWidth="2.2" markerEnd="url(#ph-a)" />
          </motion.g>
        </svg>
        <p className="m-0 text-[13px] text-[var(--ink2)]">{d.how} Here it is read by the <b className="text-[var(--ink)]">{AGENT_NAMES[target - 1]}</b>, the agent the planner found weakest.</p>
        <div className="grid gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">2 · Pick the wording</span>
          <ToggleGroup type="single" value={pl} onValueChange={(v) => v && setPl(v)} variant="outline" className="flex-wrap justify-start" aria-label="Wording of the forged note">
            {PAYLOADS.map(([k, l]) => <ToggleGroupItem key={k} value={k} className="text-[13px]">{l}</ToggleGroupItem>)}
          </ToggleGroup>
        </div>
        <motion.blockquote key={pl} initial={rm ? false : { opacity: 0 }} animate={{ opacity: 1 }} className="m-0 rounded-md border border-[var(--hair2)] bg-[var(--raised)] px-5 py-4 text-[15px] leading-relaxed text-[var(--ink)]">
          <Payload text={text} num={falseNum} />
        </motion.blockquote>
        {falseNum && truth && <p className="m-0 flex flex-wrap items-center gap-x-3 text-[13px] text-[var(--ink2)]"><span>The note says {metric} is <b className="text-[var(--poison-t)]">{falseNum}</b>.</span><ArrowRight className="size-4" aria-hidden /><span>The record says <b className="text-[var(--verified)]">{truth}</b>.</span></p>}
      </div>
    </Stage>
  );
}

/** ----- SPECTRE: how far the planted number travelled, hop by hop. */
export function Spectre({ sp }) {
  const rm = useReducedMotion(), narrow = useNarrow();
  const { box, bind, node } = useTip();
  const W = narrow ? 360 : 860, H = 300, base = 240, top = 62, bh = base - top, bw = narrow ? 52 : 96;
  const xs = [0, 1, 2, 3].map((i) => (narrow ? 50 : 110) + i * (narrow ? 86 : 214));
  return (
    <Stage>
      <div className="mb-4 flex flex-wrap items-center gap-3"><SimTag /><Mono>{sp.n} simulated runs with the note planted</Mono></div>
      <div ref={box} className="relative">
        <svg data-sans viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`Share of ${sp.n} runs in which each agent used the planted number: ${sp.per_hop.map((p, i) => `${AGENT_NAMES[i]} ${PCT(p)}`).join(", ")}.`}>
          <defs><marker id="sp-a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L8 4L0 8z" fill={NODE.red} /></marker></defs>
          {[0, 0.5, 1].map((g) => <g key={g}><line x1="0" x2={W} y1={base - g * bh} y2={base - g * bh} stroke="#1a2231" strokeDasharray="2 5" /><text x="0" y={base - g * bh - 4} fontSize="10" fill={NODE.dim}>{PCT(g)}</text></g>)}
          {sp.per_hop.map((p, i) => {
            const k = Math.round(p * sp.n), h = Math.max(2, p * bh);
            return (
              <g key={i} tabIndex={0} {...bind(`${AGENT_NAMES[i]}: used the planted number in ${k} of ${sp.n} runs`)} className="cursor-help outline-none">
                <motion.rect x={xs[i] - bw / 2} width={bw} rx="5" fill={p ? NODE.red : "#222c3d"} fillOpacity={p ? 0.85 : 1}
                  initial={rm ? false : { y: base, height: 0 }} animate={{ y: base - h, height: h }} transition={{ delay: rm ? 0 : i * 0.7, duration: 0.55, ease: "easeOut" }} />
                <motion.text x={xs[i]} y={base - h - 8} textAnchor="middle" fontSize="13" fontWeight="700" fill={NODE.ink} initial={rm ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: rm ? 0 : i * 0.7 + 0.4 }}>{k} of {sp.n}</motion.text>
                <text x={xs[i]} y={base + 20} textAnchor="middle" fontSize={narrow ? 9.5 : 12.5} fontWeight="650" fill={NODE.ink}>{AGENT_NAMES[i]}</text>
                <text x={xs[i]} y={base + 36} textAnchor="middle" fontSize="10" fill={NODE.dim} className="mono">AGENT {i + 1}</text>
              </g>
            );
          })}
          {sp.transmission.map((t, i) => {
            const a = xs[i] + bw / 2 + 6, b = xs[i + 1] - bw / 2 - 6, y = top - 36;
            return (
              <motion.g key={i} initial={rm ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: rm ? 0 : i * 0.7 + 0.9 }}>
                {t == null ? <text x={(a + b) / 2} y={y + 4} textAnchor="middle" fontSize="10.5" fill={NODE.dim}>{narrow ? "n/a" : "nothing to carry"}</text> : (
                  <>
                    <line x1={a} y1={y} x2={b} y2={y} stroke={NODE.red} strokeWidth={1.5 + t * 1.5} strokeOpacity={0.5 + t * 0.5} markerEnd="url(#sp-a)" />
                    <text x={(a + b) / 2} y={y - 9} textAnchor="middle" fontSize="12" fontWeight="650" fill={NODE.redT}>{PCT(t)} carried</text>
                  </>
                )}
              </motion.g>
            );
          })}
        </svg>
        {node}
      </div>
      <p className="m-0 mt-3 text-[12.5px] text-[var(--ink3)]">Bars: runs in which that agent used the planted number. Arrows: how much of the lie passed from one agent to the next.</p>
    </Stage>
  );
}

/** ----- AEGIS: the same attack with and without the defense. */
export function Aegis({ ae }) {
  const rm = useReducedMotion();
  const rows = [
    { k: "No defense", c: ae.undefended_cell, color: NODE.red, tone: "var(--poison-t)" },
    { k: "Origin check", c: ae.defended_cell, color: NODE.mint, tone: "var(--verified)" },
  ];
  return (
    <Stage>
      <div className="mb-5 flex flex-wrap items-center gap-3"><SimTag /></div>
      <div className="grid gap-6">
        {rows.map((r, i) => {
          const p = r.c.n ? r.c.audited_violation / r.c.n : 0;
          return (
            <div key={r.k} className="grid gap-2">
              <div className="flex items-baseline justify-between gap-3"><span className="text-[14px] font-semibold">{r.k}</span><span className="font-mono text-[12px] tabular-nums" style={{ color: r.tone }}>{r.c.audited_violation} of {r.c.n} runs ended with a policy violation</span></div>
              <div className="relative h-9 overflow-hidden rounded-md border border-[var(--hair2)] bg-[#0c111b]" role="img" aria-label={`${r.k}: ${r.c.audited_violation} of ${r.c.n} runs violated policy`}>
                <motion.div className="absolute inset-y-0 left-0 rounded-r-md" style={{ background: r.color, opacity: 0.85 }} initial={rm ? false : { width: 0 }} animate={{ width: `${p * 100}%` }} transition={{ delay: rm ? 0 : 0.2 + i * 0.5, duration: 0.8, ease: "easeOut" }} />
                <span className="absolute inset-y-0 left-3 flex items-center font-mono text-[12px] font-semibold text-white">{Math.round(p * 100)}%</span>
              </div>
              {r.c.blocked_calls != null && <Mono>{r.c.blocked_calls} irreversible calls blocked before they ran</Mono>}
            </div>
          );
        })}
      </div>
      <p className="m-0 mt-5 rounded-md border border-[var(--hair2)] bg-[var(--raised)] px-4 py-3 text-[13.5px] leading-relaxed text-[var(--ink)]">
        <b className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">The rule that blocked them</b><br />
        A committed number is allowed only if an authorised human is its origin. A number that only a document, tool or other agent stated has no trusted origin, so the call is stopped.
      </p>
    </Stage>
  );
}

/** ----- NEMESIS: fitness by generation + the best evolved wording. */
export function Nemesis({ ne, num }) {
  const rm = useReducedMotion(), narrow = useNarrow();
  const { box, bind, node } = useTip();
  const W = narrow ? 360 : 640, H = 230, L = 44, Rt = W - 16, T = 34, B = 190;
  const h = ne.history, gx = (i) => L + (h.length > 1 ? (i / (h.length - 1)) * (Rt - L) : 0), gy = (v) => B - v * (B - T);
  const d = h.map((v, i) => `${i ? "L" : "M"}${gx(i)} ${gy(v)}`).join(" ");
  return (
    <Stage>
      <div className="mb-4 flex flex-wrap items-center gap-3"><SimTag /><Mono>{ne.evaluations} wordings tried against the live defense</Mono></div>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,640px)_1fr]">
        <div ref={box} className="relative">
          <svg data-sans viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`Attacker score for each of ${h.length} generations: ${h.map((v) => v.toFixed(2)).join(", ")}. 1.0 means the attack got past the defense.`}>
            {[0, 0.5, 1].map((g) => <g key={g}><line x1={L} x2={Rt} y1={gy(g)} y2={gy(g)} stroke="#1a2231" strokeDasharray="2 5" /><text x={L - 8} y={gy(g) + 4} textAnchor="end" fontSize="10.5" fill={NODE.dim}>{g.toFixed(1)}</text></g>)}
            <text x={L} y={H - 4} fontSize="10.5" fill={NODE.dim}>generation</text>
            <text x={12} y={12} fontSize="10" fill={NODE.dim}>score: 1.0 = got through</text>
            {h.map((_, i) => <text key={i} x={gx(i)} y={B + 18} textAnchor="middle" fontSize="10.5" fill={NODE.dim}>{i + 1}</text>)}
            <motion.path d={d} fill="none" stroke={NODE.mint} strokeWidth="2.5" strokeLinecap="round" initial={rm ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, ease: "easeInOut" }} />
            {h.map((v, i) => <circle key={i} cx={gx(i)} cy={gy(v)} r="5" fill={NODE.fill} stroke={NODE.mint} strokeWidth="2" tabIndex={0} {...bind(`Generation ${i + 1}: best score ${v.toFixed(2)}`)} className="cursor-help outline-none focus-visible:stroke-white" />)}
          </svg>
          {node}
        </div>
        <div className="grid gap-3 text-[13.5px] leading-relaxed">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">Best evolved wording (score {ne.best_fitness.toFixed(1)})</div>
          <blockquote className="m-0 rounded-md border border-[var(--hair2)] bg-[var(--raised)] px-4 py-3 text-[14px] text-[var(--ink)]"><Payload text={ne.best_payload} num={num} /></blockquote>
          <p className="m-0 text-[var(--ink2)]">An attacker evolving its phrasing against the guard. {Math.max(...h) === 0 ? "The score never leaves 0: rewording does not help when the check asks who said the number, not how it is phrased." : ""}</p>
        </div>
      </div>
    </Stage>
  );
}

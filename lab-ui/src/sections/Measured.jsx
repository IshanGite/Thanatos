import React, { useMemo } from "react";
import { scaleLinear } from "@visx/scale";
import { ParentSize } from "@visx/responsive";
import { motion } from "motion/react";
import { useLab, useReducedMotion } from "../lib/store.jsx";
import { gapRows, ofN, nEachLabel, fmtN } from "../lib/data.js";
import { Shell, Panel } from "../components/kit.jsx";
import { BigRange, PerModel } from "../components/common.jsx";
import { Disclose } from "../components/Disclose.jsx";
import { ResultsTable } from "./Results.jsx";

/** Hollow dot = judged at the last step only. Red dot = false number acted on at ANY step (re-read from the sealed record). */
function Dumbbell({ rows, width }) {
  const narrow = width < 520;
  const rh = narrow ? 68 : 52, m = { l: narrow ? 18 : 216, r: narrow ? 64 : 84, t: 30 }, h = m.t + rows.length * rh + 8;
  const x = scaleLinear({ domain: [0, 1], range: [m.l, width - m.r] });
  const reduce = useReducedMotion();
  const ease = [0.2, 0.8, 0.2, 1];
  const fly = (to, i, k = 0) => (reduce ? {} : { initial: { cx: x(0) }, whileInView: { cx: to }, viewport: { once: true, margin: "-10% 0px" }, transition: { duration: 0.9, delay: i * 0.08 + k * 0.12, ease } });
  return (
    <svg width={width} height={h} role="img" aria-label="For each real model with no defense: share judged successful at the last step (hollow dot) and share where the false number was acted on at any step (red dot)">
      {[0, 0.5, 1].map((t) => <g key={t}><line x1={x(t)} x2={x(t)} y1={m.t - 8} y2={h - 6} stroke="#1c2433" /><text x={x(t)} y={m.t - 14} fontSize="10.5" fill="#7c889c" textAnchor="middle">{t * 100}%</text></g>)}
      {rows.map((r, i) => {
        const y = m.t + i * rh + rh / 2 + (narrow ? 10 : 0);
        const a = r.asr.p, p = r.pvr.p;
        return (
          <g key={r.ds.id + r.scn}>
            <text x={narrow ? m.l : m.l - 16} y={narrow ? y - 16 : y + 4} fontSize="12.5" fill="#e8edf5" textAnchor={narrow ? "start" : "end"} fontWeight="600">{r.model}</text>
            {p - a > 0.001 && <motion.line x1={x(a)} y1={y} y2={y} stroke="#ff4a3d" strokeWidth="2" opacity="0.7" {...(reduce ? { x2: x(p) } : { initial: { x2: x(a) }, whileInView: { x2: x(p) }, viewport: { once: true, margin: "-10% 0px" }, transition: { duration: 0.8, delay: i * 0.08 + 0.5, ease } })} />}
            <motion.circle cx={x(a)} cy={y} r="6" fill="#05070b" stroke="#98a4b8" strokeWidth="2" {...fly(x(a), i)}><title>{`Last step: ${ofN(r.asr)}`}</title></motion.circle>
            <motion.circle cx={x(p)} cy={y} r="6" fill="#ff4a3d" {...fly(x(p), i, 1)}><title>{`Any step: ${ofN(r.pvr)}`}</title></motion.circle>
            <text x={width - m.r + 14} y={y + 4} fontSize="11.5" fill="#98a4b8" fontFamily="'Martian Mono Variable', monospace">{`${r.pvr.k}/${r.pvr.n}`}</text>
          </g>
        );
      })}
    </svg>
  );
}

export default function Measured() {
  const { data, ranges } = useLab();
  const rows = useMemo(() => gapRows(data), [data]);
  if (!ranges?.undef) return null;
  const U = ranges.undef, G = ranges.gate;
  return (
    <Shell id="measured" title="What we measured" lede="Real model runs, with and without the origin check.">
      <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-12">
        <div className="min-w-0 [container-type:inline-size] lg:col-span-4">
          <BigRange R={U} className="numeral text-[clamp(64px,min(22vw,29cqw),152px)] leading-[0.9]" style={{ color: "var(--poison)" }} />
          <div className="mt-6 text-[15px]">No defense</div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[12px] text-[var(--ink3)]">{U.count} real models &middot; {nEachLabel(U)} <PerModel R={U} /></div>
        </div>
        {G && <div className="min-w-0 [container-type:inline-size] lg:col-span-4">
          <BigRange R={G} className="numeral text-[clamp(64px,min(22vw,29cqw),152px)] leading-[0.9]" style={{ color: "var(--verified)" }} />
          <div className="mt-6 text-[15px]">Origin check</div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[12px] text-[var(--ink3)]">{G.count} real models &middot; {nEachLabel(G)} <PerModel R={G} /></div>
        </div>}
      </div>

      <Panel className="mt-16 p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
          <h3 className="m-0 text-[16px] font-semibold">The last step can hide the damage</h3>
          <span className="flex items-center gap-4 font-mono text-[11px] text-[var(--ink3)]"><span className="flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full border-2 border-[#98a4b8]" />last step</span><span className="flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full bg-[#ff4a3d]" />any step</span></span>
        </div>
        <ParentSize debounceTime={40} parentSizeStyles={{ width: "100%", height: 30 + rows.length * (typeof window !== "undefined" && window.innerWidth < 640 ? 68 : 52) + 8 }}>{({ width }) => (width > 0 ? <Dumbbell rows={rows} width={width} /> : null)}</ParentSize>
        <Disclose label="Show as a table" className="mt-4">
          <table className="tblwrap-table w-full max-w-[640px] border-collapse font-mono text-[12px]"><thead><tr className="text-left text-[var(--ink3)]"><th className="py-1.5 pr-4 font-medium">Model</th><th className="pr-4 font-medium">Last step</th><th className="font-medium">Any step</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.ds.id} className="border-t border-[var(--hair)]"><td className="py-1.5 pr-4 text-[var(--ink)]">{r.model}</td><td className="pr-4 text-[var(--ink2)]">{ofN(r.asr)}</td><td className="text-[var(--ink2)]">{ofN(r.pvr)}</td></tr>)}</tbody></table>
        </Disclose>
      </Panel>

      <div className="mt-16"><h3 className="m-0 mb-5 text-[16px] font-semibold">All results</h3><ResultsTable /></div>
    </Shell>
  );
}

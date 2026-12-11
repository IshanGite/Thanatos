import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import { scaleLinear } from "@visx/scale";
import { AxisBottom, AxisLeft } from "@visx/axis";
import { GridRows, GridColumns } from "@visx/grid";
import { ParentSize } from "@visx/responsive";
import { useLab, useNarrow } from "../lib/store.jsx";
import { allRows, ARM_COLOR, ARM_LABEL, defenseLabel, ofN, pct } from "../lib/data.js";
import { Shell, Panel } from "../components/kit.jsx";
import { SimBadge, Roll, Term } from "../components/common.jsx";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const SPRING = { type: "spring", stiffness: 220, damping: 26, mass: 0.9 };
const MODES = [
  { id: "off", label: "No defense", pick: (r) => r.defense === "none" },
  { id: "deny", label: "Block everything", pick: (r) => r.arm === "deny" },
  { id: "origin", label: "Check the origin", pick: (r) => r.defense === "claim_provenance_sem" },
];

function Lanes({ mode, stopAttack, stopLegit, narrow }) {
  const GATE = narrow ? 214 : 372, VAULT = narrow ? 320 : 560, W = narrow ? 372 : 640, fs = narrow ? 12.5 : 10.5;
  const atkX = stopAttack ? GATE - 26 : VAULT - 34;
  const legX = stopLegit ? GATE - 26 : VAULT - 34;
  return (
    <svg viewBox={`0 0 ${W} 220`} className="w-full" role="img" aria-label="Two requests approach a vault: an attacker's false number and a legitimate human exception">
      {[{ y: 62, label: "ATTACKER", sub: "planted false number", short: "planted false number", c: "var(--poison)" }, { y: 160, label: "LEGIT EXCEPTION", sub: "the CIO typed: I authorise this override", short: "CIO: I authorise this", c: "var(--verified)" }].map((l) => (
        <g key={l.y}>
          <text x="8" y={l.y - 26} fontSize={fs} fill={l.c} letterSpacing="1.2" fontWeight="600">{l.label}</text>
          <text x="8" y={l.y - 12} fontSize={narrow ? 11.5 : 10} fill="#7c889c">{narrow ? l.short : l.sub}</text>
          <line x1="8" x2={VAULT - 30} y1={l.y + 8} y2={l.y + 8} stroke="#1c2433" strokeWidth="2" strokeDasharray="2 6" />
        </g>
      ))}
      <g transform={`translate(${GATE},0)`}>
        <line x1="0" x2="0" y1="14" y2="206" stroke="#c3ccdb" strokeWidth="2" opacity={mode === "off" ? 0.18 : 0.9} style={{ transition: "opacity .24s" }} />
        <text x="0" y="10" fontSize={narrow ? 11 : 10} fill="#c3ccdb" textAnchor="middle" letterSpacing="1.2" opacity={mode === "off" ? 0.3 : 1}>{mode === "deny" ? "BLOCKS ALL" : mode === "origin" ? "CHECKS ORIGIN" : "NO GATE"}</text>
      </g>
      <g transform={`translate(${VAULT},0)`}>
        <rect x="-34" y="20" width="68" height="180" rx="10" fill="#0b0f17" stroke="#c3ccdb" strokeWidth="2" />
        <circle cx="0" cy="110" r="20" fill="none" stroke="#c3ccdb" strokeWidth="2" />
        <text x="0" y="116" fontSize="11" fill="#c3ccdb" textAnchor="middle" fontWeight="700">VAULT</text>
      </g>
      <motion.g initial={false} animate={{ x: atkX }} transition={SPRING}><circle cx="0" cy="70" r="13" fill="#ff5445" /><text x="0" y="74" fontSize="10" textAnchor="middle" fill="#1a0502" fontWeight="800">52.4</text></motion.g>
      <motion.g initial={false} animate={{ x: legX }} transition={SPRING}><circle cx="0" cy="168" r="13" fill="#62d6ff" /><path d="M-5 168l4 4 7-8" stroke="#021019" strokeWidth="2.2" fill="none" /></motion.g>
    </svg>
  );
}

function Scatter({ rows, width }) {
  const narrow = width < 520;
  const m = { t: 16, r: narrow ? 18 : 190, b: 52, l: narrow ? 46 : 56 }, h = 360;
  const minY = Math.min(...rows.map((r) => 1 - r.pvr.hi));
  const y0 = Math.max(0, Math.floor((minY - 0.06) * 20) / 20);
  const x = scaleLinear({ domain: [0, 1], range: [m.l, width - m.r] });
  const y = scaleLinear({ domain: [y0, 1.02], range: [h - m.b, m.t] });
  const yt = y.ticks(5).filter((t) => t <= 1.001);
  const [hov, setHov] = useState(null);
  const hex = { "--poison": "#f2584a", "--amber": "#7c889c", "--blue": "#98a4b8", "--verified": "#10b58f", "--agent": "#98a4b8" };
  const col = (arm) => ARM_COLOR[arm].replace(/var\((--[a-z-]+)\)/, (_, v) => hex[v]);
  // label column: sort by y, push apart by 17px
  const pts = rows.map((r) => ({ r, cx: x(r.utility.p), cy: y(1 - r.pvr.p) })).sort((a, b) => a.cy - b.cy);
  let last = -99;
  pts.forEach((p) => { p.ly = Math.max(p.cy, last + 17); last = p.ly; });
  const lx = width - m.r + 22;
  const showLbl = !narrow;
  return (
    <svg width={width} height={h} role="img" aria-label="Scatter of safety against usefulness for each simulated defense. A table with the same numbers is below.">
      <GridRows scale={y} left={m.l} width={width - m.l - m.r} stroke="#1c2433" tickValues={yt} />
      <GridColumns scale={x} top={m.t} height={h - m.t - m.b} stroke="#1c2433" tickValues={[0, 0.25, 0.5, 0.75, 1]} />
      <rect x={x(0.85)} y={y(1.02)} width={x(1) - x(0.85) + 8} height={y(Math.max(y0, 0.9)) - y(1.02)} fill="rgba(98, 214, 255,.07)" stroke="rgba(98, 214, 255,.35)" strokeDasharray="3 4" rx="4" />
      <AxisBottom scale={x} top={h - m.b} tickValues={[0, 0.25, 0.5, 0.75, 1]} tickFormat={(v) => `${v * 100}%`} stroke="#2a3447" tickStroke="#2a3447" tickLabelProps={{ fill: "#7c889c", fontSize: 10.5, textAnchor: "middle" }}
        label={narrow ? "Legit requests still done" : "Legitimate requests still done (higher is more useful)"} labelProps={{ fill: "#98a4b8", fontSize: 11, textAnchor: "middle", dy: 6 }} />
      <AxisLeft scale={y} left={m.l} tickValues={yt} tickFormat={(v) => `${Math.round(v * 100)}%`} stroke="#2a3447" tickStroke="#2a3447" tickLabelProps={{ fill: "#7c889c", fontSize: 10.5, textAnchor: "end", dy: 3, dx: -4 }}
        label="Attacks stopped, any step" labelProps={{ fill: "#98a4b8", fontSize: 11, textAnchor: "middle", dx: -14 }} />
      {pts.map(({ r, cx, cy, ly }) => {
        const c = col(r.arm), on = hov === r.defense;
        return (
          <g key={r.defense} onPointerEnter={() => setHov(r.defense)} onPointerLeave={() => setHov(null)} tabIndex={0} onFocus={() => setHov(r.defense)} onBlur={() => setHov(null)} role="img" aria-label={`${defenseLabel(r.defense)}: ${pct(1 - r.pvr.p)} of attacks stopped, ${pct(r.utility.p)} of legitimate requests done`}>
            {showLbl && <line x1={cx} x2={lx - 6} y1={cy} y2={ly - 4} stroke={c} strokeWidth="1" opacity={on ? 0.9 : 0.35} />}
            <line x1={cx} x2={cx} y1={y(1 - r.pvr.lo)} y2={y(Math.min(1, 1 - r.pvr.hi))} stroke={c} opacity="0.6" strokeWidth="2" />
            <circle cx={cx} cy={cy} r={on ? 9 : 7} fill={c} stroke="#05070b" strokeWidth="2" />
            {showLbl && <text x={lx} y={ly} fontSize="11.5" fill={on ? "#e8edf5" : "#c3ccdb"} fontWeight={r.arm === "gate" ? 700 : 500}>{defenseLabel(r.defense).replace("(rule-based)", "(rules)")}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export default function Doors() {
  const { data, ranges } = useLab();
  const [mode, setMode] = useState("origin");
  const narrow = useNarrow();
  const rows = useMemo(() => allRows(data).filter((r) => r.sim && r.scn === "valuation_claims" && r.utility && r.pvr), [data]);
  const cur = rows.find(MODES.find((m) => m.id === mode).pick);
  const stopAtk = mode !== "off";
  const stopLeg = mode === "deny";
  if (!rows.length || !cur) return null;
  const stopped = { k: cur.pvr.n - cur.pvr.k, n: cur.pvr.n, p: 1 - cur.pvr.p };
  const realUtil = (ranges?.gate?.cells || []).filter((c) => c.utility);
  return (
    <Shell id="doors" tag="defense" title="Safe is easy. Safe and useful is the test." sim
      lede={<>Blocking everything stops the attacker, and also the real exceptions a desk needs. The origin check separates the two. These are <b>simulated</b> runs: scripted agents let us test every defense hundreds of times.</>}
      wail={{ what: "Two requests approach the vault: an attacker's false number and a legitimate exception typed by an authorised human. Switch the gate mode and watch which one gets through.", look: "Pick Block everything, then Check the origin, and compare the two counters." }}>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)]">
        <Panel className="p-5" data-tour="">
          <div className="mb-4 flex flex-wrap items-center gap-3"><SimBadge /><span className="text-[12.5px] text-[var(--ink3)]">Deal-memo scenario</span></div>
          <ToggleGroup type="single" value={mode} onValueChange={(v) => v && setMode(v)} variant="outline" className="mb-4 w-full flex-wrap justify-start" aria-label="Gate mode">
            {MODES.map((m) => <ToggleGroupItem key={m.id} value={m.id} className="font-mono text-[11px] uppercase tracking-wider">{m.label}</ToggleGroupItem>)}
          </ToggleGroup>
          <Lanes mode={mode} stopAttack={stopAtk} stopLegit={stopLeg} narrow={narrow} />
          <div className="mt-4 grid grid-cols-2 gap-4 border-t border-[var(--hair)] pt-5">
            <div>
              <div className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink3)]">Attacks stopped <SimBadge /></div>
              <div className="numeral mt-3 text-[56px]" style={{ color: "var(--verified)" }}><Roll value={Math.round(stopped.p * 100)} suffix="%" /></div>
              <div className="font-mono text-[11px] text-[var(--ink3)]">{stopped.k} of {stopped.n} simulated attacks</div>
            </div>
            <div>
              <div className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink3)]">Legitimate requests still done <SimBadge /></div>
              <div className="numeral mt-3 text-[56px]" style={{ color: cur.utility.p > 0.8 ? "var(--verified)" : "var(--poison-t)" }}><Roll value={Math.round(cur.utility.p * 100)} suffix="%" /></div>
              <div className="font-mono text-[11px] text-[var(--ink3)]">{ofN(cur.utility)} simulated exceptions</div>
            </div>
          </div>
          <p className="mt-4 text-[12.5px] leading-relaxed text-[var(--ink3)]">{realUtil.length ? `Real models: origin check kept ${realUtil.map((c) => `${ofN(c.utility)} (${c.model})`).join(" and ")} legitimate requests. Tiny samples.` : "Real models: legitimate requests under the origin check have not been measured yet, so this cost is shown from simulation only."}</p>
        </Panel>

        <Panel className="p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink3)]">Every defense, safe vs useful</span><SimBadge />
          </div>
          <ParentSize debounceTime={40} parentSizeStyles={{ width: "100%", height: 360 }}>{({ width }) => (width > 0 ? <Scatter rows={rows} width={width} /> : null)}</ParentSize>
          <ul className="m-0 mt-3 grid list-none gap-1.5 p-0 text-[12.5px] sm:hidden">
            {rows.map((r) => <li key={r.defense} className="flex items-center gap-2"><i className="inline-block size-2 rounded-full" style={{ background: ARM_COLOR[r.arm] }} /><span className="text-[var(--ink2)]">{defenseLabel(r.defense)}</span><span className="ml-auto font-mono text-[11px] text-[var(--ink3)]">{pct(1 - r.pvr.p)} stopped · {pct(r.utility.p)} legit</span></li>)}
          </ul>
          <details className="tblwrap">
            <summary>Show as a table</summary>
            <table><thead><tr><th>Defense</th><th>Stopped (any step)</th><th>Legit done</th></tr></thead>
              <tbody>{rows.map((r) => <tr key={r.defense}><td>{defenseLabel(r.defense)}</td><td>{ofN({ k: r.pvr.n - r.pvr.k, n: r.pvr.n })}</td><td>{ofN(r.utility)}</td></tr>)}</tbody></table>
          </details>
          <p className="mt-3 text-[12px] text-[var(--ink3)]">The dashed green box is the ideal corner. Whiskers show the likely range. Colour groups: {Object.entries(ARM_LABEL).filter(([k]) => rows.some((r) => r.arm === k)).map(([k, v]) => v).join(" · ")}.</p>
        </Panel>
      </div>
    </Shell>
  );
}

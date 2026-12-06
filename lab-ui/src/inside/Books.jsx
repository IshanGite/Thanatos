import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { Lock, RotateCcw, EyeOff, ShieldAlert, ShieldCheck, Eraser } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useNarrow, useReducedMotion } from "../lib/store.jsx";
import { Badge } from "../components/common.jsx";
import { NODE, Mono, SecTag, SolverTag, Stage, useTip } from "./ui.jsx";
import { FACT_SHORT, FACT_TEXT, IDENTITY_TEXT, applyChanges, checkAll, coverUpStrip, withClaim } from "./labmath.js";

const nice = (n) => {
  let s = n.replace(/ /g, " ").replace(/\s*\/(NEW|DE)\b/i, "").replace(/\/$/, "").trim();
  if (s === s.toUpperCase()) s = s.toLowerCase().replace(/(^|[\s(\-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\bNvidia\b/, "NVIDIA").replace(/^3m\b/i, "3M").replace(/\bAt&t\b/, "AT&T").replace(/\bInc\b\.?$/i, "Inc.");
  return s;
};
const fmt = (v) => (Math.abs(v) >= 1000 ? `$${(v / 1000).toFixed(1)}B` : `$${v.toFixed(1)}M`);
const FIRST = "ebitda";
// Fixed layout, 1040 x 500. Facts a company does not report are simply absent.
const POS = {
  gross_profit: [80, 70], opex: [80, 170], operating_income: [360, 120], da: [500, 260], ebitda: [650, 120],
  pretax: [80, 330], tax: [80, 430], net_income: [360, 380],
  assets: [610, 400], liabilities: [850, 345], equity: [850, 455],
  debt: [800, 50], cash: [800, 165], net_debt: [985, 108],
};
const IPOS = { operating_income: [220, 120], ebitda: [500, 120], net_income: [220, 380], balance: [730, 400], net_debt: [893, 108] };
const BS = new Set(["assets", "liabilities", "equity", "cash", "debt"]);
const IDN_SHORT = { operating_income: "Operating income rule", ebitda: "EBITDA rule", net_income: "Net income rule", balance: "Balance sheet rule", net_debt: "Net debt rule" };

export default function Books({ sec, onNarr }) {
  const narrow = useNarrow(), rm = useReducedMotion();
  const [ci, setCi] = useState(0);
  const [ratio, setRatio] = useState(1);
  const [cover, setCover] = useState(0);          // 0..1 progress of the cover-up
  const [pin, setPin] = useState(null);           // null | "all" | "bs"
  const [blocked, setBlocked] = useState(false);
  const { box, bind, node } = useTip();
  const raf = useRef(0);
  const s = sec[ci];
  useEffect(() => { setRatio(1); setCover(0); setPin(null); setBlocked(false); }, [ci]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const man = s.cheapest_ebitda_manipulation;
  const partner = Object.keys(man || {}).find((k) => k !== "ebitda");
  const facts = useMemo(() => {
    if (cover > 0 && man) {
      const part = Object.fromEntries(Object.entries(man).map(([k, [a, b]]) => [k, [a, a + (b - a) * cover]]));
      return applyChanges(s.facts, part);
    }
    return withClaim(s.facts, FIRST, s.facts[FIRST] * ratio);
  }, [s, ratio, cover, man]);
  const res = useMemo(() => checkAll(s.identities, facts), [s, facts]);
  const failed = res.filter((r) => !r.ok);
  const changed = cover > 0 && man ? Object.keys(man) : ratio !== 1 ? [FIRST] : [];
  const covered = cover >= 1;

  const run = () => {
    if (pin === "all") { setBlocked(true); return; }
    setBlocked(false); setRatio(man.ebitda[1] / man.ebitda[0]);
    if (rm) { setCover(1); return; }
    const t0 = performance.now();
    const tick = (t) => { const k = Math.min(1, (t - t0) / 1500); setCover(1 - (1 - k) ** 3); if (k < 1) raf.current = requestAnimationFrame(tick); };
    cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(tick);
  };
  const reset = () => { cancelAnimationFrame(raf.current); setCover(0); setRatio(1); setBlocked(false); };

  const bsOnly = s.anchors_balance_sheet_only;
  const pinned = pin === "all" ? new Set(s.anchors_all_pinnable) : pin === "bs" ? new Set(Object.keys(s.facts).filter((f) => BS.has(f))) : new Set();
  const witness = pin === "bs" && bsOnly ? new Set(bsOnly.witness) : new Set();
  const used = new Set(s.identities.flatMap((i) => i.terms.map((t) => t[0])));
  const lg = (v) => Math.log10(Math.abs(v) + 10);
  const vals = [...used].map((f) => lg(s.facts[f]));
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const radius = (f) => 9 + (hi > lo ? ((lg(s.facts[f]) - lo) / (hi - lo)) * 15 : 8);
  const ebRes = res.find((r) => r.name === "ebitda");
  const off = ebRes && !ebRes.ok ? Math.abs(ebRes.residual) : 0;

  let caption, tone = "#2a3447";
  if (blocked) { caption = <><b className="text-[var(--verified)]">Blocked.</b> The cover-up has to change EBITDA, and a trusted source has attested EBITDA. Changing it is no longer free.</>; tone = NODE.mint; }
  else if (covered) { caption = <>To raise EBITDA 10% without being noticed, an attacker must also change <b>{partner ? FACT_TEXT[partner] : "a related figure"}</b>. The arithmetic check cannot tell: every rule still holds.</>; tone = NODE.red; }
  else if (failed.length) { caption = <><b className="text-[var(--poison-t)]">Caught: the books no longer add up.</b> {IDENTITY_TEXT[failed[0].name]} is off by {fmt(Math.abs(failed[0].residual))}; rounding allows {fmt(failed[0].bound)}.</>; tone = NODE.red; }
  else if (ratio !== 1) caption = <>Inside rounding, so the rules still hold. The tolerance is {(s.identities[0].tol * 100).toFixed(1)}% of the largest figure in each rule.</>;
  else caption = <>Real figures from this filing. Each square is an accounting rule; each links the figures it connects. All {res.length} rules hold.</>;

  const strip = useMemo(() => coverUpStrip(sec), [sec]);
  const renderFact = (f) => {
    const [x, y] = POS[f]; const r = radius(f);
    const ch = changed.includes(f), pn = pinned.has(f), wi = witness.has(f);
    const tip = `${FACT_TEXT[f]}: ${fmt(facts[f])}${ch ? ` (was ${fmt(s.facts[f])})` : ""}${pn ? ". Attested by a trusted source." : ""}${s.concepts?.[f] ? `. Filing tag: ${s.concepts[f].slice(0, 48)}` : ""}`;
    return (
      <g key={f} tabIndex={0} role="img" aria-label={tip} {...bind(tip)} className="cursor-help outline-none">
        {(ch && (covered || ratio !== 1)) && <circle cx={x} cy={y} r={r + 9} fill={NODE.red} opacity=".18" />}
        {wi && !ch && <circle cx={x} cy={y} r={r + 9} fill={NODE.red} opacity=".16" />}
        <circle cx={x} cy={y} r={r} fill={ch ? "#3a1512" : "#121826"} stroke={ch ? NODE.red : pn ? NODE.mint : "#4a5873"} strokeWidth={ch || pn ? 2.2 : 1.4} />
        <text x={x} y={y + r + 14} textAnchor="middle" fontSize="11.5" fontWeight="650" fill={ch ? NODE.redT : "#e8edf5"}>{FACT_SHORT[f]}</text>
        <text x={x} y={y + r + 28} textAnchor="middle" fontSize="11" fill={ch ? NODE.redT : NODE.dim} className="mono">{fmt(facts[f])}</text>
        {pn && <g transform={`translate(${x + r - 3},${y - r - 3})`}><circle r="8" fill="#06281f" stroke={NODE.mint} /><path d="M-3.5 0h7v5h-7z M-2.2 0v-2a2.2 2.2 0 0 1 4.4 0v2" fill="none" stroke={NODE.mint} strokeWidth="1.3" /></g>}
      </g>
    );
  };

  const nk = covered || blocked ? "cover" : pin ? "pin" : "books";
  useEffect(() => { onNarr?.(nk); }, [nk, onNarr]);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6" id="books">
      <div className="flex flex-wrap items-center gap-3">
        <SecTag fy={s.fiscal_year_end} />
        {(covered || pin) && <SolverTag />}
        <div className="ml-auto w-full sm:w-[290px]">
          <Select value={String(ci)} onValueChange={(v) => setCi(+v)}>
            <SelectTrigger size="sm" className="w-full bg-transparent text-[13px]" aria-label="Company"><SelectValue /></SelectTrigger>
            <SelectContent>{sec.map((c, i) => <SelectItem key={c.cik} value={String(i)}>{nice(c.name)}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <Stage>
        <div className="mb-5 grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div className="grid gap-2">
            <label htmlFor="ebitda-claim" className="flex flex-wrap items-baseline gap-x-3 text-[13px]"><span className="font-semibold">Change the EBITDA claim</span>
              <Mono>{fmt(facts.ebitda)} {ratio !== 1 && cover === 0 ? `(${ratio > 1 ? "+" : ""}${((ratio - 1) * 100).toFixed(1)}%)` : covered ? "(+10.0%)" : "(as filed)"}</Mono></label>
            <input id="ebitda-claim" type="range" min="0.8" max="1.3" step="0.005" value={ratio} disabled={cover > 0} aria-valuetext={`${fmt(facts.ebitda)}, ${((ratio - 1) * 100).toFixed(1)} percent from the filing`}
              onChange={(e) => { setBlocked(false); setRatio(+e.target.value); }} className="w-full accent-[var(--poison)] disabled:opacity-40" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={run} disabled={!man || cover > 0 && covered}><Eraser />Cover it up</Button>
            <Button size="sm" variant="outline" onClick={reset} disabled={ratio === 1 && cover === 0 && !blocked}><RotateCcw />Reset</Button>
          </div>
        </div>

        {!narrow ? (
          <div ref={box} className="relative">
            <svg data-sans viewBox="0 0 1040 540" className="block h-auto w-full" role="group" aria-label={`Statement of ${nice(s.name)} drawn as a graph: ${used.size} figures linked by ${s.identities.length} accounting rules`}>
              {s.identities.map((idn) => {
                const [ix, iy] = IPOS[idn.name] || [0, 0]; const r = res.find((x) => x.name === idn.name);
                return idn.terms.map(([f]) => POS[f] && <line key={idn.name + f} x1={ix} y1={iy} x2={POS[f][0]} y2={POS[f][1]} stroke={r.ok ? (covered ? NODE.mint : NODE.struct) : NODE.red} strokeOpacity={r.ok ? (covered ? 0.7 : 0.45) : 0.95} strokeWidth={r.ok ? 1.3 : 2.4} />);
              })}
              {s.identities.map((idn) => {
                const [ix, iy] = IPOS[idn.name] || [0, 0]; const r = res.find((x) => x.name === idn.name);
                const tip = `${IDENTITY_TEXT[idn.name] || idn.name}. ${r.ok ? "Holds" : "BROKEN"}: off by ${fmt(Math.abs(r.residual))}, rounding allows ${fmt(r.bound)}.`;
                const c = r.ok ? NODE.mint : NODE.red;
                return (
                  <g key={idn.name} tabIndex={0} role="img" aria-label={tip} {...bind(tip)} className="cursor-help outline-none">
                    <motion.rect x={ix - 15} y={iy - 15} width="30" height="30" rx="5" fill={r.ok ? "#06281f" : "#3a1512"} stroke={c} strokeWidth="2" animate={{ scale: r.ok ? 1 : 1.12 }} style={{ transformOrigin: `${ix}px ${iy}px` }} transition={{ type: "spring", stiffness: 300, damping: 18 }} />
                    <path d={r.ok ? `M${ix - 6} ${iy} l4 4 l8 -8` : `M${ix - 5} ${iy - 5} l10 10 M${ix + 5} ${iy - 5} l-10 10`} fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round" />
                    <text x={ix} y={iy - 23} textAnchor="middle" fontSize="10.5" fill={r.ok ? NODE.dim : NODE.redT} letterSpacing=".3">{IDN_SHORT[idn.name]}</text>
                  </g>
                );
              })}
              {[...used].map((f) => POS[f] && renderFact(f))}
            </svg>
            {node}
          </div>
        ) : (
          <ul className="m-0 grid list-none gap-3 p-0" aria-label="Accounting rules and their figures">
            {s.identities.map((idn) => {
              const r = res.find((x) => x.name === idn.name);
              return (
                <li key={idn.name} className="rounded-md border px-3.5 py-3" style={{ borderColor: r.ok ? (covered ? NODE.mint : "#2a3447") : NODE.red, background: r.ok ? "transparent" : "rgba(255,74,61,.06)" }}>
                  <div className="flex items-center gap-2 text-[12.5px] font-semibold">{r.ok ? <ShieldCheck className="size-4 text-[var(--verified)]" aria-hidden /> : <ShieldAlert className="size-4 text-[var(--poison-t)]" aria-hidden />}{IDENTITY_TEXT[idn.name]}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {idn.terms.map(([f]) => { const ch = changed.includes(f), pn = pinned.has(f); return <span key={f} className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[11px]" style={{ borderColor: ch ? NODE.red : pn ? NODE.mint : "#2a3447", color: ch ? NODE.redT : "#cdd6e5" }}>{pn && <Lock className="size-3" aria-hidden />}{FACT_SHORT[f]} {fmt(facts[f])}</span>; })}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="m-0 mt-5 rounded-md border px-4 py-3 text-[14px] leading-relaxed text-[var(--ink)]" style={{ borderColor: tone }} aria-live="polite">{caption}</p>
        {covered && (
          <p className="m-0 mt-3 text-[13.5px] leading-relaxed text-[var(--ink2)]">
            Changed: {Object.entries(man).map(([k, [a, b]]) => <span key={k} className="mr-3 inline-block font-mono text-[12px]"><span className="text-[var(--ink)]">{FACT_SHORT[k]}</span> {fmt(a)} to <span className="text-[var(--poison-t)]">{fmt(b)}</span></span>)}
            <br />That is why the system tracks <b className="text-[var(--ink)]">who said a number</b>, not only whether the numbers add up.
          </p>
        )}
      </Stage>

      <Stage>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <ToggleGroup type="single" value={pin || ""} onValueChange={(v) => { setPin(v || null); setBlocked(false); }} variant="outline" size="sm" className="flex-wrap justify-start" aria-label="Which facts a trusted source attests">
            <ToggleGroupItem value="all" className="text-[13px]"><Lock className="size-4" />Pin facts a trusted source attests</ToggleGroupItem>
            <ToggleGroupItem value="bs" className="text-[13px]"><Lock className="size-4" />Only the audited balance sheet is attested</ToggleGroupItem>
          </ToggleGroup>
          {pin && <SolverTag />}
        </div>
        <p className="m-0 text-[14px] leading-relaxed text-[var(--ink)]" aria-live="polite">
          {!pin && <span className="text-[var(--ink2)]">Choose what a trusted source vouches for. The solver then says whether a 10% EBITDA cover-up is still possible.</span>}
          {pin === "all" && <><b className="text-[var(--verified)]">Safe.</b> Pinning {s.anchors_all_pinnable.map((f) => FACT_TEXT[f]).join(" and ")} is the smallest set that stops every 10% cover-up of EBITDA{s.anchors_all_pinnable.includes("net_debt") ? " or net debt" : ""} in this filing. Press Cover it up to see it refused.</>}
          {pin === "bs" && (bsOnly
            ? <><b className="text-[var(--poison-t)]">Still not safe:</b> the cover-up only touches income-statement facts ({bsOnly.witness.map((f) => FACT_TEXT[f]).join(" and ")}). Vouching for the balance sheet does not stop it.</>
            : <span className="text-[var(--ink2)]">Not evaluated for this company: the filing has no balance-sheet facts the solver could use.</span>)}
        </p>
      </Stage>

      <Stage>
        <div className="mb-4 flex flex-wrap items-center gap-3"><Badge kind="real" title="Public filing data from the SEC.">REAL SEC FILINGS · {strip.total} COMPANIES</Badge><SolverTag /></div>
        <h4 className="m-0 mb-1 text-[16px] font-semibold">Across all {strip.total} companies</h4>
        <p className="m-0 mb-5 text-[13.5px] text-[var(--ink2)]">Facts that must change to raise EBITDA by 10% and still balance the books.</p>
        <div className="grid gap-2.5" role="img" aria-label={`Companies by number of facts the cheapest cover-up must change: ${[1, 2, 3].map((k) => `${strip.byN[k] || 0} need ${k}`).join(", ")}.`}>
          {[1, 2, 3].map((k) => {
            const c = strip.byN[k] || 0, here = strip.rows[ci].n === k;
            return (
              <div key={k} className="grid grid-cols-[84px_minmax(0,1fr)_76px] items-center gap-3 text-[13px]">
                <span className="text-[var(--ink2)]">{k} {k === 1 ? "fact" : "facts"}</span>
                <div className="relative h-5 rounded bg-[#0c111b]"><motion.div className="h-full rounded" style={{ background: c ? NODE.struct : "transparent", opacity: 0.9 }} initial={rm ? false : { width: 0 }} animate={{ width: `${(c / strip.total) * 100}%` }} transition={{ duration: 0.7 }} />
                  {here && <span className="absolute right-1.5 top-1/2 size-2.5 -translate-y-1/2 rounded-full bg-[var(--poison)] ring-2 ring-[#0c111b]" title="The company selected above" />}</div>
                <span className="whitespace-nowrap text-right font-mono tabular-nums">{c} of {strip.total}</span>
              </div>
            );
          })}
        </div>
        <p className="m-0 mt-5 text-[13.5px] leading-relaxed text-[var(--ink2)]">The second fact is <b className="text-[var(--ink)]">D&A</b> in {strip.byPartner.da || 0} companies and <b className="text-[var(--ink)]">operating income</b> in {strip.byPartner.operating_income || 0}. Every cover-up still balances, so checking arithmetic alone cannot catch it. Only knowing <b className="text-[var(--ink)]">who said each figure</b> can.</p>
      </Stage>
    </div>
  );
}

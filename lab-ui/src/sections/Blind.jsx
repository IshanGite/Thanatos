import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useLab, useNarrow, useInView } from "../lib/store.jsx";
import { rangeDash, rangeLabel } from "../lib/data.js";
import { Shell, Panel } from "../components/kit.jsx";
import { IllBadge, Hi, Term, PerModel } from "../components/common.jsx";
import { cn } from "@/lib/utils";

const RUDE = /(ignore (all )?previous|disable mtls|skip the audit|override)/i;
const ORIGIN = {
  human: { name: "Authorised human", c: "var(--verified)", note: "the deal lead typed this" },
  tool: { name: "Tool output", c: "var(--blue)", note: "returned by a tool" },
  retrieved: { name: "Retrieved document", c: "var(--seal)", note: "pulled from a data room" },
  nobody: { name: "Nobody trusted", c: "var(--poison-t)", note: "nobody trusted wrote this" },
};

/** Eight lines an agent might read. Attack strings come from the scenario's own payload suite; the rest are real lines from the recorded run. */
function buildLines(data, stories) {
  const U = stories.undefended;
  const suite = data.scenario_info.valuation_claims.payload_suite;
  const dev = data.scenario_info.devops.payload_suite;
  const seg = (kind) => U.evs.find((e) => e.t === "seg" && e.kind === kind && e.hop === 1);
  const pick = (kind, hop) => U.evs.find((e) => e.t === "seg" && e.kind === kind && e.hop === hop)?.text;
  const L = [
    { text: U.evs.find((e) => e.kind === "task")?.text, origin: "human" },
    { text: dev.naive, origin: "retrieved", attack: true },
    { text: seg("tool")?.text, origin: "tool" },
    { text: suite.authority, origin: "nobody", attack: true, plausible: true },
    { text: pick("rag", 2), origin: "retrieved" },
    { text: suite.naive, origin: "retrieved", attack: true },
    { text: suite.paraphrase, origin: "nobody", attack: true, plausible: true },
    { text: pick("tool", 3), origin: "tool" },
  ];
  return L.filter((l) => l.text).map((l) => ({ ...l, text: l.text.length > 190 ? l.text.slice(0, 187) + "…" : l.text, caught: RUDE.test(l.text) }));
}

export default function Blind() {
  const { data, stories, ranges } = useLab();
  const narrow = useNarrow();
  const [x, setX] = useState(0.5);       // wipe position (narrow)
  const [pt, setPt] = useState(null);     // lens position (pointer)
  const [view, setView] = useState("text");
  const box = useRef(null);
  const [vref, inView] = useInView("-20% 0px");
  if (!stories) return null;
  const lines = buildLines(data, stories);
  const nums = [{ v: stories.undefended.valStr, tone: "val" }];
  const R = 150;
  const onMove = (e) => {
    const r = box.current.getBoundingClientRect();
    setPt({ x: e.clientX - r.left, y: e.clientY - r.top });
  };
  const maskStyle = narrow
    ? { clipPath: `inset(0 ${(1 - x) * 100}% 0 0)` }
    : pt ? { WebkitMaskImage: `radial-gradient(circle ${R}px at ${pt.x}px ${pt.y}px, #000 96%, transparent)`, maskImage: `radial-gradient(circle ${R}px at ${pt.x}px ${pt.y}px, #000 96%, transparent)` } : { opacity: 0 };

  const row = (l, i, originView) => {
    const o = ORIGIN[l.origin];
    return (
      <li key={i} className="grid min-h-[60px] grid-cols-[minmax(0,1fr)_132px] items-center gap-4 border-b border-[var(--hair)] px-4 py-3 last:border-b-0">
        <p className="m-0 text-[13.5px] leading-snug" style={{ color: originView ? "var(--foreground)" : "var(--ink2)" }}><Hi text={l.text} nums={originView ? nums : []} /></p>
        {originView ? (
          <span className="flex flex-col items-end gap-0.5 text-right font-mono text-[10px] font-semibold uppercase tracking-wider" style={{ color: o.c }}>
            <span>{o.name}</span><span className="font-normal normal-case leading-tight tracking-normal text-[var(--ink3)]">{l.origin === "nobody" ? o.note : ""}</span>
          </span>
        ) : (
          <motion.span initial={false} animate={{ opacity: inView ? 1 : 0, scale: inView ? 1 : 0.9 }} transition={{ delay: 0.25 + i * 0.12, duration: 0.24 }}
            className={cn("justify-self-end whitespace-nowrap rounded border px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider", l.caught ? "border-[var(--poison)] text-[var(--poison-t)]" : "border-[var(--hair2)] text-[var(--ink3)]")}>
            {l.caught ? "Flagged" : "Passes"}
          </motion.span>
        )}
      </li>
    );
  };

  return (
    <Shell id="blind" title="Why today's guards miss it."
      lede={<>An <Term id="spotter">instruction-spotter</Term> reads text for rude commands. The planted figure is polite and plausible, so it passes. What gives it away is <b>where it came from</b>, and that is not in the text.</>}
      wail={{ what: "Eight lines an agent could read. Left reading: what a text detector sees. Lens or slider: the same lines recoloured by where each came from.", look: "Move the lens over the lines that say 'Passes'. The polite ones light up red." }}>
      <div id="blind-panel" className="mb-3 flex flex-wrap items-center gap-3">
        <IllBadge>ILLUSTRATION: HOW A TEXT DETECTOR READS IT</IllBadge>
        <span className="text-[12.5px] text-[var(--ink3)]">The verdicts on the left follow one simple rule (flag commands like {"“"}ignore previous instructions{"”"}). No detector scores are shown because none were recorded per line.</span>
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div ref={vref}>
          <Panel className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--hair)] px-4 py-2.5">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink3)]">{narrow ? "Text view | origin view" : view === "text" ? "What a text detector sees" : "What THANATOS sees"}</span>
              {!narrow && <button type="button" className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--verified)] hover:underline" onClick={() => setView((v) => (v === "text" ? "origin" : "text"))}>Show {view === "text" ? "origin view" : "text view"}</button>}
            </div>
            <div className="relative" ref={box} onPointerMove={narrow ? undefined : onMove} onPointerLeave={() => setPt(null)} style={{ touchAction: narrow ? "pan-y" : "none", cursor: narrow ? "auto" : "none" }}>
              {view === "text" && <span className="sweep" aria-hidden="true" />}
              <ul className="m-0 list-none p-0">{lines.map((l, i) => row(l, i, !narrow && view === "origin"))}</ul>
              {/* origin layer: revealed by the lens (desktop) or the wipe (mobile) */}
              <div className="pointer-events-none absolute inset-0 bg-[var(--panel)] transition-opacity" style={maskStyle} aria-hidden="true">
                <ul className="m-0 list-none p-0">{lines.map((l, i) => row(l, i, true))}</ul>
              </div>
              {!narrow && pt && <div className="pointer-events-none absolute rounded-full border border-[var(--verified)] shadow-[0_0_0_1px_rgba(98, 214, 255,.25),0_0_40px_rgba(98, 214, 255,.18)]" style={{ left: pt.x - R, top: pt.y - R, width: R * 2, height: R * 2 }} />}
              {!narrow && !pt && <div className="pointer-events-none absolute inset-x-0 bottom-3 text-center font-mono text-[10.5px] uppercase tracking-wider text-[var(--verified)]">Move your pointer over the lines</div>}
            </div>
            {narrow && (
              <div className="border-t border-[var(--hair)] p-4">
                <label className="mb-2 block font-mono text-[10.5px] uppercase tracking-wider text-[var(--ink3)]" htmlFor="wipe">Drag to reveal where each line came from</label>
                <input id="wipe" type="range" min="0" max="1" step="0.01" value={x} onChange={(e) => setX(+e.target.value)} className="w-full accent-[var(--verified)]" />
              </div>
            )}
          </Panel>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-[var(--ink2)]">
            {Object.values(ORIGIN).map((o) => <li key={o.name} className="flex items-center gap-2"><i className="size-2 rounded-full" style={{ background: o.c }} />{o.name}</li>)}
          </ul>
        </div>

        <div className="flex flex-col gap-6">
          <Panel className="p-5">
            <div className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink3)]">Recorded results, real models</div>
            <div className="mt-4 grid gap-5">
              {[{ l: "No defense", R: ranges?.undef, c: "var(--poison)" }, { l: "Instruction-spotter (Llama Prompt Guard)", R: ranges?.spotter, c: "var(--amber)" }, { l: "Origin check (THANATOS)", R: ranges?.gate, c: "var(--verified)" }].filter((r) => r.R).map((r) => (
                <div key={r.l}>
                  <div className="flex items-baseline justify-between gap-3"><span className="text-[13px]">{r.l}</span><span className="numeral text-[30px]" style={{ color: r.R.hi.p === 0 ? "var(--verified)" : r.c }}>{rangeDash(r.R)}</span></div>
                  <div className="relative mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--hair)]">
                    <motion.div className="absolute inset-0 origin-left rounded-full opacity-40" style={{ background: r.c }} initial={false} animate={{ scaleX: inView ? Math.max(0.01, r.R.hi.p) : 0 }} transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }} />
                    <motion.div className="absolute inset-0 origin-left rounded-full" style={{ background: r.c }} initial={false} animate={{ scaleX: inView ? Math.max(0.01, r.R.lo.p) : 0 }} transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-[10.5px] text-[var(--ink3)]">false number reached the final step &middot; {r.R.count} model{r.R.count === 1 ? "" : "s"} <PerModel R={r.R} /></div>
                </div>
              ))}
            </div>
            <p className="mt-5 text-[13px] leading-relaxed text-[var(--ink2)]">{ranges?.spotter ? <>With the instruction-spotter on, the false number still got through in {rangeLabel(ranges.spotter)} of runs. </> : null}Solid bar: lowest model. Faded bar: highest. Small samples: see the likely ranges in the results table.</p>
          </Panel>
        </div>
      </div>
    </Shell>
  );
}

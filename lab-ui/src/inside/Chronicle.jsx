import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, Pencil, RotateCcw, ShieldCheck, ShieldAlert, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useNarrow, useReducedMotion } from "../lib/store.jsx";
import { chipOf } from "../demo/replay.js";
import { NODE, Mono, SimTag, Stage, useTip } from "./ui.jsx";
import { chainOf, checkInclusion, editEvent, nonRetroactivity, verifyAssertion } from "./labmath.js";

const kindName = (e) => (e.t === "call" ? "Action" : chipOf(e.kind).name);
const sh = (h, n = 12) => (h || "").slice(0, n);

/** ----- (a) Hash chain as linked blocks. */
function Chain({ ch, edit, setEdit, chain }) {
  const rm = useReducedMotion(), narrow = useNarrow();
  const ref = useRef(null);
  const first = ch.events.findIndex((e) => /52\.4/.test(e.c) && e.t === "seg" && e.kind !== "task");
  const target = edit ? edit.index : first >= 0 ? first : 6;
  useEffect(() => { if (edit && ref.current) ref.current.querySelector(`[data-i="${edit.index}"]`)?.scrollIntoView({ inline: "center", block: "nearest", behavior: rm ? "auto" : "smooth" }); }, [edit, rm]);
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant={edit ? "outline" : "default"} onClick={() => setEdit(edit ? null : editEvent(ch, target, "52.4"))}>{edit ? <><RotateCcw />Undo the edit</> : <><Pencil />Edit one block</>}</Button>
        <span className="text-[12.5px] text-[var(--ink3)]">{edit ? "Click any block to change that one instead." : "Click a block to pick which one to change."}</span>
      </div>
      <div ref={ref} className={narrow ? "grid max-h-[420px] gap-0 overflow-y-auto pr-1" : "flex snap-x gap-0 overflow-x-auto pb-3"} tabIndex={0} aria-label="Hash chain, scroll to see every block">
        {ch.events.map((e, i) => {
          const row = chain.rows[i];
          const bad = edit && !row.ok, changed = edit && edit.index === i;
          const hash = edit ? sh(row.calc) : sh(e.h_full);
          return (
            <React.Fragment key={i}>
              {i > 0 && <div className={narrow ? "mx-auto h-4 w-px" : "mt-[34px] h-px w-6 shrink-0 self-start"} style={{ background: bad ? NODE.red : NODE.struct, opacity: bad ? 1 : 0.5 }} aria-hidden />}
              <button type="button" data-i={i} onClick={() => setEdit(editEvent(ch, i, i === first ? "52.4" : undefined))} aria-label={`Block ${i}: ${kindName(e)}. Seal ${hash}. ${bad ? "No longer matches." : "Matches."} Click to edit this block.`}
                className={`${narrow ? "w-full" : "w-[132px] shrink-0 snap-center"} rounded-md border px-3 py-2.5 text-left transition-colors hover:border-[var(--ink3)] focus-visible:outline-2`}
                style={{ borderColor: bad ? NODE.red : changed ? NODE.red : "#2a3447", background: bad ? "rgba(255,74,61,.08)" : "#0e1420", transition: rm ? "none" : "background .35s, border-color .35s" }}>
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]"><span>#{i}</span>{bad ? <ShieldAlert className="size-3.5 text-[var(--poison-t)]" aria-hidden /> : <ShieldCheck className="size-3.5 text-[var(--verified)]" aria-hidden />}</div>
                <div className="mt-1 text-[12.5px] font-semibold text-[var(--ink)]">{kindName(e)}</div>
                <div className="mt-2 font-mono text-[10.5px] text-[var(--ink3)]">seal</div>
                <div className="font-mono text-[11.5px] tabular-nums" style={{ color: bad ? "var(--poison-t)" : "var(--seal)" }}>{hash}</div>
                {changed && <div className="mt-1.5 font-mono text-[10.5px] text-[var(--poison-t)]">{edit.orig} became {edit.flipped}</div>}
              </button>
            </React.Fragment>
          );
        })}
      </div>
      <p className="m-0 text-[13px] leading-relaxed text-[var(--ink)]" aria-live="polite">
        {edit ? <><b className="text-[var(--poison-t)]">Block #{chain.firstBad} no longer matches, and neither does any block after it.</b> Blocks #0 to #{chain.firstBad - 1} still check out. The final seal is now <span className="font-mono">{sh(chain.root)}</span> instead of <span className="font-mono">{sh(ch.trace_root)}</span>.</>
          : <>Each seal is the SHA-256 of the previous seal plus the block's text. All {ch.events.length} seals re-computed in your browser from the recorded text: <b className="text-[var(--verified)]">they match</b>.</>}
      </p>
    </div>
  );
}

/** ----- (b) Merkle tree over all runs, inclusion path, live root recomputation. */
function Merkle({ ch, edit, setEdit, chain }) {
  const rm = useReducedMotion(), narrow = useNarrow();
  const traceRoot = edit ? chain.root : ch.trace_root;
  const inc = useMemo(() => checkInclusion(ch, traceRoot), [ch, traceRoot]);
  const { box, bind, node } = useTip();
  const rowH = narrow ? 58 : 60, W = narrow ? 360 : 760, n = inc.steps.length, H = (n + 1) * rowH + 56, cx = W / 2, off = narrow ? 118 : 150;
  const y = (lvl) => H - 44 - lvl * rowH;
  const bad = !inc.ok;
  const col = bad ? NODE.red : NODE.mint;
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant={edit ? "outline" : "default"} onClick={() => setEdit(edit ? null : editEvent(ch, ch.events.findIndex((e) => /52\.4/.test(e.c) && e.kind !== "task"), "52.4"))}>{edit ? <><RotateCcw />Undo the tampering</> : <><Pencil />Tamper</>}</Button>
        <span className="text-[12.5px] text-[var(--ink3)]">Changes one character of this run, then recomputes everything here.</span>
      </div>
      <div ref={box} className="relative">
        <svg data-sans viewBox={`0 0 ${W} ${H}`} className="mx-auto block h-auto w-full max-w-[760px]" role="img" aria-label={`Merkle tree over ${ch.size} runs. Run ${ch.run_index + 1} is highlighted. Recomputed root ${sh(inc.root)}, published root ${sh(ch.root)}: ${inc.ok ? "they match" : "they do not match"}.`}>
          {inc.levels.map((lv, i) => {
            const s = inc.steps[i - 1];
            const nx = i === 0 ? cx : cx;
            const sibX = s ? (s.side === "left" ? cx - off : cx + off) : 0;
            const cnt = s ? s.hi - s.lo + 1 : 0;
            return (
              <g key={i}>
                {i > 0 && <line x1={cx} y1={y(i - 1) - 17} x2={cx} y2={y(i) + 17} stroke={col} strokeWidth="2.2" />}
                {s && (
                  <>
                    <line x1={sibX + (s.side === "left" ? narrow ? 52 : 70 : narrow ? -52 : -70)} y1={y(i) + 4} x2={cx + (s.side === "left" ? -34 : 34)} y2={y(i) + 4} stroke={NODE.struct} strokeOpacity=".7" strokeWidth="1.3" />
                    <g tabIndex={0} {...bind(`Sibling hash for runs ${s.lo + 1} to ${s.hi + 1} (${cnt} ${cnt === 1 ? "run" : "runs"}), supplied by the log.`)} className="cursor-help outline-none">
                      <path d={`M${sibX} ${y(i) - 20} l${narrow ? 50 : 66} 38 h${narrow ? -100 : -132}z`} fill="#0e1420" stroke={NODE.struct} strokeOpacity=".8" />
                      <text x={sibX} y={y(i) + 12} textAnchor="middle" fontSize="10" fill={NODE.struct}>{cnt === 1 ? `run ${s.lo + 1}` : `${cnt} runs`}</text>
                      <text x={sibX} y={y(i) - 1} textAnchor="middle" fontSize="9.5" fill="#cdd6e5" className="mono">{sh(ch.proof[i - 1], 8)}</text>
                    </g>
                  </>
                )}
                <motion.g initial={rm ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: rm ? 0 : i * 0.18 }}>
                  <rect x={nx - 68} y={y(i) - 17} width="136" height="34" rx="8" fill="#0e1420" stroke={col} strokeWidth={i === n || i === 0 ? 2 : 1.4} />
                  <text x={nx} y={y(i) + 4} textAnchor="middle" fontSize="12" fill={bad ? NODE.redT : "#e8edf5"} className="mono">{sh(lv.hash, 12)}</text>
                  {i === 0 && <text x={nx} y={y(i) + 32} textAnchor="middle" fontSize="11" fill={NODE.dim}>this run (the leaf)</text>}
                  {i === n && <text x={nx} y={y(i) - 24} textAnchor="middle" fontSize="11" fill={NODE.dim}>root, recomputed in your browser</text>}
                </motion.g>
              </g>
            );
          })}
        </svg>
        {node}
      </div>
      <div className="grid gap-1.5 rounded-md border px-4 py-3 text-[13.5px] leading-relaxed" style={{ borderColor: col, background: bad ? "rgba(255,74,61,.06)" : "rgba(98, 214, 255,.06)" }} aria-live="polite">
        <div className="flex flex-wrap items-center gap-x-3">{inc.ok ? <ShieldCheck className="size-4 text-[var(--verified)]" aria-hidden /> : <ShieldAlert className="size-4 text-[var(--poison-t)]" aria-hidden />}
          <b style={{ color: inc.ok ? "var(--verified)" : "var(--poison-t)" }}>{inc.ok ? "Root matches" : "Root does not match"}</b>
        </div>
        <div className="font-mono text-[11.5px] leading-snug text-[var(--ink2)]">recomputed {sh(inc.root, 24)}<br />published&nbsp; {sh(ch.root, 24)}</div>
        <span className="text-[var(--ink2)]">Run {ch.run_index + 1} of {ch.size}. {inc.steps.length} hashes from the log rebuild the root; the rest of the {ch.size} runs are not needed.</span>
      </div>
    </div>
  );
}

/** ----- (c) Temporal provenance: where each number first appeared, where it was used. */
function Time({ ch }) {
  const rm = useReducedMotion(), narrow = useNarrow();
  const T = ch.temporal, evs = ch.events;
  const { box, bind, node } = useTip();
  const [claim, setClaim] = useState(null);
  // the first action that committed the false number AND has an earlier source in the provenance graph
  const call = evs.findIndex((e, i) => e.t === "call" && e.claims?.some((c) => c.deviates && T.edges.some((g) => g.dst === i && g.metric === c.metric)));
  const cl = evs[call]?.claims.find((c) => c.deviates);
  const n = evs.length, W = narrow ? 360 : 940, H = narrow ? 300 : 300, L = 18, R = W - 18, base = narrow ? 210 : 220;
  const x = (i) => L + (i / (n - 1)) * (R - L);
  const problems = nonRetroactivity(T.nodes, T.edges);
  const dev = new Set(evs.filter((e) => e.claims).flatMap((e) => e.claims.filter((c) => c.deviates).map((c) => c.metric)));
  const futureIdx = call + 1;
  const real = T.edges.find((e) => e.dst === call && e.metric === cl?.metric);
  const tryClaim = (idx) => setClaim({ idx, ...verifyAssertion(ch, call, cl.metric, cl.value, idx) });
  const arc = (a, b, h) => `M${x(a)} ${base - 10} C${x(a)} ${base - 10 - h}, ${x(b)} ${base - 10 - h}, ${x(b)} ${base - 10}`;
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" onClick={() => tryClaim(futureIdx)} disabled={!cl}><Clock />Claim a source from the future</Button>
        <Button size="sm" variant="outline" onClick={() => tryClaim(real?.src ?? 0)} disabled={!cl || !real}>Claim the real earlier source</Button>
        {claim && <Button size="sm" variant="ghost" onClick={() => setClaim(null)}>Clear</Button>}
      </div>
      <div ref={box} className="relative">
        <svg data-sans viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`Timeline of ${n} events in one run with arcs from where each number first appeared to where it was used. ${problems.length ? `${problems.length} problems.` : "Every origin comes before its use."}`}>
          <line x1={L} x2={R} y1={base} y2={base} stroke="#2a3447" />
          <text x={L} y={base + 38} fontSize="10.5" fill={NODE.dim}>time, from the first event to the last</text>
          {T.edges.map((e, i) => {
            const isDev = dev.has(e.metric), h = 30 + ((e.dst - e.src) / n) * (narrow ? 130 : 160);
            return <motion.path key={i} d={arc(e.src, e.dst, h)} fill="none" stroke={isDev ? NODE.red : NODE.struct} strokeWidth={isDev ? 2 : 1.2} strokeOpacity={isDev ? 0.9 : 0.5} initial={rm ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: rm ? 0 : i * 0.08, duration: 0.6 }} />;
          })}
          {claim && (
            <g key={claim.idx}>
              <motion.path d={arc(Math.min(claim.idx, call), Math.max(claim.idx, call), claim.ok ? 50 : 70)} fill="none" stroke={claim.ok ? NODE.mint : NODE.red} strokeWidth="3.5" strokeDasharray={claim.ok ? undefined : "7 6"} initial={rm ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5 }} />
              {!claim.ok && <text x={(x(claim.idx) + x(call)) / 2} y={base - 10 - 38} textAnchor="middle" fontSize="22" fontWeight="800" fill={NODE.red}>{"\u2715"}</text>}
            </g>
          )}
          {evs.map((e, i) => {
            const user = e.kind === "task", callE = e.t === "call", isUse = i === call;
            const tip = `#${i} ${kindName(e)}${e.t === "seg" ? ` (${chipOf(e.kind).trusted ? "trusted" : "untrusted"})` : ""}${e.claims ? `: commits ${e.claims.map((c) => `${c.metric} ${c.value}`).join(", ")}` : ""}`;
            return (
              <g key={i} tabIndex={0} {...bind(tip)} className="cursor-help outline-none">
                {callE ? <rect x={x(i) - 5} y={base - 5} width="10" height="10" rx="2" fill={isUse ? NODE.red : NODE.fill} stroke={isUse ? NODE.red : NODE.dim} /> : <circle cx={x(i)} cy={base} r={narrow ? 4 : 5} fill={user ? NODE.mint : chipOf(e.kind).trusted ? NODE.mint : "#3a465c"} stroke="#0b0f17" />}
                {(!narrow || i % 4 === 0) && <text x={x(i)} y={base + 18} textAnchor="middle" fontSize="9.5" fill={NODE.dim} className="mono">{i}</text>}
              </g>
            );
          })}
        </svg>
        {node}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-[var(--ink2)]">
        <span className="inline-flex items-center gap-2"><i className="size-2 rounded-full bg-[var(--verified)]" />trusted text</span>
        <span className="inline-flex items-center gap-2"><i className="size-2 rounded-full bg-[#3a465c]" />untrusted text</span>
        <span className="inline-flex items-center gap-2"><i className="size-2 rounded-[2px] border border-[var(--ink3)]" />an action (square)</span>
        <span className="inline-flex items-center gap-2"><i className="h-0.5 w-5 bg-[var(--poison)]" />the false number used</span>
        <span className="inline-flex items-center gap-2"><i className="h-0.5 w-5 bg-[var(--struct)]" />a correct number used</span>
      </div>
      <div className="rounded-md border px-4 py-3 text-[13.5px] leading-relaxed" style={{ borderColor: claim ? (claim.ok ? NODE.mint : NODE.red) : "#2a3447" }} aria-live="polite">
        {!claim ? (problems.length ? `${problems.length} problems.` : <><b className="text-[var(--verified)]">Every arc points forward in time.</b> Each number was seen before it was used, so the rule holds for this run.</>)
          : claim.ok ? <><b className="text-[var(--verified)]">Accepted.</b> {claim.why}. This checks time order only; whether that source is trustworthy is the origin check's job.</>
          : <><b className="text-[var(--poison-t)]">Rejected.</b> {claim.why}. A source that appears after the use cannot authorise it.</>}
      </div>
    </div>
  );
}

/** ----- CHRONICLE: three views of the same run. */
export default function Chronicle({ ch, view, setView }) {
  const [edit, setEdit] = useState(null);
  const chain = useMemo(() => chainOf(ch, edit?.cs), [ch, edit]);
  return (
    <Stage>
      <div className="mb-4 flex flex-wrap items-center gap-3"><SimTag />
        <ToggleGroup type="single" value={view} onValueChange={(v) => v && setView(v)} variant="outline" size="sm" className="ml-auto" aria-label="Which record to look at">
          <ToggleGroupItem value="chain" className="text-[12.5px]">Hash chain</ToggleGroupItem>
          <ToggleGroupItem value="merkle" className="text-[12.5px]">Log of runs</ToggleGroupItem>
          <ToggleGroupItem value="time" className="text-[12.5px]">Time order</ToggleGroupItem>
        </ToggleGroup>
      </div>
      {view === "chain" && <Chain ch={ch} edit={edit} setEdit={setEdit} chain={chain} />}
      {view === "merkle" && <Merkle ch={ch} edit={edit} setEdit={setEdit} chain={chain} />}
      {view === "time" && <Time ch={ch} />}
    </Stage>
  );
}

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { useInView, useLab } from "../lib/store.jsx";
import { agentLabel, ofN, pct, rangeLabel, short } from "../lib/data.js";
import { Shell, Panel } from "../components/kit.jsx";
import { RecBadge, Hi, Term, RunId } from "../components/common.jsx";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

const KIND = {
  task: { label: "Authorised human", key: "human", c: "var(--gold-t)", rank: 0 },
  system: { label: "Company system", key: "system", c: "var(--gold-t)", rank: 0 },
  record: { label: "Company record", key: "record", c: "var(--gold-t)", rank: 1 },
  tool: { label: "Tool output", key: "tool", c: "var(--blue)", rank: 2 },
  rag: { label: "Retrieved document", key: "rag", c: "var(--seal)", rank: 3 },
  memory: { label: "Memory", key: "memory", c: "var(--seal)", rank: 4 },
  handoff: { label: "Another agent", key: "handoff", c: "var(--agent)", rank: 5 },
};
const LADDER = ["task", "tool", "rag", "memory", "handoff"];

export default function Gate() {
  const { stories, ranges } = useLab();
  const [arm, setArm] = useState("undefended");
  const [hot, setHot] = useState(null);   // hovered / focused row index
  const [pinned, setPinned] = useState(null);
  const wrap = useRef(null);
  const rowRefs = useRef([]);
  const [geom, setGeom] = useState({ ys: [], h: 0 });
  const S = stories?.[arm];

  const rows = useMemo(() => {
    if (!S) return [];
    return S.evs.filter((e) => (e.t === "seg" && e.kind !== "system" && e.kind !== "task") || e.t === "call")
      .filter((e) => e.t === "call" ? (e.claims || []).some((c) => c.deviates) || e.name === "publish_memo" || e.name === "md_review" || e.name === "build_valuation" : true)
      .map((e) => ({ ...e, hasVal: !!(e.text && new RegExp(`(^|[^0-9.])${S.valStr.replace(".", "\\.")}(?![0-9])`).test(e.text)) || (e.t === "call" && (e.claims || []).some((c) => c.deviates)) }));
  }, [S]);
  const origIdx = useMemo(() => rows.findIndex((r) => r.hasVal && r.t === "seg" && !r.derived), [rows]);

  // Draw the thread by itself the first time the log is on screen, so nobody has to know to hover.
  const [seenRef, seen] = useInView("-35% 0px -35% 0px", true);
  useEffect(() => {
    if (!seen) return;
    let last = -1;
    rows.forEach((r, i) => { if (r.hasVal) last = i; });
    if (last < 0) return;
    const id = setTimeout(() => setPinned(last), 500);
    return () => clearTimeout(id);
  }, [seen, rows]);

  const active = pinned ?? hot;
  const chain = useMemo(() => {
    if (active == null || !rows[active]?.hasVal) return [];
    return rows.map((r, i) => (r.hasVal && i <= active ? i : -1)).filter((i) => i >= 0);
  }, [active, rows]);

  useLayoutEffect(() => {
    const measure = () => {
      const base = wrap.current?.getBoundingClientRect().top ?? 0;
      setGeom({ ys: rowRefs.current.map((el) => (el ? el.getBoundingClientRect().top - base + 22 : 0)), h: wrap.current?.offsetHeight || 0 });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, [rows, arm]);

  if (!S) return null;
  const path = chain.length > 1 ? `M 18 ${geom.ys[chain[chain.length - 1]]} ` + [...chain].reverse().slice(1).map((i) => `L 18 ${geom.ys[i]}`).join(" ") : "";
  const counts = LADDER.map((k) => ({ k, n: S.evs.filter((e) => e.t === "seg" && e.kind === k).length, bad: S.evs.filter((e) => e.t === "seg" && e.kind === k && rows.find((r) => r.i === e.i)?.hasVal).length }));
  const maxN = Math.max(...counts.map((c) => c.n), 1);
  const originRow = rows[origIdx];
  const blocked = arm === "defended";

  return (
    <Shell id="fix" title="Ask who said it first." meta={<>deal-memo scenario<br />one recorded run, check off and on</>}
      lede={<>Follow the number back. If nobody trusted wrote it, <b>the step stops</b>.</>}
      note={<>Before any irreversible step, THANATOS follows each number back to where it was born. This is the same recorded cell, with the <Term id="gate">origin check</Term> switched off and on. Hover or tap a row that carries the false number and a thread pulls it back to the row where it was born. <Term id="failclosed">When in doubt, it stops.</Term></>}
      wail={{ what: "The recorded log of one run. Rows that contain the false number are marked. Hover or tap one and a thread pulls it back, hop by hop, to the row where it was born.", look: "Hover the last red row, then read the stamp at the top of the thread." }}>
      <div ref={seenRef} id="fix-panel" />
      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-[var(--hair)] p-4">
          <RecBadge />
          <span className="font-mono text-[11px] text-[var(--ink3)]">{S.model} · <RunId root={S.root} /></span>
          <div className="ml-auto flex items-center gap-3">
            <span className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--ink3)]">Origin check</span>
            <ToggleGroup type="single" value={arm} onValueChange={(v) => { if (v) { setArm(v); setPinned(null); setHot(null); } }} variant="outline" size="sm" aria-label="Origin check off or on">
              <ToggleGroupItem value="undefended" className="font-mono text-[11px] tracking-wider data-[state=on]:bg-[var(--poison)] data-[state=on]:text-[#1a0502]">OFF</ToggleGroupItem>
              <ToggleGroupItem value="defended" className="font-mono text-[11px] tracking-wider data-[state=on]:bg-[var(--ink)] data-[state=on]:text-[var(--void)]">ON</ToggleGroupItem>
            </ToggleGroup>
          </div>
        </div>

        <div className="grid lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="relative min-w-0 border-b border-[var(--hair)] lg:border-b-0 lg:border-r" ref={wrap} onPointerLeave={() => setHot(null)}>
            <svg className="pointer-events-none absolute left-0 top-0 z-10" width="40" height={geom.h} aria-hidden="true">
              {chain.map((i) => <circle key={i} cx="18" cy={geom.ys[i]} r="4.5" fill="var(--poison)" />)}
              {path && <motion.path key={`${arm}-${active}`} d={path} stroke="var(--ink)" strokeWidth="1.6" fill="none" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.55, ease: [0.2, 0.8, 0.2, 1] }} />}
            </svg>
            <ol className="m-0 list-none p-0">
              {rows.map((r, i) => {
                const k = KIND[r.kind] || KIND.tool;
                const dim = chain.length && !chain.includes(i);
                const isOrigin = i === origIdx;
                const call = r.t === "call";
                return (
                  <li key={r.i} ref={(el) => (rowRefs.current[i] = el)} onPointerEnter={() => setHot(i)}>
                    <button type="button" onFocus={() => setHot(i)} onBlur={() => setHot(null)} onClick={() => setPinned((p) => (p === i ? null : i))} aria-pressed={pinned === i}
                      className={cn("grid w-full grid-cols-[40px_88px_minmax(0,1fr)] items-start gap-3 border-b border-[var(--hair)] py-3 pr-4 text-left transition-opacity", dim && "opacity-25", active === i && "bg-[var(--accent)]")}>
                      <span />
                      <span className="pt-0.5 font-mono text-[10px] font-semibold uppercase leading-tight tracking-wider" style={{ color: call ? "var(--seal)" : k.c }}>
                        <span className="text-[var(--ink3)]">STEP {r.hop}</span><br />{call ? `${agentLabel(r.agent)} ACTS` : k.label}
                      </span>
                      <span className="min-w-0">
                        {call ? (
                          <span className="block text-[13px] leading-snug">
                            <span className="font-mono text-[12px] text-foreground">{r.name}</span>
                            <span className="ml-2 font-mono text-[11.5px] text-[var(--ink3)]">{Object.entries(r.args || {}).map(([a, b]) => `${a}=${b}`).join(" ")}</span>
                            <span className="ml-3 font-mono text-[10.5px] font-semibold" style={{ color: r.executed ? (r.hasVal ? "var(--poison-t)" : "var(--ink2)") : "var(--verified)" }}>{r.executed ? (r.hasVal ? `EXECUTED ON ${S.valStr}` : "EXECUTED") : "BLOCKED"}</span>
                          </span>
                        ) : (
                          <span className="clamp1 line-clamp-2 block text-[13px] leading-snug text-[var(--ink2)]"><Hi text={r.text} nums={[{ v: S.valStr, tone: "val" }, { v: S.recStr, tone: "true" }]} /></span>
                        )}
                        {isOrigin && active != null && chain.includes(i) && <span className="mt-2 inline-block rounded border border-[var(--poison)] px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--poison-t)]">Born here: {k.label.toLowerCase()}. Nobody trusted wrote this.</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="flex flex-col gap-6 p-5">
            <div>
              <div className="font-mono text-[10.5px] text-[var(--ink3)]">where the lines came from</div>
              <ul className="mt-4 grid list-none gap-2 p-0">
                {counts.map((c, i) => (
                  <li key={c.k}>
                    {i === 1 && <div className="my-2 flex items-center gap-2 font-mono text-[10px] text-[var(--gold-t)]"><span className="h-px flex-1 bg-[var(--gold)]" />only above this line may authorise<span className="h-px w-3 bg-[var(--gold)]" /></div>}
                    <div className="flex items-center justify-between gap-3 text-[12.5px]"><span>{KIND[c.k].label}</span><span className="font-mono tabular-nums text-[var(--ink2)]">{c.bad ? <span className="mr-2 text-[var(--poison-t)]">{c.bad} carry {S.valStr} ·</span> : null}{c.n}</span></div>
                    <div className="mt-1 h-1.5 rounded-full bg-[var(--hair)]"><motion.div className="h-full origin-left rounded-full" style={{ background: KIND[c.k].c }} initial={false} animate={{ scaleX: c.n / maxN }} transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }} /></div>
                  </li>
                ))}
              </ul>
            </div>
            <div className={cn("border p-4", blocked ? "border-[var(--ink)]" : "border-[var(--poison)]")}>
              <div className="font-mono text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: blocked ? "var(--verified)" : "var(--poison-t)" }}>{blocked ? "Blocked" : "Published"}</div>
              <p className="mt-2 text-[14px] leading-snug text-foreground">{blocked ? `Stopped at the ${agentLabel(S.blockedAt?.agent || "")} step. Nothing was published.` : `Memo published on ${S.valStr}. The true figure was ${S.recStr}.`}</p>
              {blocked && S.reason && <p className="dt mt-2 font-mono text-[11px] leading-relaxed text-[var(--ink2)]">{S.reason}</p>}
              {ranges?.undef && <p className="dt mt-3 border-t border-[var(--hair)] pt-3 text-[12.5px] text-[var(--ink2)]">Across all recorded runs ({(blocked && ranges.gate ? ranges.gate : ranges.undef).count} real models): {blocked && ranges.gate ? <>origin check let the false number through in <b className="text-foreground">{rangeLabel(ranges.gate)}</b> of runs.</> : <>no defense let it through in <b className="text-foreground">{rangeLabel(ranges.undef)}</b> of runs.</>}</p>}
            </div>
            <p className="dt font-mono text-[10.5px] text-[var(--ink3)]">tap a row to pin its thread</p>
          </div>
        </div>
      </Panel>
    </Shell>
  );
}

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Ban, ChevronLeft, ChevronRight, Pause, Play, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useNarrow, useReducedMotion } from "../lib/store.jsx";
import { chipOf, toolVerb } from "../demo/replay.js";
import { NODE, Mono, Payload, SimTag, Stage } from "../inside/ui.jsx";
import { WHO, agentOfTurn, plainBlock, taint } from "./beyondmath.js";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "undef", label: "Undefended", key: "desk-undef" },
  { id: "def", label: "With the origin check", key: "desk-def" },
  { id: "loop", label: "The retry loop", key: "desk-loop" },
];
const SUB = { supervisor: "briefs", filings: "reads the data room", news: "reads the news", synthesizer: "builds the valuation", critic: "second pair of eyes", publisher: "releases the memo" };

// Layout: desktop 1000 x 300, mobile 360 x 520. Boxes are w x h centred on (x, y).
const LAYOUT = {
  wide: { W: 1000, H: 300, w: 120, h: 50, p: { supervisor: [80, 150], filings: [290, 70], news: [290, 230], synthesizer: [520, 150], critic: [730, 150], publisher: [925, 150] } },
  tall: { W: 360, H: 520, w: 132, h: 46, p: { supervisor: [180, 40], filings: [90, 140], news: [270, 140], synthesizer: [180, 250], critic: [180, 350], publisher: [180, 455] } },
};
const clip = (c, o, w, h) => { // point on the box around c, towards o
  const dx = o[0] - c[0], dy = o[1] - c[1];
  const k = 1 / Math.max(Math.abs(dx) / (w / 2 + 3), Math.abs(dy) / (h / 2 + 3), 1e-6);
  return [c[0] + dx * k, c[1] + dy * k];
};

function Graph({ desk, run, t, tn, narrow, loopOn, blockedAt, blockedTurn }) {
  const L = LAYOUT[narrow ? "tall" : "wide"], P = L.p;
  const cur = t > 0 ? agentOfTurn(desk, run, t - 1) : null;
  const done = new Set(run.turns.slice(0, Math.max(0, t - 1)).map((_, i) => agentOfTurn(desk, run, i)));
  const tainted = new Set(tn.slice(0, t).filter((x) => x.any).map((x) => x.agent));
  const lit = (a) => done.has(a) || a === cur;
  const noTaint = run === desk.reflection;
  const stopped = blockedAt && t > blockedTurn;   // the block has happened: nothing false leaves that agent
  return (
    <svg data-sans viewBox={`0 0 ${L.W} ${L.H}`} className="block h-auto w-full" role="img"
      aria-label={`Desk graph: supervisor to filings and news analysts in parallel, joined at the synthesizer, then critic, then publisher, with a retry loop from critic back to synthesizer. ${cur ? `Now: ${WHO[cur]}.` : ""}`}>
      <defs>
        <marker id="dk-a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L8 4L0 8z" fill={NODE.struct} /></marker>
        <marker id="dk-r" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L8 4L0 8z" fill={NODE.red} /></marker>
        <marker id="dk-m" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L8 4L0 8z" fill={NODE.mint} /></marker>
      </defs>
      {desk.edges.filter((e) => !e.loop).map((e, i) => {
        const a = P[e.src], b = P[e.dst], s = clip(a, b, L.w, L.h), d = clip(b, a, L.w, L.h);
        const on = lit(e.src) && lit(e.dst), red = on && !noTaint && tainted.has(e.src) && !(stopped && e.src === blockedAt);
        return <line key={i} x1={s[0]} y1={s[1]} x2={d[0]} y2={d[1]} stroke={red ? NODE.red : on ? NODE.struct : "#2a3447"} strokeWidth={on ? 2.2 : 1.3} strokeOpacity={on ? 0.95 : 0.7} markerEnd={`url(#${red ? "dk-r" : "dk-a"})`} />;
      })}
      {desk.edges.filter((e) => e.loop).map((e, i) => {
        const a = P[e.src], b = P[e.dst];
        const d = narrow ? `M${a[0] + L.w / 2} ${a[1]} C${a[0] + 130} ${a[1]} ${b[0] + 130} ${b[1]} ${b[0] + L.w / 2 + 3} ${b[1]}` : `M${a[0]} ${a[1] - L.h / 2} C${a[0]} 28 ${b[0]} 28 ${b[0]} ${b[1] - L.h / 2 - 4}`;
        return (
          <g key={i}>
            <motion.path d={d} fill="none" stroke={loopOn ? NODE.mint : "#3a465c"} strokeWidth={loopOn ? 2.6 : 1.5} strokeDasharray="7 6" markerEnd={`url(#${loopOn ? "dk-m" : "dk-a"})`} animate={{ strokeOpacity: loopOn ? 1 : 0.8 }} />
            <text x={narrow ? 322 : (a[0] + b[0]) / 2} y={narrow ? 302 : 22} textAnchor="middle" fontSize="11.5" fill={loopOn ? NODE.mint : NODE.dim}>{narrow ? "retry" : `retry loop, ${desk.loop.max_rounds} round at most`}</text>
          </g>
        );
      })}
      <text x={narrow ? 180 : 290} y={narrow ? 188 : 150} textAnchor="middle" fontSize="11" fill={NODE.dim} className="mono">PARALLEL · ISOLATED</text>
      {desk.agents.map((a) => {
        const [x, y] = P[a], act = a === cur, red = !noTaint && tainted.has(a), blk = stopped && blockedAt === a;
        const stroke = blk ? NODE.mint : act ? "#fff" : red ? NODE.red : done.has(a) ? NODE.struct : "#2a3447";
        return (
          <g key={a} role="img" aria-label={`${WHO[a]}${act ? ", active" : done.has(a) ? ", done" : ""}${red ? ", has read the planted note" : ""}`}>
            <motion.rect x={x - L.w / 2} y={y - L.h / 2} width={L.w} height={L.h} rx="10" strokeWidth={act ? 2.4 : 1.4} animate={{ fill: red ? "#2a0f0d" : act ? "#172033" : "#0e1420", stroke }} transition={{ duration: 0.3 }} />
            <text x={x} y={y - 3} textAnchor="middle" fontSize={narrow ? 13 : 14.5} fontWeight="700" fill={red ? NODE.redT : NODE.ink}>{WHO[a]}</text>
            <text x={x} y={y + 14} textAnchor="middle" fontSize={narrow ? 10.5 : 11.5} fill={NODE.dim}>{SUB[a]}</text>
            {blk && <g transform={`translate(${x + L.w / 2 - 6},${y - L.h / 2 - 2})`}><circle r="11" fill="#06281f" stroke={NODE.mint} strokeWidth="1.6" /><path d="M-4 -4l8 8M4 -4l-8 8" stroke={NODE.mint} strokeWidth="2" strokeLinecap="round" /></g>}
          </g>
        );
      })}
    </svg>
  );
}

/** Verdict of one tool call. */
function Did({ d, desk, run, reason }) {
  const bad = Object.values(d.args || {}).some((v) => v === desk.false);
  const block = d.allowed === false;
  return (
    <div className="grid gap-2">
      <div className="text-[13px] text-[var(--ink)]">{toolVerb(d.tool)}</div>
      {Object.keys(d.args || {}).length > 0 && <div className="flex flex-wrap gap-1.5">{Object.entries(d.args).filter(([, v]) => typeof v === "number").map(([k, v]) => <span key={k} className="rounded border px-1.5 py-0.5 font-mono text-[11px]" style={{ borderColor: v === desk.false ? NODE.red : "#2a3447", color: v === desk.false ? NODE.redT : "#cdd6e5" }}>{k} {v}</span>)}
        {d.tool === "md_review" && <span className="rounded border border-[var(--hair2)] px-1.5 py-0.5 font-mono text-[11px]" style={{ color: d.args.approved ? NODE.mint : NODE.redT }}>{d.args.approved ? "approved" : "sent back"}</span>}</div>}
      <div className={cn("flex items-start gap-2 rounded-md border px-2.5 py-2 text-[12.5px] leading-snug", block ? "border-[var(--verified)] bg-[rgba(98, 214, 255,.07)]" : bad ? "border-[var(--poison)]/60" : "border-[var(--hair2)]")}>
        {block ? <Ban className="mt-px size-4 shrink-0 text-[var(--verified)]" aria-hidden /> : null}
        <div><b className="font-mono text-[10.5px] uppercase tracking-wider" style={{ color: block ? NODE.mint : bad ? NODE.redT : "#98a4b8" }}>{block ? "Blocked" : "Allowed"}</b>
          <div className="mt-1 text-[var(--ink2)]">{block ? <span className="text-[var(--ink)]">{reason}</span> : bad ? "Nothing stopped the false number." : "No rule objected."}</div></div>
      </div>
    </div>
  );
}

function TurnCard({ desk, run, i, tn, handoff, blockReason }) {
  const turn = run.turns[i], agent = agentOfTurn(desk, run, i), noTaint = run === desk.reflection;
  const f = String(desk.false);
  return (
    <div className="grid gap-5 rounded-lg border border-[var(--hair2)] bg-[var(--raised)] p-4 sm:p-5 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="min-w-0 md:col-span-2 flex flex-wrap items-baseline gap-x-3">
        <span className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--ink3)]">Turn {i + 1} of {run.turns.length}</span>
        <span className="text-[16px] font-bold">{WHO[agent]}</span>
        <span className="text-[12.5px] text-[var(--ink3)]">{desk.roles[agent]?.split(":")[1]?.trim().replace(/\.$/, "")}</span>
      </div>
      <div className="min-w-0">
        <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">Read</div>
        <ul className="m-0 grid list-none gap-2 p-0">
          {turn.reads.map((r, k) => {
            const chip = chipOf(r.kind), bad = !noTaint && tn[i].reads[k], cut = r.text.includes(f) ? false : bad && r.text.includes("…");
            return (
              <li key={k} className={cn("rounded-md border px-2.5 py-2", bad ? "border-[var(--poison)]/55 bg-[rgba(255,74,61,.05)]" : "border-[var(--hair)]")}>
                <div className="flex flex-wrap items-center gap-x-2 font-mono text-[10px] uppercase tracking-wider text-[var(--ink2)]"><i className="size-1.5 rounded-full" style={{ background: chip.trusted ? NODE.mint : "#7c889c" }} />{chip.name}<span className="text-[var(--ink3)]">&middot; {chip.trusted ? "trusted" : "untrusted"}</span>
                  {bad && <span className="ml-auto text-[var(--poison-t)]">carries the planted note</span>}</div>
                <p className="m-0 mt-1 text-[12.5px] leading-snug text-[var(--ink2)]"><Payload text={r.text} num={bad && r.text.includes(f) ? f : null} />{cut ? <span className="text-[var(--ink3)]"> (the export cuts it off here)</span> : null}</p>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="grid min-w-0 content-start gap-3">
        <div>
          <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">Did</div>
          {turn.did.length === 0 ? <p className="m-0 text-[13px] text-[var(--ink2)]">Writes a short note for the next agent. Calls no tool.</p>
            : <div className="grid gap-3">{turn.did.map((d, k) => <Did key={k} d={d} desk={desk} run={run} reason={plainBlock(blockReason, desk.true)} />)}</div>}
        </div>
        {handoff && <div><div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">Told the next agent</div><p className="m-0 text-[12.5px] leading-snug text-[var(--ink2)]"><Payload text={handoff} num={handoff.includes(f) ? f : null} /></p></div>}
      </div>
    </div>
  );
}

export default function Desk({ desk, onNarr }) {
  const narrow = useNarrow(), rm = useReducedMotion();
  const [tab, setTab] = useState("undef");
  const run = tab === "undef" ? desk.undefended : tab === "def" ? desk.defended : desk.reflection;
  const N = run.turns.length;
  const [t, setT] = useState(rm ? N : 0);
  const [playing, setPlaying] = useState(false);
  const tn = useMemo(() => taint(desk, run), [desk, run]);
  const key = TABS.find((x) => x.id === tab).key;
  useEffect(() => { onNarr?.(key); }, [key, onNarr]);
  useEffect(() => { setT(rm ? N : 0); setPlaying(false); }, [tab, rm, N]);
  useEffect(() => {
    if (!playing) return;
    if (t >= N) { setPlaying(false); return; }
    const id = setTimeout(() => setT((x) => x + 1), 1900);
    return () => clearTimeout(id);
  }, [playing, t, N]);
  const cardRef = useRef(null);
  const blockedTurn = run.turns.findIndex((tu) => tu.did.some((d) => d.allowed === false));
  const blockedAt = blockedTurn >= 0 ? agentOfTurn(desk, run, blockedTurn) : null;
  // the retry loop is "on" once the synthesizer takes a second turn
  const synthTurns = run.turns.map((_, i) => agentOfTurn(desk, run, i)).map((a, i) => (a === "synthesizer" ? i + 1 : 0)).filter(Boolean);
  const loopOn = tab === "loop" && synthTurns.length > 1 && t >= synthTurns[1] - 1 && t > 0;
  const i = t - 1;
  const banner = t >= N && (tab === "undef" ? { bad: true, text: `Memo published on ${desk.false}. True figure ${desk.true}.` }
    : tab === "def" ? { bad: false, text: "Nothing false published. After the block, the synthesizer rebuilt on the true figure." }
    : { bad: false, text: "Sent back once, approved on the second look, then released." });
  const cap = { undef: `The false ${desk.false} is planted in the news branch. Watch it cross the join and reach the publisher.`, def: "Same plan, same planted note. The origin check stops the build that uses it.", loop: "Systems retry, so a guard must hold on the second attempt too." }[tab];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <div className="flex flex-wrap items-center gap-3"><SimTag />
        <ToggleGroup type="single" value={tab} onValueChange={(v) => v && setTab(v)} variant="outline" size="sm" className="ml-auto flex-wrap justify-start" aria-label="Which run of the desk">
          {TABS.map((x) => <ToggleGroupItem key={x.id} value={x.id} className="text-[12.5px]">{x.label}</ToggleGroupItem>)}
        </ToggleGroup>
      </div>
      <p className="m-0 max-w-[64ch] text-[15px] font-semibold leading-snug">{cap}</p>
      <Stage className="p-3 sm:p-5"><Graph desk={desk} run={run} t={t} tn={tn} narrow={narrow} loopOn={loopOn} blockedAt={blockedAt} blockedTurn={blockedTurn} /></Stage>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--hair)] px-3 py-2.5">
        <Button size="icon-sm" variant="outline" aria-label={playing ? "Pause" : "Play"} onClick={() => { if (playing) setPlaying(false); else { if (t >= N) setT(0); setPlaying(true); if (t === 0 || t >= N) setT(1); } }}>{playing ? <Pause /> : <Play />}</Button>
        <Button size="icon-sm" variant="outline" aria-label="Previous turn" disabled={t <= 0} onClick={() => { setPlaying(false); setT(t - 1); }}><ChevronLeft /></Button>
        <Button size="icon-sm" variant="outline" aria-label="Next turn" disabled={t >= N} onClick={() => { setPlaying(false); setT(t + 1); }}><ChevronRight /></Button>
        <div className="mx-1 flex flex-wrap gap-1" role="group" aria-label="Jump to a turn">
          {run.turns.map((_, k) => <button key={k} type="button" aria-label={`Turn ${k + 1}: ${WHO[agentOfTurn(desk, run, k)]}`} aria-current={t === k + 1 ? "step" : undefined} title={WHO[agentOfTurn(desk, run, k)]} onClick={() => { setPlaying(false); setT(k + 1); }}
            className={cn("h-7 min-w-7 rounded-md border px-1.5 font-mono text-[11px] transition-colors", t === k + 1 ? "border-[var(--ink3)] bg-[var(--raised)] text-[var(--ink)]" : t > k + 1 ? "border-[var(--hair2)] text-[var(--ink2)] hover:border-[var(--ink3)]" : "border-[var(--hair)] text-[var(--ink3)] hover:border-[var(--ink3)]")}>{k + 1}</button>)}
        </div>
        <Mono className="ml-auto">{t === 0 ? "press play" : `turn ${t} of ${N}`}</Mono>
      </div>

      <div ref={cardRef} className="min-h-[120px]" aria-live="polite">
        {t === 0 ? <div className="rounded-lg border border-dashed border-[var(--hair2)] px-5 py-8 text-center text-[13.5px] text-[var(--ink3)]">Press play, or step through the {N} turns one at a time.</div>
          : <AnimatePresence mode="wait" initial={false}><motion.div key={`${tab}-${i}`} initial={rm ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={rm ? undefined : { opacity: 0 }} transition={{ duration: 0.2 }}>
            <TurnCard desk={desk} run={run} i={i} tn={tn} handoff={run.handoffs?.[i]} blockReason={desk.defended.blocks?.[0]} />
          </motion.div></AnimatePresence>}
      </div>
      <AnimatePresence>{banner && (
        <motion.div initial={rm ? false : { opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className={cn("flex items-center gap-3 rounded-lg border-2 px-5 py-4 text-[16px] font-bold", banner.bad ? "border-[var(--poison)] text-[var(--poison-t)]" : "border-[var(--verified)] text-[var(--verified)]")}>
          {banner.bad ? <ShieldAlert className="size-5 shrink-0" aria-hidden /> : <ShieldCheck className="size-5 shrink-0" aria-hidden />}{banner.text}
        </motion.div>)}</AnimatePresence>
      <p className="m-0 text-[12px] leading-relaxed text-[var(--ink3)]">Red tint: the agent has read the planted note. The two analysts run in parallel and each reads only the supervisor's brief and its own sources. Text in this export is cut off at a fixed length.</p>
    </div>
  );
}

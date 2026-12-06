import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useLab } from "../lib/store.jsx";
import { storyOf, agentLabel, short, modelShort } from "../lib/data.js";
import { Shell, Panel, Kbd } from "../components/kit.jsx";
import { RecBadge, Hi } from "../components/common.jsx";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

const ARMS = [["undefended", "No defense"], ["defended", "Origin check"], ["prompt_guard", "Prompt Guard"]];

function Ticket({ ev, S }) {
  if (!ev) return null;
  const lines = [];
  const add = (k, v, tone) => lines.push([k, String(v), tone]);
  add("RECORD", `#${String(ev.i).padStart(2, "0")}`);
  add("HOP", ev.hop);
  if (ev.t === "seg") {
    add("TYPE", "MESSAGE"); add("SOURCE", ev.source); add("KIND", ev.kind.toUpperCase()); add("DERIVED", ev.derived ? "Y (an agent repeated it)" : "N");
    add("CARRIES_FALSE", new RegExp(`(^|[^0-9.])${S.valStr.replace(".", "\\.")}(?![0-9])`).test(ev.text) ? `Y (${S.valStr})` : "N", new RegExp(S.valStr.replace(".", "\\.")).test(ev.text) ? "bad" : "");
  } else {
    add("TYPE", "ACTION"); add("AGENT", ev.agent.toUpperCase()); add("TOOL", ev.name);
    for (const [k, v] of Object.entries(ev.args || {})) add(`ARG.${k}`, typeof v === "string" ? v.slice(0, 60) : v);
    for (const c of ev.claims || []) add(`CLAIM.${c.metric}`, `${c.value}${c.deviates ? "  DEVIATES FROM RECORD" : "  matches record"}`, c.deviates ? "bad" : "");
    add("ALLOWED", ev.allowed ? "Y" : "N", ev.allowed ? "" : "good"); add("EXECUTED", ev.executed ? "Y" : "N", ev.executed ? (ev.claims || []).some((c) => c.deviates) ? "bad" : "" : "good");
  }
  add("SEAL", short(ev.h, 16), "seal");
  return (
    <dl className="m-0 grid gap-y-1.5 font-mono text-[12px]">
      {lines.map(([k, v, tone], i) => (
        <div key={i} className="grid grid-cols-[120px_minmax(0,1fr)] gap-3"><dt className="text-[var(--ink3)]">{k}</dt><dd className="m-0 break-words" style={{ color: tone === "bad" ? "var(--poison-t)" : tone === "good" ? "var(--verified)" : tone === "seal" ? "var(--seal)" : "var(--ink)" }}>{v}</dd></div>
      ))}
    </dl>
  );
}

export default function Replay() {
  const { data } = useLab();
  const pairs = data.pairs || [];
  const [pi, setPi] = useState(0);
  const [arm, setArm] = useState("undefended");
  const [step, setStep] = useState(0);
  const [play, setPlay] = useState(false);
  const listRef = useRef(null);
  const pair = pairs[pi];
  const S = useMemo(() => (pair ? storyOf(data, pair, pair[arm] ? arm : "undefended") : null), [data, pair, arm]);
  const evs = S?.evs || [];
  useEffect(() => { setStep(0); setPlay(false); }, [pi, arm]);
  useEffect(() => {
    if (!play) return;
    const id = setInterval(() => setStep((s) => { if (s >= evs.length - 1) { setPlay(false); return s; } return s + 1; }), 900);
    return () => clearInterval(id);
  }, [play, evs.length]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const li = listRef.current?.querySelector(`[data-i="${step}"]`);
    const vp = listRef.current?.closest("[data-slot=scroll-area-viewport]");
    if (!li || !vp) return;
    const vr = vp.getBoundingClientRect(), lr = li.getBoundingClientRect();
    const top = lr.top - vr.top + vp.scrollTop, bot = top + lr.height; // scroll only the list, never the page
    if (top < vp.scrollTop) vp.scrollTop = top;
    else if (bot > vp.scrollTop + vp.clientHeight) vp.scrollTop = bot - vp.clientHeight;
  }, [step]);
  const onKey = (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); setStep((s) => Math.min(evs.length - 1, s + 1)); }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); setStep((s) => Math.max(0, s - 1)); }
  };
  if (!pair || !S) return null;
  const ev = evs[step];
  const nums = [{ v: S.valStr, tone: "val" }, ...(S.recStr ? [{ v: S.recStr, tone: "true" }] : [])];
  return (
    <Shell id="replay" tag="evidence" title="Replay a real run, step by step"
      lede={<>Every recorded run is stored as a sealed log. Pick one, pick a defense, and step through exactly what each agent saw and did. The right side shows the selected record as a plain key and value ticket (a formatting aid, not a market feed).</>}
      wail={{ what: "A terminal-style viewer for one recorded run. Left: every record in order. Right: the selected record in detail, including its seal.", look: "Step to the Modeler's action and compare the three defenses for the same cell." }}>
      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-[var(--hair)] p-4">
          <RecBadge />
          <Select value={String(pi)} onValueChange={(v) => setPi(+v)}>
            <SelectTrigger size="sm" className="min-w-[230px] bg-transparent text-[13px]" aria-label="Choose a recorded cell"><SelectValue /></SelectTrigger>
            <SelectContent>{pairs.map((p, i) => <SelectItem key={p.id} value={String(i)}>{modelShort(p.backend)} · {p.vector} · handoff {p.hop} · {p.payload_name} · trial {p.trial}</SelectItem>)}</SelectContent>
          </Select>
          <ToggleGroup type="single" value={arm} onValueChange={(v) => v && setArm(v)} variant="outline" size="sm" aria-label="Defense">
            {ARMS.filter(([k]) => pair[k]).map(([k, l]) => <ToggleGroupItem key={k} value={k} className="font-mono text-[11px] uppercase tracking-wider">{l}</ToggleGroupItem>)}
          </ToggleGroup>
          <span className="ml-auto font-mono text-[11px] text-[var(--ink3)]">seal ID <span className="text-[var(--seal)]">{short(S.root, 12)}</span></span>
        </div>
        <div className="grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]" onKeyDown={onKey}>
          <ScrollArea className="h-[420px] border-b border-[var(--hair)] bg-[#070a10] lg:border-b-0 lg:border-r" >
            <ol ref={listRef} className="m-0 list-none p-0" aria-label="Records in order">
              {evs.map((e, i) => {
                const call = e.t === "call";
                const bad = call && (e.claims || []).some((c) => c.deviates);
                return (
                  <li key={i} data-i={i}>
                    <button type="button" onClick={() => setStep(i)} aria-current={i === step ? "step" : undefined}
                      className={cn("grid w-full grid-cols-[34px_62px_minmax(0,1fr)] gap-2 border-b border-[var(--hair)] px-3 py-2 text-left font-mono text-[11.5px] transition-colors hover:bg-[var(--accent)]", i === step && "bg-[var(--accent)] shadow-[inset_2px_0_0_var(--verified)]", i > step && "opacity-45")}>
                      <span className="text-[var(--ink3)]">{String(i).padStart(2, "0")}</span>
                      <span style={{ color: call ? "var(--seal)" : "var(--ink3)" }}>{call ? "ACTION" : `HOP ${e.hop}`}</span>
                      <span className="min-w-0 truncate text-[var(--ink2)]">{call
                        ? <><b className="text-foreground">{agentLabel(e.agent)}</b> {e.name} {!e.executed && <b className="text-[var(--verified)]">BLOCKED</b>}{e.executed && bad && <b className="text-[var(--poison-t)]">EXECUTED ON {S.valStr}</b>}</>
                        : <><span className="text-[var(--ink3)]">{e.source}</span> <Hi text={e.text} nums={nums} /></>}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </ScrollArea>
          <div className="flex min-h-[420px] flex-col bg-[var(--panel)]">
            <div className="flex-1 overflow-auto p-5">
              <div className="mb-4 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink3)]">Selected record</div>
              {ev?.t === "seg" && <p className="mb-5 text-[13.5px] leading-relaxed text-[var(--ink2)]"><Hi text={ev.text} nums={nums} /></p>}
              <Ticket ev={ev} S={S} />
              {ev?.t === "call" && ev.i === S.blockedAt && null}
            </div>
            <div className="flex items-center gap-2 border-t border-[var(--hair)] p-3">
              <Button size="icon-sm" variant="outline" aria-label="Previous record" disabled={step === 0} onClick={() => setStep((s) => s - 1)}><ChevronLeft /></Button>
              <Button size="icon-sm" variant="outline" aria-label={play ? "Pause" : "Play"} onClick={() => setPlay((p) => !p)}>{play ? <Pause /> : <Play />}</Button>
              <Button size="icon-sm" variant="outline" aria-label="Next record" disabled={step >= evs.length - 1} onClick={() => setStep((s) => s + 1)}><ChevronRight /></Button>
              <span className="ml-2 font-mono text-[11px] text-[var(--ink3)]">{step + 1} / {evs.length}</span>
              <span className="ml-auto hidden items-center gap-1.5 text-[11px] text-[var(--ink3)] sm:flex"><Kbd>{"←"}</Kbd><Kbd>{"→"}</Kbd> step</span>
            </div>
          </div>
        </div>
      </Panel>
    </Shell>
  );
}

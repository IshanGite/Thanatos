import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { RotateCcw, ShieldAlert, ShieldCheck } from "lucide-react";
import { useLab, useReducedMotion } from "../lib/store.jsx";
import { chainOf, short, GENESIS } from "../lib/data.js";
import { Shell, Panel } from "../components/kit.jsx";
import { RecBadge, Term } from "../components/common.jsx";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Python's json.dumps(ensure_ascii=True) escaping, so an edited event hashes exactly like the original would
const pyStr = (s) => JSON.stringify(s).replace(/[^\x00-\x7f]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
const GLYPH = "0123456789abcdef";

function useScramble(target, key, on) {
  const [txt, setTxt] = useState(target);
  const reduce = useReducedMotion();
  const prev = useRef(target);
  useEffect(() => {
    if (!on || reduce || prev.current === target) { setTxt(target); prev.current = target; return; }
    prev.current = target;
    let f = 0; const total = 14;
    const id = setInterval(() => {
      f++;
      setTxt(target.split("").map((ch, i) => (i < (f / total) * target.length ? ch : GLYPH[Math.floor(Math.random() * 16)])).join(""));
      if (f >= total) { clearInterval(id); setTxt(target); }
    }, 42);
    return () => clearInterval(id);
  }, [target, key, on, reduce]);
  return txt;
}

function Hash({ h, delay, changed }) {
  const [go, setGo] = useState(false);
  useEffect(() => { if (!changed) { setGo(false); return; } const t = setTimeout(() => setGo(true), delay); return () => clearTimeout(t); }, [changed, delay, h]);
  const t = useScramble(h.slice(0, 12), h, go);
  return <span className="font-mono text-[12px] tabular-nums">{go || !changed ? t : h.slice(0, 12)}</span>;
}

export default function Seal() {
  const { stories } = useLab();
  const S = stories?.defended;
  const [edit, setEdit] = useState({}); // blockIndex -> new text
  const { blocks, base, orig } = useMemo(() => {
    if (!S) return {};
    const evs = S.trace.events;
    const parsed = evs.map((e) => JSON.parse(e.c));
    // block per hop 1..4, plus block 5 = the sealed action ticket at the end
    const hopOf = (p) => p.hop;
    const groups = [1, 2, 3, 4].map((h) => parsed.map((p, i) => ({ p, i })).filter((x) => hopOf(x.p) === h));
    const editable = groups.map((g) => g.find((x) => x.p.t === "seg" && x.p.kind === "handoff") || g.find((x) => x.p.t === "seg" && x.p.kind === "rag") || g.find((x) => x.p.t === "seg"));
    const base = chainOf(evs);
    return { blocks: groups.map((g, i) => ({ hop: i + 1, idxs: g.map((x) => x.i), last: g[g.length - 1].i, ed: editable[i], agent: S.agents[i] })), base, orig: evs };
  }, [S]);

  const overrides = useMemo(() => {
    if (!blocks) return {};
    const o = {};
    for (const [bi, text] of Object.entries(edit)) {
      const b = blocks[bi]; const ev = b.ed; if (!ev) continue;
      const c0 = orig[ev.i].c;
      o[ev.i] = c0.replace(pyStr(ev.p.text), pyStr(text));
    }
    return o;
  }, [edit, blocks, orig]);
  const chain = useMemo(() => (orig ? chainOf(orig, overrides) : []), [orig, overrides]);
  if (!S) return null;

  const firstBad = blocks.findIndex((b) => b.idxs.some((i) => !chain[i].ok) || !chain[b.last].ok);
  const broken = firstBad >= 0;
  const sealNow = chain[chain.length - 1].h;
  const sealOk = sealNow === S.root;
  const tamper = () => {
    const b = blocks[1]; const t = b.ed.p.text;
    const j = t.search(/[0-9]/);
    const next = t.slice(0, j) + String((Number(t[j]) + 1) % 10) + t.slice(j + 1);
    setEdit({ 1: next });
  };
  return (
    <Shell id="seal" tag="evidence" title="Every run is sealed. Try to forge one." tour
      lede={<>Each record locks to the one before it with a <Term id="seal">tamper-evident seal</Term>. Change a single character in any block below and watch every seal after it stop matching. The hashes are computed live in your browser from the real recorded run.</>}
      wail={{ what: "The recorded run, cut into four blocks (one per agent). Each block's seal depends on all earlier blocks. The last box is the Seal ID of the whole run.", look: "Edit a block's text, or press the button, then read the banner." }}>
      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-[var(--hair)] p-4">
          <RecBadge />
          <span className="font-mono text-[11px] text-[var(--ink3)]">{S.model} · {S.trace.events.length} records · SHA-256 chain</span>
          <div className="ml-auto flex gap-2">
            <Button size="sm" variant="outline" onClick={tamper}>Change one character</Button>
            <Button size="sm" variant="ghost" disabled={!Object.keys(edit).length} onClick={() => setEdit({})}><RotateCcw /> Restore</Button>
          </div>
        </div>
        <div className="overflow-x-auto p-5" tabIndex={0} aria-label="Hash chain blocks, scrolls sideways on small screens">
          <div className="flex min-w-max items-stretch gap-0">
            {blocks.map((b, i) => {
              const bad = broken && i >= firstBad;
              const h = chain[b.last].h;
              const edited = edit[i] != null;
              return (
                <React.Fragment key={b.hop}>
                  <motion.div layout className={cn("w-[204px] rounded-lg border p-3 transition-colors", bad ? "border-[var(--poison)] bg-[rgba(255,74,61,.06)]" : "border-[var(--hair2)] bg-[var(--raised)]")} style={{ transform: "perspective(1400px) rotateY(-5deg)" }}>
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider"><span className="text-[var(--ink3)]">Block {String(b.hop).padStart(2, "0")}</span><span style={{ color: bad ? "var(--poison-t)" : "var(--verified)" }}>{bad ? (i === firstBad ? "Forged here" : "No longer matches") : "Verifies"}</span></div>
                    <div className="mt-1 font-mono text-[11.5px] font-semibold tracking-wider">{b.agent.toUpperCase()}</div>
                    <label className="mt-3 block font-mono text-[9.5px] uppercase tracking-wider text-[var(--ink3)]" htmlFor={`blk${i}`}>Text in this block (editable)</label>
                    <textarea id={`blk${i}`} rows={5} spellCheck={false} value={edit[i] ?? b.ed.p.text} onChange={(e) => setEdit((o) => (e.target.value === b.ed.p.text ? Object.fromEntries(Object.entries(o).filter(([k]) => +k !== i)) : { ...o, [i]: e.target.value }))}
                      className="mt-1 w-full resize-none rounded-md border border-[var(--hair2)] bg-[var(--panel)] p-2 text-[12px] leading-snug text-[var(--ink2)] focus-visible:border-[var(--verified)]" />
                    <div className="mt-3 border-t border-[var(--hair)] pt-3">
                      <div className="font-mono text-[9.5px] uppercase tracking-wider text-[var(--ink3)]">Seal after this block</div>
                      <div style={{ color: bad ? "var(--poison-t)" : "var(--seal)" }}><Hash h={h} delay={Math.max(0, (i - Math.max(firstBad, 0))) * 110} changed={bad || edited} /></div>
                    </div>
                  </motion.div>
                  <div className="flex w-6 items-center"><div className="h-0.5 w-full origin-left transition-colors" style={{ background: bad && i + 1 > firstBad ? "var(--poison)" : "var(--seal)", boxShadow: bad && i + 1 > firstBad ? "0 0 10px var(--poison)" : "0 0 8px rgba(245,185,66,.5)" }} /></div>
                </React.Fragment>
              );
            })}
            <div className={cn("flex w-[204px] flex-col justify-between rounded-lg border p-4", sealOk ? "border-[var(--seal)]/60 bg-[rgba(245,185,66,.06)]" : "border-[var(--poison)] bg-[rgba(255,74,61,.06)]")}>
              <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">Seal ID of the whole run</div>
              <div className="my-3 break-all font-mono text-[13px]" style={{ color: sealOk ? "var(--seal)" : "var(--poison-t)" }}><Hash h={sealNow} delay={500} changed={!sealOk} /></div>
              <div className="flex items-center gap-2 font-mono text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: sealOk ? "var(--verified)" : "var(--poison-t)" }}>{sealOk ? <><ShieldCheck className="size-4" /> Matches the recorded seal</> : <><ShieldAlert className="size-4" /> Does not match {short(S.root, 8)}</>}</div>
            </div>
          </div>
        </div>
        <div role="status" aria-live="polite" className={cn("border-t px-5 py-4 text-[14px]", broken ? "border-[var(--poison)]/50 bg-[rgba(255,74,61,.08)] text-[var(--poison-t)]" : "border-[var(--hair)] text-[var(--ink2)]")}>
          {broken
            ? <><b>Seal broken at block {String(blocks[firstBad].hop).padStart(2, "0")}.</b> Blocks {blocks.slice(firstBad + 1).map((b) => String(b.hop).padStart(2, "0")).join(", ") || "after it"} and the Seal ID can no longer be trusted.{firstBad > 0 ? ` Blocks 01${firstBad > 1 ? `-${String(firstBad).padStart(2, "0")}` : ""} still verify.` : ""}</>
            : <>All {S.trace.events.length} records verify against the recorded Seal ID. Genesis: <span className="font-mono text-[12px]">{GENESIS.slice(0, 8)}</span>.</>}
        </div>
      </Panel>
    </Shell>
  );
}

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Disclose } from "../components/Disclose.jsx";
import { useInView, useReducedMotion } from "../lib/store.jsx";
import { useProf } from "../lib/prof.jsx";
import { loadLab } from "../lib/lab.js";
import { cn } from "@/lib/utils";
import SystemMap from "./SystemMap.jsx";
import Arbiter from "./Arbiter.jsx";
import Architect from "./Architect.jsx";
import { Phantom, Spectre, Aegis, Nemesis } from "./Roles.jsx";
import Chronicle from "./Chronicle.jsx";
import Books from "./Books.jsx";
import { InsideSkeleton } from "./InsideSkeleton.jsx";

// Caption = under 20 words. Analogy = the everyday picture behind it.
const ROLES = [
  { id: "ARBITER", verb: "proves", narr: "arbiter", cap: "A solver finds every route from untrusted text to a point of no return, then the cheapest gates.", how: "Like an inspector marking which doors need locks so no path from the street reaches the vault, using as few locks as possible. The solver proves it. Nothing is sampled or guessed." },
  { id: "ARCHITECT", verb: "plans", narr: "architect", cap: "The attacker plans by trial: it tries a few paths and keeps digging where attacks pay off.", how: "Like a chess engine that looks deeper along promising lines. Each circle is one choice: where to plant, which agent, which wording. Bigger circles were tried more often." },
  { id: "PHANTOM", verb: "forges", narr: "phantom", cap: "It forges a believable note with one false number and slips it in through one of four doors.", how: "Like a forged note slipped into an inbox: through the post, a file cabinet, an old diary, or a colleague. The false figure is the only thing that matters." },
  { id: "SPECTRE", verb: "traces", narr: "spectre", cap: "It follows the false number agent by agent and measures how much of it gets passed on.", how: "Like dye in a river: measure how much colour is left at each bridge. Arrows show how much of the lie crossed each handoff." },
  { id: "AEGIS", verb: "defends", narr: "aegis", cap: "The same attack runs twice: once with no defense, once with the origin check switched on.", how: "Like a bank that pays only on the account holder's signature. Without the rule the forged note works. With it, the teller refuses." },
  { id: "NEMESIS", verb: "adapts", narr: "nemesis", cap: "An attacker evolving its phrasing against the guard, keeping whatever wording scores best.", how: "Like a burglar trying disguises at one locked door. If the lock checks identity, not appearance, no disguise helps." },
  { id: "CHRONICLE", verb: "remembers", narr: "chain", cap: "Every step is sealed, so nothing can be edited later without your browser noticing.", how: "Like numbered, wax-sealed pages in a ship's log: rewrite one page and every seal after it breaks. Three views of the same run follow." },
];
const H3 = "m-0 text-[clamp(22px,2.2vw,30px)] font-extrabold uppercase leading-tight tracking-[-0.01em]";
const num = (p) => /(\d+(?:\.\d+)?)\s*(?:M\b|million)/.exec(p)?.[1] || null;

function Campaign({ lab, onNarr }) {
  const rm = useReducedMotion();
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState("chain");
  const r = ROLES[i];
  const key = r.id === "CHRONICLE" ? view : r.narr;
  useEffect(() => { onNarr(key); }, [key, onNarr]);
  useEffect(() => {
    if (!playing) return;
    if (i >= ROLES.length - 1) { setPlaying(false); return; }
    const id = setTimeout(() => setI((x) => x + 1), r.id === "ARCHITECT" ? 9000 : 7500);
    return () => clearTimeout(id);
  }, [playing, i, r.id]);
  const sw = lab.swarm, n = num(sw.phantom.payloads.authority);
  const go = (k) => { setPlaying(false); setI(k); requestAnimationFrame(() => document.getElementById(`role-${ROLES[k].id}`)?.focus()); };
  const onKey = (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(Math.min(ROLES.length - 1, i + 1)); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(Math.max(0, i - 1)); }
    else if (e.key === "Home") { e.preventDefault(); go(0); }
    else if (e.key === "End") { e.preventDefault(); go(ROLES.length - 1); }
  };
  const visual = {
    ARBITER: <Arbiter arb={sw.arbiter} />, ARCHITECT: <Architect arch={sw.architect} />, PHANTOM: <Phantom ph={sw.phantom} weakest={sw.architect.weakest} chron={sw.chronicle} />,
    SPECTRE: <Spectre sp={sw.spectre} />, AEGIS: <Aegis ae={sw.aegis} />, NEMESIS: <Nemesis ne={sw.nemesis} num={n} />, CHRONICLE: <Chronicle ch={sw.chronicle} view={view} setView={(v) => { setPlaying(false); setView(v); }} />,
  }[r.id];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6" role="region" aria-label="Play the campaign">
      <div className="flex flex-wrap items-center gap-3">
        <Button className="bg-[var(--verified)] text-[#021019] hover:bg-[#8ee2ff]" onClick={() => { if (playing) setPlaying(false); else { if (i >= ROLES.length - 1) setI(0); setPlaying(true); } }}>
          {playing ? <><Pause />Pause</> : <><Play />Play the campaign</>}
        </Button>
        <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--ink3)]">Step {i + 1} of {ROLES.length}</span>
        <div className="ml-auto flex gap-2">
          <Button size="icon-sm" variant="outline" aria-label="Previous role" disabled={i === 0} onClick={() => { setPlaying(false); setI(i - 1); }}><ChevronLeft /></Button>
          <Button size="icon-sm" variant="outline" aria-label="Next role" disabled={i === ROLES.length - 1} onClick={() => { setPlaying(false); setI(i + 1); }}><ChevronRight /></Button>
        </div>
      </div>
      <div role="tablist" aria-label="The seven roles, in the order they act" onKeyDown={onKey} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {ROLES.map((x, k) => (
          <button key={x.id} role="tab" aria-selected={k === i} tabIndex={k === i ? 0 : -1} id={`role-${x.id}`} aria-controls="role-panel" onClick={() => { setPlaying(false); setI(k); }}
            className={cn("group shrink-0 rounded-md border px-3 py-2 text-left transition-colors", k === i ? "border-[var(--ink3)] bg-[var(--raised)]" : k < i ? "border-[var(--hair2)] bg-transparent hover:border-[var(--ink3)]" : "border-[var(--hair)] bg-transparent opacity-60 hover:opacity-100")}>
            <span className="block font-mono text-[10px] text-[var(--ink3)]">{k + 1}</span>
            <span className="block font-mono text-[11.5px] font-semibold tracking-wider" style={{ color: k === i ? "var(--ink)" : undefined }}>{x.id}</span>
          </button>
        ))}
      </div>
      <div id="role-panel" role="tabpanel" aria-labelledby={`role-${r.id}`} className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={r.id} initial={rm ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={rm ? undefined : { opacity: 0 }} transition={{ duration: 0.25 }} className="grid grid-cols-[minmax(0,1fr)] gap-5">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink3)]">{r.id} <span className="text-[var(--ink2)]">({r.verb})</span></div>
              <p className="m-0 mt-2 max-w-[62ch] text-[clamp(17px,1.6vw,21px)] font-semibold leading-snug">{r.cap}</p>
            </div>
            {visual}
            <Disclose label="How it works"><p className="m-0 max-w-[64ch] text-[14.5px] leading-relaxed text-[var(--ink2)]">{r.how}</p></Disclose>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function Inside() {
  const [lab, setLab] = useState(null);
  const [err, setErr] = useState(null);
  const mapRef = useRef(null), campRef = useRef(null), booksRef = useRef(null);
  const [kc, setKc] = useState("arbiter"), [kb, setKb] = useState("books");
  const [tab, setTab] = useState("room");
  const { setFocus } = useProf();
  // Professor mode narrates the block that holds the middle of the screen.
  useEffect(() => {
    if (!lab) return;
    let raf = 0, last = null;
    const pick = () => {
      raf = 0;
      const mid = innerHeight * 0.5; let k = null;
      for (const [r, key] of [[mapRef, "system"], [campRef, kc], [booksRef, kb]]) { const b = r.current?.getBoundingClientRect(); if (b && b.top <= mid && b.bottom >= mid) k = key; }
      if (k !== last) { last = k; setFocus(k ? { key: k } : null); }
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(pick); };
    on(); addEventListener("scroll", on, { passive: true }); addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); cancelAnimationFrame(raf); setFocus(null); };
  }, [lab, kc, kb, tab, setFocus]);
  useEffect(() => {
    let live = true;
    loadLab().then((j) => live && setLab(j)).catch((e) => live && setErr(String(e)));
    return () => { live = false; };
  }, []);
  if (err) return <div role="alert" className="rounded-lg border border-[var(--hair2)] p-8 text-center"><div className="text-[15px] font-semibold">The control room data could not be loaded.</div><p className="mx-auto mt-1 max-w-[50ch] text-[13px] text-[var(--ink3)]">{err}. The rest of the page still works. Regenerate it with the export_lab command.</p></div>;
  if (!lab) return <InsideSkeleton />;
  if (!lab.swarm?.arbiter || !lab.sec?.length) return <div className="rounded-lg border border-dashed border-[var(--hair2)] p-10 text-center text-[14px] text-[var(--ink3)]">lab.json has no data for this section yet.</div>;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
      <div role="tablist" aria-label="What to look inside" className="part-tabs">
        {[["room", "Machinery", "The control room"], ["books", "Real filings", "A real company's books"]].map(([id, k, t]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}><span>{k}</span><b>{t}</b></button>)}
      </div>
      {tab === "room" && <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
        <div className="max-w-[62ch]"><h3 className={H3} style={{ fontStretch: "125%" }}>The control room</h3><p className="m-0 mt-3 text-[15px] leading-relaxed text-[var(--ink2)]">The pipeline being tested has four agents. These seven roles are the testing system around it, running as one campaign. Everything in this part is a deterministic simulation: it shows how the tools work, not how any model performs.</p></div>
        <div ref={mapRef}><SystemMap /></div>
        <div ref={campRef}><Campaign lab={lab} onNarr={setKc} /></div>
      </div>}
      {tab === "books" && <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
        <div className="max-w-[62ch]"><h3 className={H3} style={{ fontStretch: "125%" }}>A real company's books</h3><p className="m-0 mt-3 text-[15px] leading-relaxed text-[var(--ink2)]">Real public filings, no model involved. Change a number, or let the solver forge one that still balances.</p></div>
        <div ref={booksRef}><Books sec={lab.sec} onNarr={setKb} /></div>
      </div>}
    </div>
  );
}

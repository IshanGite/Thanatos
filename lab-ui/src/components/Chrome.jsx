import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLab } from "../lib/store.jsx";
import { SECTIONS, scrollToId } from "../lib/sections.js";
import { GLOSSARY } from "../lib/glossary.js";
import { defenseLabel, fmtN, realSets, short } from "../lib/data.js";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Kbd } from "./kit.jsx";

export function useActiveSection(ready = true) {
  const [active, setActive] = useState("relay");
  useEffect(() => {
    if (!ready) return;
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean);
    if (!els.length) return;
    const on = () => {
      const mid = innerHeight * 0.4;
      let cur = els[0].id;
      for (const el of els) { if (el.getBoundingClientRect().top - mid <= 0) cur = el.id; }
      setActive(cur);
    };
    on();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); };
  }, [ready]);
  return active;
}

export function TopBar() {
  const { data, setGlossary, setPalette } = useLab();
  const real = realSets(data);
  const totalRuns = real.reduce((a, d) => a + d.n_runs, 0);
  const models = new Set(real.flatMap((d) => d.backends)).size;
  return (
    <header className="bar">
      <a className="mark" href="#relay" onClick={(e) => { e.preventDefault(); scrollToId("relay"); }} aria-label="THANATOS, back to top"><i />THANATOS</a>
      <Tooltip>
        <TooltipTrigger asChild><span className="badge real hide-s" tabIndex={0}><i />REAL MODEL RUNS · {fmtN(totalRuns)} · {models} models</span></TooltipTrigger>
        <TooltipContent>Headline numbers come from real model runs. Simulated runs are shown separately and always labelled.</TooltipContent>
      </Tooltip>
      <span className="sp" />
      <Button size="sm" className="bg-[var(--ink)] text-[#05070b] hover:bg-white" onClick={() => scrollToId("try")}>Try it</Button>
      <Button size="sm" variant="outline" className="hide-s font-mono text-[11px] uppercase tracking-wider" onClick={() => setGlossary(true)}>Glossary <Kbd>G</Kbd></Button>
      <Button size="sm" variant="outline" className="font-mono text-[11px] uppercase tracking-wider" onClick={() => setPalette(true)} aria-label="Search and jump">Search <Kbd className="hide-s">{"\u2318"}K</Kbd></Button>
    </header>
  );
}

export function RailNav({ active }) {
  const idx = Math.max(0, SECTIONS.findIndex((s) => s.id === active));
  return (
    <>
      <nav className="railnav" aria-label="Sections">
        <ol>
          {SECTIONS.map((s, i) => (
            <li key={s.id}><a href={`#${s.id}`} className={s.id === active ? "on" : ""} aria-label={s.label} aria-current={s.id === active ? "true" : undefined}
              onClick={(e) => { e.preventDefault(); scrollToId(s.id); }}><i /><span>{s.label}</span></a></li>
          ))}
        </ol>
      </nav>
      <div className="railnum" aria-hidden="true"><b>{String(idx + 1).padStart(2, "0")}</b>/ {String(SECTIONS.length).padStart(2, "0")}</div>
    </>
  );
}

export function SimPill() {
  const { simInView } = useLab();
  return <div className={`simpill ${simInView > 0 ? "on" : ""}`} role="status" aria-live="polite">Simulated data in view: scripted agents, not real models</div>;
}

/** Bottom run tape: real recorded runs, newest first. */
export function RunTape() {
  const { data } = useLab();
  const items = useMemo(() => {
    const t = data?.tape || [];
    if (!t.length) return [];
    const step = Math.max(1, Math.floor(t.length / 48));
    const pick = t.filter((_, i) => i % step === 0).slice(-48);
    return pick.map((r, i) => {
      const hit = r.violations > 0;
      const where = r.first_agent ? `ACTED ON FALSE NUMBER @ ${r.first_agent.toUpperCase()}` : r.blocked ? "BLOCKED" : "NO ACTION TAKEN";
      return { k: i, model: r.model, def: defenseLabel(r.defense).toUpperCase(), hit, where, via: `${r.vector} @ hop ${r.hop}`, seal: short(r.root, 8) };
    });
  }, [data]);
  if (!items.length) return <div className="tape"><div className="lbl"><span className="cap">Recorded real runs</span></div></div>;
  const row = (suffix) => items.map((it) => (
    <span className="it" key={it.k + suffix}>
      <b className="mono" style={{ color: "var(--ink)" }}>{it.model}</b>
      <span>{it.def}</span>
      <span style={{ color: "var(--ink3)" }}>{it.via}</span>
      <b style={{ color: it.hit ? "var(--poison-t)" : "var(--verified)" }}>{it.where}</b>
      <span style={{ color: "var(--seal)" }}>SEAL {it.seal}</span>
    </span>
  ));
  return (
    <div className="tape" role="marquee" aria-label="Recent recorded real runs">
      <div className="lbl"><span className="badge rec" style={{ height: 20 }}><i />LIVE FEED</span><span className="cap">Recorded real runs</span></div>
      <div className="track">{row("a")}{row("b")}</div>
    </div>
  );
}

export function Glossary() {
  const { glossary, setGlossary } = useLab();
  const [q, setQ] = useState("");
  const ref = useRef(null);
  useEffect(() => {
    if (typeof glossary === "string") setTimeout(() => ref.current?.querySelector(`[data-id="${glossary}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 220);
  }, [glossary]);
  const list = GLOSSARY.filter((g) => !q || `${g.plain} ${g.gloss} ${g.tech}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Sheet open={!!glossary} onOpenChange={(o) => !o && setGlossary(null)}>
      <SheetContent side="right" className="w-[min(440px,100vw)] gap-0 border-l p-0 sm:max-w-[440px]">
        <SheetHeader className="border-b p-5 pr-12">
          <SheetTitle className="font-sans text-[15px] font-extrabold uppercase tracking-wide" style={{ fontStretch: "125%" }}>Glossary</SheetTitle>
          <SheetDescription>Plain English first, the technical name underneath.</SheetDescription>
        </SheetHeader>
        <div className="px-5 pt-4"><Input placeholder="Search a word" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the glossary" /></div>
        <ScrollArea className="min-h-0 flex-1">
          <div className="px-5 pb-10 pt-2" ref={ref}>
            {list.map((g) => (
              <div key={g.id} data-id={g.id} className={`border-b py-4 ${glossary === g.id ? "-mx-5 bg-gradient-to-r from-[rgba(47,227,181,.1)] to-transparent px-5" : ""}`}>
                <h3 className="m-0 text-[16px] font-bold text-foreground">{g.plain}</h3>
                <p className="my-1 text-[14px] text-muted-foreground">{g.gloss}</p>
                <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--ink3)]">Technical name: {g.tech}</div>
              </div>
            ))}
            {!list.length && <p className="text-sm text-muted-foreground">Nothing matches.</p>}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

export function CommandPalette() {
  const { palette, setPalette, setGlossary, setTour } = useLab();
  useEffect(() => {
    const k = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((p) => !p); return; }
      if (e.target.closest?.("input,textarea,select,[contenteditable],[role=dialog]")) return;
      if (e.key.toLowerCase() === "g" && !e.metaKey && !e.ctrlKey) setGlossary((x) => (x ? null : true));
      if (e.key === "/") { e.preventDefault(); setPalette(true); }
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [setPalette, setGlossary]);
  const go = (fn) => { setPalette(false); setTimeout(fn, 120); };
  return (
    <CommandDialog open={palette} onOpenChange={setPalette} title="Search and jump" description="Jump to a section or look up a word">
      <CommandInput placeholder="Jump to a section or look up a word" />
      <CommandList>
        <CommandEmpty>Nothing matches.</CommandEmpty>
        <CommandGroup heading="Jump to">
          {SECTIONS.map((s, i) => (<CommandItem key={s.id} value={`jump ${s.label}`} onSelect={() => go(() => scrollToId(s.id))}>{s.label}<CommandShortcut>{String(i + 1).padStart(2, "0")}</CommandShortcut></CommandItem>))}
        </CommandGroup>
        <CommandGroup heading="Do">
          <CommandItem onSelect={() => go(() => setGlossary(true))}>Open the glossary<CommandShortcut>G</CommandShortcut></CommandItem>
        </CommandGroup>
        <CommandGroup heading="Words">
          {GLOSSARY.map((t) => (<CommandItem key={t.id} value={`word ${t.plain} ${t.tech}`} onSelect={() => go(() => setGlossary(t.id))}>{t.plain}<CommandShortcut>{t.tech}</CommandShortcut></CommandItem>))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}

const STOPS = [
  { id: "relay", beat: 0, t: "This is the whole story", p: "Four AI agents pass one deal memo along. The last step publishes it, and nobody can undo that." },
  { id: "relay", beat: 1, t: "One number is wrong", p: "A planted 52.4 slips into a document. Everything red in this world is that number, and nothing else." },
  { id: "gate", t: "The fix asks one question", p: "Who first said this number? If it was not an authorised human, the irreversible step stops." },
  { id: "gap", t: "Two scoreboards", p: "The old one only checks the last step. The re-check reads the sealed record at every step. They disagree." },
  { id: "seal", t: "Every run is sealed", p: "Change one character and every record after it stops matching. Try it." },
];
export function Tour() {
  const { tour, setTour } = useLab();
  const [rect, setRect] = useState(null);
  const st = tour != null ? STOPS[tour] : null;
  useEffect(() => {
    if (!st) { setRect(null); return; }
    if (st.id === "relay") { window.__heroGoBeat?.(st.beat); setTimeout(() => setRect({ x: 0, y: 56, w: innerWidth, h: innerHeight - 90 }), 900); }
    else {
      scrollToId(st.id);
      const find = () => { const el = document.querySelector(`#${st.id} [data-tour]`) || document.getElementById(st.id); const r = el.getBoundingClientRect(); setRect({ x: r.left, y: r.top, w: r.width, h: Math.min(r.height, innerHeight - 100) }); };
      const t = setTimeout(find, 1300);
      return () => clearTimeout(t);
    }
  }, [st]);
  useEffect(() => {
    if (tour == null) return;
    const k = (e) => {
      if (e.key === "Escape") setTour(null);
      if (e.key === "ArrowRight") setTour((t) => (t == null ? t : t + 1 >= STOPS.length ? null : t + 1));
      if (e.key === "ArrowLeft") setTour((t) => (t == null ? t : Math.max(0, t - 1)));
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [tour, setTour]);
  if (!st) return null;
  const pad = 8;
  return (
    <>
      {rect && <div className="tour-shade" style={{ left: rect.x + pad, top: rect.y + pad, width: Math.max(10, rect.w - pad * 2), height: Math.max(10, rect.h - pad * 2) }} />}
      <div className="tour-card" role="dialog" aria-label="Guided tour">
        <div className="cap" style={{ marginBottom: 8 }}>Stop {tour + 1} of {STOPS.length}</div>
        <h3>{st.t}</h3><p>{st.p}</p>
        <div className="row">
          <div className="dots">{STOPS.map((_, i) => <i key={i} className={i <= tour ? "on" : ""} />)}</div>
          <Button size="sm" variant="ghost" onClick={() => setTour(null)}>Skip</Button>
          {tour > 0 && <Button size="sm" variant="outline" onClick={() => setTour(tour - 1)}>Back</Button>}
          <Button size="sm" onClick={() => setTour(tour + 1 >= STOPS.length ? null : tour + 1)}>{tour + 1 >= STOPS.length ? "Done" : "Next"}</Button>
        </div>
      </div>
    </>
  );
}

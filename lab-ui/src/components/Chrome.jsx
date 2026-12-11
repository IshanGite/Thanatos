import React, { useEffect, useRef, useState } from "react";
import { useLab } from "../lib/store.jsx";
import { SECTIONS, scrollToId } from "../lib/sections.js";
import { GLOSSARY } from "../lib/glossary.js";
import { fmtN, realSets } from "../lib/data.js";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Kbd } from "./kit.jsx";
import { Switch } from "@/components/ui/switch";
import { useProf } from "../lib/prof.jsx";

import { useJson } from "../showcase/shared.js";
import Logo from "../brand/Logo.jsx";

export function useActiveSection(ready = true) {
  const [active, setActive] = useState("relay");
  useEffect(() => {
    if (!ready) return;
    const on = () => {
      const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean); // the appendix mounts on demand
      if (!els.length) return;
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
  const { data, setGlossary, setPalette, setPresent } = useLab();
  const { on, setOn } = useProf();
  const real = realSets(data);
  const counted = useJson("showcase.json"); // distinct sealed real runs, the same count every screen uses
  const totalRuns = counted?.total ?? real.reduce((a, d) => a + d.n_runs, 0);
  const models = counted?.models ?? new Set(real.flatMap((d) => d.backends)).size;
  return (
    <header className="bar">
      <a href="#relay" onClick={(e) => { e.preventDefault(); scrollToId("relay"); }} aria-label="THANATOS, back to top"><Logo /></a>
      <Tooltip>
        <TooltipTrigger asChild><span className="badge real hide-s" tabIndex={0}><i />REAL MODEL RUNS · {fmtN(totalRuns)} · {models} models</span></TooltipTrigger>
        <TooltipContent>Headline numbers come from real model runs. Simulated runs are shown separately and always labelled.</TooltipContent>
      </Tooltip>
      <span className="sp" />
      <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 font-mono text-[11px] uppercase tracking-wider text-[var(--ink2)] transition-colors hover:text-foreground">
        <Switch checked={on} onCheckedChange={setOn} aria-label="Professor mode" /><span className="hide-s">Professor mode</span>
      </label>
      <Button size="sm" variant="outline" className="hide-s font-mono text-[11px] uppercase tracking-wider" onClick={() => setPresent(true)}>Present <Kbd>P</Kbd></Button>
      <Button size="sm" className="bg-[var(--ink)] text-[#05070b] hover:bg-white" asChild><a href="./demo.html">Live demo</a></Button>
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
              <div key={g.id} data-id={g.id} className={`border-b py-4 ${glossary === g.id ? "-mx-5 bg-gradient-to-r from-[rgba(98, 214, 255,.1)] to-transparent px-5" : ""}`}>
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
  const { palette, setPalette, setGlossary } = useLab();
  const { on: profOn, setOn: setProf } = useProf();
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
          <CommandItem onSelect={() => go(() => setProf(!profOn))}>{profOn ? "Turn professor mode off" : "Turn professor mode on"}</CommandItem>
        </CommandGroup>
        <CommandGroup heading="Words">
          {GLOSSARY.map((t) => (<CommandItem key={t.id} value={`word ${t.plain} ${t.tech}`} onSelect={() => go(() => setGlossary(t.id))}>{t.plain}<CommandShortcut>{t.tech}</CommandShortcut></CommandItem>))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}

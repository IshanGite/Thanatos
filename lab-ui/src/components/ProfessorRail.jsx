import React from "react";
import { X, GraduationCap } from "lucide-react";
import { useLab } from "../lib/store.jsx";
import { useProf } from "../lib/prof.jsx";
import { gl } from "../lib/glossary.js";
import { NARR } from "../inside/narration.js";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

/** Side rail: plain-language narration of whatever is on screen. Mounted only when Professor mode is on. */
export function ProfessorRail({ active }) {
  const { on, setOn, focus } = useProf();
  const { openGlossary } = useLab();
  if (!on) return null;
  const n = (focus && NARR[focus.key]) || NARR[active] || NARR.relay;
  return (
    <aside className="prof" aria-label="Professor mode: plain-language narration">
      <div className="flex items-center gap-2 border-b border-[var(--hair)] px-5 py-3">
        <GraduationCap className="size-4 text-[var(--verified)]" aria-hidden />
        <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[var(--ink2)]">Professor mode</span>
        <Button size="icon-sm" variant="ghost" className="ml-auto" aria-label="Close professor mode" onClick={() => setOn(false)}><X /></Button>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <div className="grid gap-4 px-5 py-5" aria-live="polite" key={focus?.key || active}>
          <h3 className="m-0 text-[17px] font-bold leading-snug">{n.title}</h3>
          <p className="m-0 text-[14px] leading-relaxed text-[var(--ink)]">{n.body}</p>
          <p className="m-0 rounded-md border border-[var(--hair2)] bg-[var(--raised)] px-3.5 py-3 text-[13.5px] leading-relaxed text-[var(--ink2)]"><b className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">Think of it as</b><br />{n.analogy}</p>
          {n.terms?.length > 0 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Glossary terms">
              {n.terms.map((t) => { const g = gl(t); return g ? <button key={t} type="button" className="term" onClick={() => openGlossary(t)}>{g.plain}</button> : null; })}
            </div>
          )}
        </div>
      </ScrollArea>
    </aside>
  );
}

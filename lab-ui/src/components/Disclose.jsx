import React, { useState } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Progressive disclosure: closed by default, children are not even mounted until opened. */
export function Disclose({ label = "Details", children, className, defaultOpen = false, id }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={className} id={id}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 rounded-sm font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--ink3)] transition-colors hover:text-foreground">
        <ChevronRight className={cn("size-3.5 transition-transform", open && "rotate-90")} aria-hidden />{label}
      </button>
      {open && <div className="mt-5">{children}</div>}
    </div>
  );
}

/** One-open-at-a-time list of disclosures. items: [{id, title, hint, render}] */
export function Accordion({ items }) {
  const [open, setOpen] = useState(null);
  return (
    <div className="divide-y divide-[var(--hair)] border-y border-[var(--hair)]">
      {items.map((it) => (
        <div key={it.id}>
          <h3 className="m-0">
            <button type="button" aria-expanded={open === it.id} aria-controls={`acc-${it.id}`} onClick={() => setOpen(open === it.id ? null : it.id)}
              className="group flex w-full items-center justify-between gap-6 rounded-md px-2 -mx-2 py-6 text-left transition-colors hover:bg-white/[0.03] hover:text-foreground">
              <span className="text-[clamp(18px,1.6vw,22px)] font-semibold leading-snug">{it.title}</span>
              <ChevronRight className={cn("size-5 shrink-0 text-[var(--ink3)] transition-transform group-hover:text-foreground", open === it.id && "rotate-90")} aria-hidden />
            </button>
          </h3>
          {open === it.id && <div id={`acc-${it.id}`} className="pb-12 pt-2">{it.render()}</div>}
        </div>
      ))}
    </div>
  );
}

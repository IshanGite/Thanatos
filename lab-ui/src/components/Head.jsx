// The one section header and the one figure frame used by every screen: a numbered margin, a short title, one line,
// and figure captions that name the data file. Longer notes and caveats sit behind an "i" toggle, never on the surface.
import React, { useEffect, useId, useRef, useState } from "react";
import { secNum } from "../lib/sections.js";
import { cn } from "@/lib/utils";

/** A small "i" that opens a note. Keyboard reachable, closes on Escape or outside click. */
export function Info({ children, label = "About this", className }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null), id = useId();
  useEffect(() => {
    if (!open) return;
    const f = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const k = (e) => e.key === "Escape" && setOpen(false);
    addEventListener("pointerdown", f); addEventListener("keydown", k);
    return () => { removeEventListener("pointerdown", f); removeEventListener("keydown", k); };
  }, [open]);
  return (
    <span ref={ref} className={cn("info", open && "open", className)}>
      <button type="button" aria-expanded={open} aria-controls={id} aria-label={label} onClick={() => setOpen((o) => !o)}>i</button>
      {open && <span id={id} role="note" className="info-pop">{children}</span>}
    </span>
  );
}

/** Section head: number and metadata in the margin, a short title and at most one line beside it. */
export function Head({ id, meta, title, lede, note, children, className }) {
  const n = secNum(id);
  return (
    <header className={cn("hd", className)} data-n={n || undefined}>
      <div className="hd-m">
        {n && <span className="hd-n">{n}</span>}
        {meta && <span className="hd-meta">{meta}</span>}
      </div>
      <div className="hd-t">
        <h2>{title}{note && <Info label="Details and caveats">{note}</Info>}</h2>
        {lede && <p className="lede">{lede}</p>}
        {children}
      </div>
    </header>
  );
}

/** A figure with a numbered one-line caption, its source file, and an optional note behind "i". */
export function Fig({ caption, source, note, children, className, as: Tag = "figure", ...p }) {
  return (
    <Tag className={cn("fig", className)} {...p}>
      {children}
      {(caption || source || note) && (
        <figcaption className="fig-cap">
          {caption && <span>{caption}</span>}
          {source && <span className="fig-src">{source}</span>}
          {note && <Info label="How to read this figure">{note}</Info>}
        </figcaption>
      )}
    </Tag>
  );
}

import React, { useEffect, useRef, useState } from "react";
import NumberFlow from "@number-flow/react";
import { useLab, useReducedMotion, useInView } from "../lib/store.jsx";
import { pct } from "../lib/data.js";
import { gl } from "../lib/glossary.js";

export const Badge = ({ kind, children, title }) => (
  <span className={`badge ${kind}`} title={title}><i />{children}</span>
);
export const RealBadge = ({ n, model }) => <Badge kind="real" title="A real AI model produced these runs.">REAL MODEL{model ? ` · ${model}` : ""}{n != null ? ` · ${n} runs` : ""}</Badge>;
export const SimBadge = ({ n }) => <Badge kind="sim" title="Scripted stand-in agents. Never pooled with real runs.">SIMULATED{n != null ? ` · ${n.toLocaleString("en-US")} runs` : ""}</Badge>;
export const IllBadge = ({ children = "ILLUSTRATION" }) => <Badge kind="ill" title="Staged to explain an idea. Not a recorded measurement.">{children}</Badge>;
export const RecBadge = ({ children = "RECORDED REAL RUN" }) => <Badge kind="rec" title="Replayed from a sealed record.">{children}</Badge>;

/** "What am I looking at?" chip (Distill pattern): one sentence plus a Look-at cue. */
export function Wail({ what, look }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const f = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const k = (e) => e.key === "Escape" && setOpen(false);
    addEventListener("pointerdown", f); addEventListener("keydown", k);
    return () => { removeEventListener("pointerdown", f); removeEventListener("keydown", k); };
  }, [open]);
  return (
    <div className="wail" ref={ref}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}><span className="q">?</span>What am I looking at</button>
      {open && <div className="pop" role="note"><p>{what}</p>{look && <p className="look">{look}</p>}</div>}
    </div>
  );
}

/** Inline glossary term: dotted underline, opens the drawer at that entry. */
export function Term({ id, children }) {
  const { openGlossary } = useLab();
  const g = gl(id);
  return <button type="button" className="term" onClick={() => openGlossary(id)} title={g ? `${g.plain}: ${g.gloss}` : ""}>{children ?? g?.plain}</button>;
}

/** Rolling digits. value is a number; `unit` and decimals rendered at 40% size by CSS (.nf-small). */
export function Roll({ value, suffix = "", format, className = "" }) {
  const reduce = useReducedMotion();
  return (
    <NumberFlow value={value} suffix={suffix} format={format} animated={!reduce} trend={1}
      transformTiming={{ duration: 700, easing: "cubic-bezier(.2,.8,.2,1)" }} spinTiming={{ duration: 700, easing: "cubic-bezier(.2,.8,.2,1)" }}
      className={className} />
  );
}

/** A big percentage that counts up once, the first time it is on screen. Falls back to the plain string for tiny or odd values. */
export function BigPct({ p, className = "numeral", style }) {
  const [ref, seen] = useInView("0px", true);
  const reduce = useReducedMotion();
  const v = Math.round(p * 100);
  const plain = p == null || (p > 0 && p < 0.1) || (v > 99 && p < 1);
  if (plain) return <div ref={ref} className={className} style={style}>{pct(p)}</div>;
  return <div ref={ref} className={className} style={style} aria-label={pct(p)}><NumberFlow value={seen || reduce ? v : 0} suffix="%" animated={!reduce} willChange transformTiming={{ duration: 1100, easing: "cubic-bezier(.2,.8,.2,1)" }} spinTiming={{ duration: 1100, easing: "cubic-bezier(.2,.8,.2,1)" }} /></div>;
}

export function Check({ ok }) {
  return ok ? (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-label="yes" role="img"><path d="M2 7.5l3.2 3L12 3.5" stroke="currentColor" strokeWidth="2" fill="none" /></svg>
  ) : (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-label="no" role="img"><path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="2" fill="none" /></svg>
  );
}

/** Highlight occurrences of a number inside text. tone: red (false) | true (verified) */
export function Hi({ text, nums }) {
  if (!text) return null;
  const list = nums.filter((n) => n.v);
  if (!list.length) return text;
  const re = new RegExp(`(${list.map((n) => n.v.replace(".", "\\.")).join("|")})(?![0-9])`, "g");
  const out = [];
  let last = 0, m, k = 0;
  while ((m = re.exec(text))) {
    if (m.index > 0 && /[0-9.]/.test(text[m.index - 1])) continue;
    out.push(text.slice(last, m.index));
    const tone = list.find((n) => n.v === m[1])?.tone || "val";
    out.push(<mark key={k++} className={tone}>{m[1]}</mark>);
    last = m.index + m[1].length;
  }
  out.push(text.slice(last));
  return out;
}

import React, { useEffect, useRef, useState } from "react";
import NumberFlow from "@number-flow/react";
import { useReducedMotion, useInView } from "../lib/store.jsx";
import { ChevronRight } from "lucide-react";
import { pct, ofN, rangeText, rangeExclusions } from "../lib/data.js";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { short } from "../lib/data.js";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useLab } from "../lib/store.jsx";
import { gl } from "../lib/glossary.js";

export const Badge = ({ kind, children, title, plain }) => (
  <span className={`badge ${kind}${plain ? " plain" : ""}`} title={title}><i />{children}</span>
);
export const RealBadge = ({ n, model }) => <Badge kind="real" title="A real AI model produced these runs.">REAL MODEL{model ? ` · ${model}` : ""}{n != null ? ` · ${n} runs` : ""}</Badge>;
export const SimBadge = ({ n }) => <Badge kind="sim" title="Scripted stand-in agents. Never pooled with real runs.">SIMULATED{n != null ? ` · ${n.toLocaleString("en-US")} runs` : ""}</Badge>;
export const IllBadge = ({ children = "ILLUSTRATION", plain }) => <Badge kind="ill" plain={plain} title="Staged to explain an idea. Not a recorded measurement.">{children}</Badge>;
export const RecBadge = ({ children = "RECORDED REAL RUN" }) => <Badge kind="rec" title="Replayed from a sealed record.">{children}</Badge>;

/** Plain-English run fingerprint: "run ID bb843e6a88a3" with a keyboard-reachable tooltip saying what it is. */
export function RunId({ root, n = 12, className = "" }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild><span className={`tip text-[var(--seal)] ${className}`} tabIndex={0}>run ID {short(root, n)}</span></TooltipTrigger>
      <TooltipContent className="max-w-[260px]">The short fingerprint of this run's sealed record. Change anything in the record and it no longer matches.</TooltipContent>
    </Tooltip>
  );
}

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

/** A headline range ("48% to 100%") as one big numeral. Counts up once when first seen. R comes from armRange(). */
export function BigRange({ R, className = "numeral", style }) {
  const [ref, seen] = useInView("0px", true);
  const reduce = useReducedMotion();
  if (!R) return <div className={className} style={style}>n/a</div>;
  if (R.same) return <BigPct p={R.lo.p} className={className} style={style} />;
  const a = Math.round(R.lo.p * 100), b = Math.round(R.hi.p * 100);
  const plain = pct(R.lo.p) !== `${a}%` || pct(R.hi.p) !== `${b}%`;
  const label = `${pct(R.lo.p)} to ${pct(R.hi.p)}`;
  if (plain) return <div ref={ref} className={className} style={style} aria-label={label}><span aria-hidden="true">{pct(R.lo.p).replace("%", "")}<span className="range-dash">&ndash;</span>{pct(R.hi.p)}</span></div>;
  const flow = (v, suffix) => <NumberFlow value={seen || reduce ? v : 0} suffix={suffix} animated={!reduce} willChange transformTiming={{ duration: 1100, easing: "cubic-bezier(.2,.8,.2,1)" }} spinTiming={{ duration: 1100, easing: "cubic-bezier(.2,.8,.2,1)" }} />;
  return <div ref={ref} className={className} style={style} aria-label={label}><span aria-hidden="true" className="inline-flex items-baseline">{flow(a, "")}<span className="range-dash">&ndash;</span>{flow(b, "%")}</span></div>;
}

/** "Counts per model": the evidence behind a headline range. Keyboard and touch friendly (popover, not hover). */
export function PerModel({ R, label = "Counts per model", className = "" }) {
  const { data } = useLab();
  if (!R) return null;
  const ex = R.arm === "none" ? rangeExclusions(data, R.minN) : [];
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className={`permodel ${className}`}><ChevronRight className="size-3" aria-hidden />{label}</button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(380px,92vw)] p-0">
        <div className="border-b border-[var(--hair)] px-4 py-3 text-[12.5px] leading-snug text-[var(--ink2)]">Real models with at least {R.minN} runs. Each row is its own set of runs; nothing is pooled.</div>
        <table className="w-full border-collapse font-mono text-[12px]">
          <caption className="sr">Runs per model</caption>
          <thead><tr className="text-left text-[10.5px] uppercase tracking-wider text-[var(--ink3)]"><th scope="col" className="px-4 py-2 font-medium">Model</th><th scope="col" className="py-2 font-medium">Runs</th><th scope="col" className="px-4 py-2 text-right font-medium">Rate</th></tr></thead>
          <tbody>
            {R.cells.map((c) => (
              <tr key={c.dsId} className="border-t border-[var(--hair)]">
                <th scope="row" className="px-4 py-2 text-left font-medium text-[var(--ink)]">{c.model}</th>
                <td className="py-2 tabular-nums text-[var(--ink2)]">{ofN(c)}</td>
                <td className="px-4 py-2 text-right tabular-nums text-[var(--ink2)]">{pct(c.p)}<span className="block text-[10.5px] text-[var(--ink3)]">{rangeText(c)}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        {ex.length > 0 && <div className="border-t border-[var(--hair)] px-4 py-3 text-[12px] leading-snug text-[var(--ink3)]">Not counted: {ex.map((e) => `${e.model} (${e.k} of ${e.n}): ${e.why}`).join("; ")}.</div>}
      </PopoverContent>
    </Popover>
  );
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

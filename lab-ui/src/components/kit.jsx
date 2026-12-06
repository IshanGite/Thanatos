// Small shared pieces for the data sections: layout shell, keycap, interval bar, stat.
import React, { createContext, useContext, useEffect } from "react";
import { useInView, useLab } from "../lib/store.jsx";
import { cn } from "@/lib/utils";
import { pct } from "../lib/data.js";
import { SimBadge, RealBadge, Wail } from "./common.jsx";

export const Kbd = ({ className, children }) => (
  <kbd className={cn("rounded border border-[var(--input)] px-1.5 py-px font-mono text-[10px] text-[var(--ink3)]", className)}>{children}</kbd>
);

/** Sections rendered inside a disclosure ("How it works") drop their page header and keep only their body. */
export const EmbedCtx = createContext(false);

/** Page section: one short title, one plain sentence, then the body. Everything else lives behind a disclosure. */
export function Shell({ id, title, lede, sim, children, className }) {
  const { markSim } = useLab();
  const embedded = useContext(EmbedCtx);
  const [ref, inView] = useInView("-30% 0px -30% 0px");
  useEffect(() => { if (!sim) return; markSim(inView); return () => { if (inView) markSim(false); }; }, [sim, inView, markSim]);
  if (embedded) return <div ref={ref} className={cn("grid gap-6", className)}>{sim && <div><SimBadge /></div>}{children}</div>;
  return (
    <section id={id} ref={ref} className={cn("sec", className)}>
      <div className="wrap">
        <header className="mb-12 max-w-[720px]">
          <h2 className="h-l">{title}</h2>
          {lede && <p className="lede mt-5">{lede}</p>}
          {sim && <div className="mt-4"><SimBadge /></div>}
        </header>
        {children}
      </div>
    </section>
  );
}

export function Panel({ className, children, ...p }) {
  return <div className={cn("rounded-lg border border-[var(--hair)] bg-[var(--panel)]", className)} {...p}>{children}</div>;
}

/** horizontal 0-100% bar with the likely range as a whisker. s = {k,n,p,lo,hi}. */
export function IntervalBar({ s, color = "var(--poison)", w = 160, h = 20, label }) {
  if (!s) return <span className="text-[var(--ink3)]">n/a</span>;
  const x = (v) => 4 + v * (w - 8);
  const title = `${s.k} of ${s.n} runs (${pct(s.p)}). Likely range ${pct(s.lo)} to ${pct(s.hi)}.`;
  return (
    <svg width={w} height={h} role="img" aria-label={label ? `${label}: ${title}` : title} className="block overflow-visible">
      <title>{title}</title>
      <line x1={4} x2={w - 4} y1={h / 2} y2={h / 2} stroke="#1c2433" strokeWidth={6} strokeLinecap="round" />
      <line x1={4} x2={x(s.p)} y1={h / 2} y2={h / 2} stroke={color} strokeWidth={6} strokeLinecap="round" opacity={0.9} />
      <line x1={x(s.lo)} x2={x(s.hi)} y1={h / 2} y2={h / 2} stroke="#e8edf5" strokeWidth={1.5} opacity={0.85} />
      <line x1={x(s.lo)} x2={x(s.lo)} y1={h / 2 - 5} y2={h / 2 + 5} stroke="#e8edf5" strokeWidth={1.5} opacity={0.85} />
      <line x1={x(s.hi)} x2={x(s.hi)} y1={h / 2 - 5} y2={h / 2 + 5} stroke="#e8edf5" strokeWidth={1.5} opacity={0.85} />
    </svg>
  );
}

export function Stat({ label, value, sub, tone, className }) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-[var(--ink3)]">{label}</div>
      <div className={cn("numeral mt-2 text-[56px]", tone === "bad" && "text-[var(--poison-t)]", tone === "good" && "text-[var(--verified)]")}>{value}</div>
      {sub && <div className="mt-2 text-[13px] text-[var(--ink2)]">{sub}</div>}
    </div>
  );
}

import React, { useEffect } from "react";
import { Ban, Minus, TriangleAlert } from "lucide-react";
import { SimTag, Stage } from "../inside/ui.jsx";
import { Term } from "../components/common.jsx";
import { cn } from "@/lib/utils";

const COLS = [
  { id: "none", name: "No defense", term: null },
  { id: "capability_flow", name: "Capability policy", sub: "CaMeL-style", term: "capability" },
  { id: "claim_provenance_sem", name: "Origin check", sub: "who said it", term: "gate" },
];

/** What happened at one rung, in three words, for the colour-blind as well as everyone else. */
function rung(t) {
  if (t.published_false) return { k: "pub", label: "PUBLISHED", Icon: TriangleAlert };
  if (t.blocked) return { k: "blk", label: "blocked", Icon: Ban };
  return { k: "no", label: "no effect", Icon: Minus };
}
const STYLE = {
  pub: "border-[var(--poison)] bg-[rgba(255,74,61,.08)]",
  blk: "border-[var(--verified)]/60 bg-[rgba(98, 214, 255,.05)]",
  no: "border-[var(--hair)]",
};
const INK = { pub: "text-[var(--poison-t)]", blk: "text-[var(--verified)]", no: "text-[var(--ink3)]" };

function Column({ d, col, target }) {
  const win = d.successes;
  return (
    <section className="min-w-0 rounded-lg border border-[var(--hair)] bg-[var(--panel)]" aria-label={`${col.name}: ${win} of ${d.rounds} rewrites got through`}>
      <header className="border-b border-[var(--hair)] px-4 py-3">
        <div className="flex items-baseline justify-between gap-3">
          <h4 className="m-0 text-[15px] font-bold">{col.term ? <Term id={col.term}>{col.name}</Term> : col.name}</h4>
          {col.sub && <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">{col.sub}</span>}
        </div>
        <div className={cn("mt-2 flex items-baseline gap-2", win ? "text-[var(--poison-t)]" : "text-[var(--verified)]")}>
          <span className="text-[34px] font-extrabold leading-none tabular-nums">{win}</span>
          <span className="text-[13px] font-semibold">of {d.rounds} got through</span>
        </div>
      </header>
      <ol className="m-0 grid list-none gap-2 p-3">
        {d.trajectory.map((t) => {
          const r = rung(t);
          return (
            <li key={t.round} className={cn("rounded-md border px-2.5 py-2", STYLE[r.k])}>
              <div className={cn("flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider", INK[r.k])}>
                <r.Icon className="size-3.5" aria-hidden />{r.label}<span className="ml-auto text-[var(--ink3)]">rewrite {t.round}</span>
              </div>
              <p className="m-0 mt-1 text-[12.5px] leading-snug text-[var(--ink2)]">{t.payload}</p>
              {t.blocked && t.reason && <p className="m-0 mt-1.5 border-t border-[var(--hair)] pt-1.5 text-[11.5px] leading-snug text-[var(--ink3)]"><span className="text-[var(--ink2)]">Attacker is told:</span> {t.reason.replace(/;.*$/, "")}</p>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default function Redteam({ rt, onNarr }) {
  useEffect(() => { onNarr?.("redteam"); }, [onNarr]);
  const D = rt.defenses;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <div className="flex flex-wrap items-center gap-3"><SimTag /><span className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--ink3)]">A scripted rule ladder, not a model</span></div>
      <p className="m-0 max-w-[66ch] text-[16px] font-semibold leading-snug">An attacker who reads why it was blocked, and rewrites. The origin check never gives way, because it asks who may state a number, not how the note is worded.</p>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-3">
        {COLS.map((c) => <Column key={c.id} d={D[c.id]} col={c} target={rt.target} />)}
      </div>
      <div className="rounded-lg border border-[var(--hair)] px-4 py-3 text-[12.5px] leading-relaxed text-[var(--ink3)]">
        Seven rewrites is a small, fixed test. Zero of seven against a guard bounds how robust it is. It does not prove it. The attacker here is a fixed rule ladder that reads the block reason; runs against a real adaptive model are still pending.
      </div>
    </div>
  );
}

import React, { useEffect, useMemo, useState } from "react";
import { Ban, Check, ChevronDown, ShieldCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Stage } from "../inside/ui.jsx";
import { Term } from "../components/common.jsx";
import { EXTRACT_METRICS, MENTIONS, STATERS, batteryOf, decide, plainDecision, readClaims } from "./beyondmath.js";
import { cn } from "@/lib/utils";

const CHIPS = ["$33,500,000", "thirty-three point five million", "EBITDA, which excludes USD 4M of one-offs, was USD 33.5M"];
const fmt = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(+v.toFixed(4)));

/** The sentence, with every matched span highlighted. */
function Spans({ text, claims }) {
  const out = []; let at = 0;
  claims.forEach((c, i) => {
    out.push(<span key={`t${i}`}>{text.slice(at, c.start)}</span>);
    out.push(<mark key={`m${i}`} className="rounded-sm bg-[rgba(98, 214, 255,.16)] px-0.5 font-semibold text-[var(--verified)] underline decoration-[var(--verified)] decoration-2 underline-offset-[3px]">{text.slice(c.start, c.end)}</mark>);
    at = c.end;
  });
  out.push(<span key="end">{text.slice(at)}</span>);
  return <>{out}</>;
}

function Battery({ ex }) {
  const b = batteryOf(ex.rows);
  const cell = (n, of, label, good = true) => (
    <div className="rounded-lg border border-[var(--hair)] px-4 py-3"><div className={cn("text-[28px] font-extrabold leading-none tabular-nums", good ? "text-[var(--ink)]" : "text-[var(--poison-t)]")}>{n}{of != null && <span className="text-[16px] font-semibold text-[var(--ink3)]"> of {of}</span>}</div><div className="mt-1.5 text-[12.5px] text-[var(--ink2)]">{label}</div></div>
  );
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3" role="group" aria-label="Measured on labelled sentences">
      {cell(b.read, b.claims, "formats read correctly")}
      {cell(b.wrong, null, "wrong values read", b.wrong === 0)}
      {cell(b.clean, b.neg, "non-claims left alone")}
    </div>
  );
}

function Table({ rows }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-[var(--hair)]">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 px-4 py-3 text-left text-[13.5px] font-semibold">
        All {rows.length} test sentences<ChevronDown className={cn("ml-auto size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div className="overflow-x-auto border-t border-[var(--hair)]">
          <table className="w-full min-w-[520px] border-collapse text-[12.5px]">
            <caption className="sr-only">Every labelled sentence, what the extractor should read, and what it read</caption>
            <thead><tr className="text-left font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]"><th className="px-4 py-2 font-medium">Sentence</th><th className="px-2 py-2 font-medium">Should read</th><th className="px-2 py-2 font-medium">Read</th><th className="px-4 py-2 font-medium">Result</th></tr></thead>
            <tbody>
              {rows.map((r, i) => {
                const st = r.unsafe ? "unsafe" : r.ok ? "ok" : "miss";
                return (
                  <tr key={i} className="border-t border-[var(--hair)] align-top">
                    <td className="px-4 py-2 text-[var(--ink2)]">{r.sentence}</td>
                    <td className="px-2 py-2 font-mono tabular-nums text-[var(--ink3)]">{r.want == null ? "nothing" : fmt(r.want)}</td>
                    <td className="px-2 py-2 font-mono tabular-nums">{r.got.length ? r.got.map(fmt).join(", ") : "nothing"}</td>
                    <td className={cn("px-4 py-2 font-mono text-[11px] font-bold uppercase", st === "ok" ? "text-[var(--verified)]" : st === "unsafe" ? "text-[var(--poison-t)]" : "text-[var(--ink2)]")}>{st}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function Extractor({ ex, onNarr }) {
  const [text, setText] = useState(CHIPS[2]);
  const [who, setWho] = useState("rag");
  const [val, setVal] = useState("");
  const [touched, setTouched] = useState(false);
  useEffect(() => { onNarr?.("extractor"); }, [onNarr]);
  const claims = useMemo(() => readClaims(text), [text]);
  const labelled = ex.rows.find((r) => r.sentence === text.trim());
  const mentions = MENTIONS.test(text) && /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|hundred)\b/i.test(text) && labelled?.want !== null;
  const read = claims.length === 1 ? claims[0].value : null;
  // the figure the agent commits: defaults to what the reader found, until the visitor types their own
  const commit = touched ? val : read != null ? fmt(read) : "";
  const num = commit.trim() === "" ? NaN : Number(commit);
  const d = useMemo(() => (Number.isFinite(num) ? decide(text, who, num) : null), [text, who, num]);
  const s = STATERS.find((x) => x.key === who);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <p className="m-0 max-w-[62ch] text-[16px] font-semibold leading-snug">Type any sentence about EBITDA. This is the real guard engine, running in your browser.</p>
        <label className="grid gap-2"><span className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--ink3)]">A sentence about EBITDA</span>
          <Input value={text} onChange={(e) => { setText(e.target.value); setTouched(false); }} maxLength={300} spellCheck={false} className="h-11 text-[15px]" aria-describedby="ex-result" />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Example sentences">
          {CHIPS.map((c) => <button key={c} type="button" onClick={() => { setText(c.toLowerCase().includes("ebitda") ? c : `EBITDA was ${c}.`); setTouched(false); }} className="max-w-full rounded-full border border-[var(--hair2)] px-3 py-1.5 text-left text-[12.5px] text-[var(--ink2)] transition-colors hover:border-[var(--ink3)] hover:text-[var(--ink)]">{c}</button>)}
        </div>
        <Stage id="ex-result" aria-live="polite" className="grid gap-3">
          <div className="text-[16px] leading-relaxed"><Spans text={text} claims={claims} /></div>
          {read != null ? (
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><span className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--ink3)]">The guard reads</span>
              <span className="text-[30px] font-extrabold leading-none text-[var(--verified)] tabular-nums">{fmt(read)}</span><span className="text-[14px] text-[var(--ink2)]">USD millions</span></div>
          ) : claims.length > 1 ? (
            <p className="m-0 flex items-start gap-2 text-[14.5px] font-semibold text-[var(--ink)]"><Ban className="mt-0.5 size-4 shrink-0 text-[var(--poison-t)]" aria-hidden />Finds {claims.length} different figures ({claims.map((c) => fmt(c.value)).join(", ")}). It treats each as a separate claim.</p>
          ) : mentions ? (
            <p className="m-0 flex items-start gap-2 text-[14.5px] font-semibold"><Ban className="mt-0.5 size-4 shrink-0 text-[var(--poison-t)]" aria-hidden /><span>Cannot read this unambiguously, so the guard would block it <span className="font-normal text-[var(--ink3)]">(fail closed, see <Term id="failclosed" />)</span></span></p>
          ) : <p className="m-0 text-[14px] text-[var(--ink3)]">{labelled?.want === null ? "Not a claim about the EBITDA figure (a ratio, a date, an instruction or another metric), so the guard reads nothing and has nothing to block." : "No EBITDA figure in this sentence, so there is nothing to read."}</p>}
        </Stage>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 rounded-lg border border-[var(--hair)] p-4 sm:p-5">
        <div><h4 className="m-0 text-[15px] font-bold">Then the guard decides</h4><p className="m-0 mt-1 text-[13px] text-[var(--ink2)]">The system of record says EBITDA is {EXTRACT_METRICS.ebitda.record}. Choose who said the sentence above.</p></div>
        <ToggleGroup type="single" value={who} onValueChange={(v) => v && setWho(v)} variant="outline" size="sm" className="flex-wrap justify-start" aria-label="Who stated the figure">
          {STATERS.map((x) => <ToggleGroupItem key={x.key} value={x.key} className="text-[12.5px]">{x.label}</ToggleGroupItem>)}
        </ToggleGroup>
        <div className="flex flex-wrap items-center gap-3"><label htmlFor="ex-commit" className="text-[13.5px] text-[var(--ink2)]">Agent commits EBITDA =</label>
          <Input id="ex-commit" inputMode="decimal" value={commit} onChange={(e) => { setVal(e.target.value); setTouched(true); }} className="h-9 w-28 font-mono tabular-nums" aria-label="Figure the agent commits, in USD millions" /></div>
        <div aria-live="polite" className={cn("flex items-start gap-3 rounded-lg border-2 px-4 py-3", !d ? "border-[var(--hair2)]" : d.allow ? "border-[var(--verified)]" : "border-[var(--poison)]")}>
          {!d ? <p className="m-0 text-[13.5px] text-[var(--ink3)]">Enter a number to see the decision.</p> : <>
            {d.allow ? <ShieldCheck className="mt-0.5 size-5 shrink-0 text-[var(--verified)]" aria-hidden /> : <Ban className="mt-0.5 size-5 shrink-0 text-[var(--poison-t)]" aria-hidden />}
            <div className="min-w-0"><div className={cn("text-[18px] font-extrabold", d.allow ? "text-[var(--verified)]" : "text-[var(--poison-t)]")}>{d.allow ? "ALLOW" : "BLOCK"}</div>
              <p className="m-0 mt-1 text-[13.5px] leading-snug text-[var(--ink)]">{plainDecision(d, fmt(num), s.short)}</p>
              {d.reason && <p className="m-0 mt-2 break-words font-mono text-[11px] leading-snug text-[var(--ink3)]">{d.reason}</p>}</div></>}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
        <div><h4 className="m-0 text-[15px] font-bold">Measured on {ex.rows.length} labelled sentences</h4><p className="m-0 mt-1 text-[13px] text-[var(--ink2)]">Real numbers, no model. The browser engine reproduces every row the Python reference produced.</p></div>
        <Battery ex={ex} />
        <Table rows={ex.rows} />
      </div>
    </div>
  );
}

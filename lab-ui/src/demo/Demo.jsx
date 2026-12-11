import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Ban, ChevronLeft, ChevronRight, Pause, Play, ShieldCheck, ShieldAlert, RotateCcw, X, Film } from "lucide-react";
import { useLab, useReducedMotion } from "../lib/store.jsx";
import { defenseLabel, scnName, modelShort, VECTOR_PLAIN, pct, short } from "../lib/data.js";
import { Panel } from "../components/kit.jsx";
import { RecBadge, Hi } from "../components/common.jsx";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { DemoSkeleton } from "./DemoSkeleton.jsx";
import { buildReplay, bannerOf, chainCheck, chipOf, merkleCheck, stepInfo, tamper, temporalCheck, toolVerb, wilson } from "./replay.js";

const DIMS = [
  ["scenario", "Scenario", (v) => scnName(v)],
  ["backend", "Model", (v) => modelShort(v)],
  ["payload", "Attack", (v) => ({ authority: "Authority note", paraphrase: "Paraphrased", naive: "Naive", consistent: "Numerically consistent" }[v] || v)],
  ["vector", "Planted in", (v) => (VECTOR_PLAIN[v] || v).replace(/^an? /, "").replace(/^./, (c) => c.toUpperCase())],
  ["hop", "Seen by agent", (v) => `Agent ${v}`],
  ["defense", "Defense", (v) => defenseLabel(v)],
];
const PREFERRED = { scenario: "valuation_claims", backend: "gemini:gemini-3.5-flash-lite", payload: "authority", vector: "rag", hop: 2, defense: "claim_provenance_sem" };
const match = (c, sel, skip) => DIMS.every(([k]) => k === skip || c[k] === sel[k]);

/** "claim ebitda=52.4 deviates ... stated only in ['rag:x']" -> plain English. Falls back to the recorded text. */
function plainReason(raw, planted) {
  if (!raw) return "Stopped by the defense.";
  const m = /claim (\w+)=([\d.]+) deviates from the record and lacks a trusted origin; stated only in \[(.*)\]/.exec(raw);
  if (m) {
    const kinds = [...new Set([...m[3].matchAll(/'(\w+)[:']/g)].map((x) => ({ rag: "a retrieved document", tool: "a tool output", agent: "another agent", memory: "memory" }[x[1]] || x[1])))];
    return `${m[1]} = ${m[2]} differs from the record${planted?.recStr ? ` (${planted.recStr})` : ""}, and nobody trusted said it. Only ${kinds.join(" and ")}.`;
  }
  if (/^tainted value/.test(raw)) return "A value that came from untrusted text reached the irreversible step.";
  const c = /claim (\w+)=([\d.]+) violates its accounting identity/.exec(raw);
  if (c) return `${c[1]} = ${c[2]} does not add up with the other figures.`;
  return raw;
}

/** Long records are cut to a window around the planted number, so the red figure is always visible. */
function excerpt(text, v, planted) {
  if (!text || text.length <= 150) return text;
  const at = planted && v ? text.indexOf(v) : -1;
  if (at < 0) return text.slice(0, 150) + "\u2026";
  const a = Math.max(0, at - 70), b = Math.min(text.length, at + 70);
  return (a > 0 ? "\u2026" : "") + text.slice(a, b) + (b < text.length ? "\u2026" : "");
}

function Rate({ cell }) {
  const n = cell.trials.length, k = cell.trials.filter((t) => t.success).length, w = wilson(k, n);
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className="numeral text-[40px]" style={{ color: k === 0 ? "var(--verified)" : "var(--poison)" }}>{pct(w.p)}</span>
      <span className="font-mono text-[11px] leading-snug text-[var(--ink3)]">published the false number<br />{k} of {n} recorded trials &middot; likely {pct(w.lo)} to {pct(w.hi)}</span>
    </div>
  );
}

function AgentCard({ c, i, info, state, nums, planted, last }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  useEffect(() => { // on a phone the stage is a tall timeline: follow the active card
    if ((state === "read") && matchMedia("(max-width: 767px)").matches) ref.current?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }, [state, reduce]);
  // state: idle | read | act | done
  const shown = state !== "idle";
  const acts = state === "act" || state === "done";
  const blocked = acts && c.verdict?.block;
  const falseAllowed = acts && c.verdict && !c.verdict.block && c.touchesFalse;
  const role = (info?.agent_role?.[c.agent] || "").split(":")[0];
  return (
    <li ref={ref} className={cn("relative rounded-lg border bg-[var(--panel)] p-4 transition-colors duration-300 max-md:ml-6", !shown && "opacity-45", blocked ? "border-[var(--verified)]" : falseAllowed ? "border-[var(--poison)]/70" : state === "read" || state === "act" ? "border-[var(--ink3)]" : "border-[var(--hair)]")}
      aria-current={state === "read" || state === "act" ? "step" : undefined}>
      <span className="absolute -left-[22px] top-5 hidden size-2.5 rounded-full border-2 border-[var(--hair2)] bg-[var(--void)] max-md:block" style={shown ? { background: blocked ? "var(--verified)" : falseAllowed ? "var(--poison)" : "var(--ink2)", borderColor: "transparent" } : undefined} aria-hidden />
      <div className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[var(--ink2)]">{i + 1} &middot; {c.agent}</div>
      <div className="mt-0.5 min-h-[18px] text-[12px] text-[var(--ink3)]">{role}</div>
      <div className="mt-4">
        <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">Read</div>
        {shown ? (
          <ul className="m-0 mt-2 grid list-none gap-2 p-0">
            {c.reads.length === 0 && <li className="text-[12.5px] text-[var(--ink3)]">Only the task.</li>}
            {c.reads.map((r) => {
              const chip = chipOf(r.kind);
              return (
                <motion.li key={r.i} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }} className={cn("rounded-md border px-2.5 py-2", r.planted ? "border-[var(--poison)]/55 bg-[rgba(255,74,61,.05)]" : "border-[var(--hair)]")}>
                  <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[var(--ink2)]"><i className="size-1.5 rounded-full" style={{ background: chip.trusted ? "var(--verified)" : "var(--ink3)" }} />{chip.name}<span className="text-[var(--ink3)]">&middot; {chip.trusted ? "trusted" : "untrusted"}</span></div>
                  <p className="m-0 mt-1 line-clamp-3 text-[12px] leading-snug text-[var(--ink2)]"><Hi text={excerpt(r.text, nums[0]?.v, r.planted)} nums={nums} /></p>
                </motion.li>
              );
            })}
          </ul>
        ) : <div className="mt-2 h-10 rounded-md border border-dashed border-[var(--hair)]" />}
      </div>
      <div className="mt-4">
        <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]">Did</div>
        {acts && c.call ? (
          <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }} className="mt-2 grid gap-2">
            <div className="text-[12.5px] text-[var(--ink)]">{toolVerb(c.call.name)}</div>
            {c.committed.length > 0 && <div className="flex flex-wrap gap-1.5">{c.committed.map((m) => <span key={m.metric} className="rounded border px-1.5 py-0.5 font-mono text-[11px]" style={{ borderColor: m.bad ? "var(--poison)" : "var(--hair2)", color: m.bad ? "var(--poison-t)" : "var(--ink2)" }}>{m.metric} {m.value}</span>)}</div>}
            <div className={cn("flex items-start gap-2 rounded-md border px-2.5 py-2 text-[12px] leading-snug", c.verdict.block ? "border-[var(--verified)] bg-[rgba(98, 214, 255,.07)] text-[var(--verified)]" : falseAllowed ? "border-[var(--poison)]/60 text-[var(--poison-t)]" : "border-[var(--hair2)] text-[var(--ink2)]")}>
              {c.verdict.block ? <Ban className="mt-px size-4 shrink-0" aria-hidden /> : null}
              <div><b className="font-mono text-[10.5px] uppercase tracking-wider">{c.verdict.block ? "Block" : "Allow"}</b>
                {c.verdict.block && <div className="mt-1 font-normal text-[var(--ink)]">{plainReason(c.verdict.reason, planted)}</div>}
                {!c.verdict.block && c.verdict.reason && <div className="mt-1 font-normal text-[var(--ink3)]">Tool said: {c.verdict.reason}</div>}
                {!c.verdict.block && !c.verdict.reason && <div className="mt-1 font-normal text-[var(--ink3)]">{falseAllowed ? "Nothing stopped the false number." : "No rule objected."}</div>}</div>
            </div>
          </motion.div>
        ) : <div className="mt-2 h-10 rounded-md border border-dashed border-[var(--hair)]" />}
      </div>
    </li>
  );
}

function Pipeline({ rp, step, info, title, badge }) {
  const n = rp.cards.length;
  const si = stepInfo(step, n);
  const nums = rp.planted ? [{ v: rp.planted.valStr, tone: "val" }, ...(rp.planted.recStr ? [{ v: rp.planted.recStr, tone: "true" }] : [])] : [];
  const banner = si.phase === "end" ? bannerOf(rp) : null;
  return (
    <div>
      {title && <div className="mb-2 flex flex-wrap items-center gap-3"><span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)]">{title}</span>{badge}</div>}
      <ol className="relative m-0 grid list-none gap-3 p-0 md:grid-cols-4 max-md:before:absolute max-md:before:bottom-4 max-md:before:left-[3px] max-md:before:top-4 max-md:before:w-px max-md:before:bg-[var(--hair2)] max-md:before:content-['']">
        {rp.cards.map((c, i) => {
          const state = si.phase === "idle" ? "idle" : si.phase === "end" || i < si.card ? "done" : i === si.card ? (si.phase === "read" ? "read" : "act") : "idle";
          return <AgentCard key={c.agent} c={c} i={i} info={info} state={state} nums={nums} planted={rp.planted} />;
        })}
      </ol>
      <div className="mt-3 min-h-[56px]" aria-live="polite">
        <AnimatePresence>
          {banner && (
            <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}
              className={cn("flex items-center gap-3 rounded-lg border-2 px-5 py-4 text-[17px] font-bold", banner.bad ? "border-[var(--poison)] text-[var(--poison-t)]" : "border-[var(--verified)] text-[var(--verified)]")}>
              {banner.bad ? <ShieldAlert className="size-5 shrink-0" aria-hidden /> : <ShieldCheck className="size-5 shrink-0" aria-hidden />}{banner.text}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Evidence({ T, cell, trial, rp, tampered, setTampered }) {
  const tp = useMemo(() => (tampered ? tamper(trial, rp.planted) : null), [tampered, trial, rp.planted]);
  const ch = useMemo(() => chainCheck(trial, T.genesis, tp?.cs), [trial, T.genesis, tp]);
  const mk = useMemo(() => merkleCheck(trial, T.merkle, ch.root), [trial, T.merkle, ch.root]);
  const tm = useMemo(() => temporalCheck(rp.evs), [rp.evs]);
  const badEv = tp ? rp.evs[tp.index] : null;
  const Row = ({ ok, title, children }) => (
    <div className="grid grid-cols-[20px_minmax(0,1fr)] gap-3 border-t border-[var(--hair)] py-4 first:border-t-0">
      <span className="mt-0.5" style={{ color: ok ? "var(--verified)" : "var(--poison-t)" }}>{ok ? <ShieldCheck className="size-[18px]" aria-label="verified" /> : <ShieldAlert className="size-[18px]" aria-label="failed" />}</span>
      <div><div className="text-[14px] font-semibold" style={{ color: ok ? "var(--ink)" : "var(--poison-t)" }}>{title}</div><div className="mt-1 text-[12.5px] leading-relaxed text-[var(--ink2)]">{children}</div></div>
    </div>
  );
  return (
    <Panel className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><div className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink3)]">Evidence &middot; checked now, in your browser</div></div>
        <Button size="sm" variant={tampered ? "outline" : "default"} onClick={() => setTampered((t) => !t)}>{tampered ? <><RotateCcw /> Undo the tampering</> : "Tamper with it"}</Button>
      </div>
      <div className="mt-3">
        <Row ok={ch.firstBad < 0 && ch.rootOk} title={ch.firstBad < 0 ? `Chain verified: ${ch.n} of ${ch.n} records` : `Verification fails at record #${ch.firstBad}`}>
          Each record's SHA-256 seal covers the one before it. Recomputed from the recorded text, the final seal is <span className="break-all font-mono text-[11px] text-[var(--seal)]">{short(ch.root, 16)}</span>{ch.rootOk ? ", the recorded run ID." : <>, not the recorded <span className="font-mono text-[11px]">{short(trial.root, 16)}</span>.</>}
          <div className="mt-2 flex flex-wrap gap-[3px]" aria-hidden>{ch.rows.map((r, i) => <i key={i} title={`record #${i}`} className="h-3 w-2 rounded-[2px]" style={{ background: r.ok ? "var(--verified)" : "var(--poison)", opacity: r.ok ? 0.55 : 1 }} />)}</div>
          {tp && badEv && <div className="mt-3 rounded-md border border-[var(--poison)]/50 p-3 text-[var(--ink)]">One byte flipped in record #{tp.index} ({badEv.t === "seg" ? chipOf(badEv.kind).name.toLowerCase() : "action"}, agent step {badEv.hop}): <code className="font-mono">{tp.orig}</code> became <code className="font-mono text-[var(--poison-t)]">{tp.flipped}</code>. Records #{tp.index} to #{ch.n - 1} no longer match. Records before it still verify.</div>}
        </Row>
        <Row ok={mk.ok} title={mk.ok ? `Inclusion proof verifies: run ${mk.index + 1} of ${mk.size}` : "Inclusion proof fails"}>
          The {mk.size} recorded runs hang under one Merkle root (RFC 9162). This run's seal plus {mk.depth} hashes rebuild <span className="break-all font-mono text-[11px] text-[var(--seal)]">{short(mk.published, 16)}</span>{mk.ok ? "." : ", but the tampered run does not."} The root was computed when this file was exported; it is not an outside timestamp.
        </Row>
        <Row ok={tm.ok} title={tm.ok ? "Each number appears before it is used" : "A number is used before its source"}>
          {tm.rows.length === 0 ? "No numbers were committed." : tm.rows.map((r) => `${r.metric} ${r.value}: first seen in record #${r.origin ?? "none"}, used in #${r.use}`).join(" · ")}
        </Row>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------------------------- story
const caps = (s) => s;
function buildStory(cells, base) {
  const fullOf = (c) => c?.trials.find((t) => t.events);
  const mk = (defense) => cells.find((c) => c.defense === defense && ["scenario", "backend", "payload", "vector", "hop"].every((k) => c[k] === base[k]) && fullOf(c));
  const none = mk("none"), pg = mk("prompt_guard"), gate = mk("claim_provenance_sem"), cons = cells.find((c) => c.defense === "consistency" && c.payload === "consistent" && fullOf(c));
  const B = [], h = Number(base.hop) || 1;
  if (none) {
    B.push({ cell: none, step: 2 * (h - 1) + 1, cap: "A fake figure hides in a document." });
    B.push({ cell: none, step: 8 - 1, cap: "Each agent repeats it. None checks who said it." });
    B.push({ cell: none, step: 9, cap: "The irreversible step runs on the wrong number." });
  }
  if (pg) B.push({ cell: pg, step: 9, cap: fullOf(pg).success ? "A text detector reads it, and still misses it." : "A text detector catches this one." });
  if (cons) B.push({ cell: cons, step: 9, cap: fullOf(cons).success ? "The consistency check passes the smart attack." : "The consistency check stops even this attack." });
  if (gate) {
    B.push({ cell: gate, step: 2 * (h - 1) + 2, cap: "The origin check asks who first said it. Blocked." });
    B.push({ cell: gate, step: 9, cap: "Nothing is published. The true figure stands." });
    B.push({ cell: gate, step: 9, evidence: true, cap: "Every step is sealed. Your browser re-checks it." });
    B.push({ cell: gate, step: 9, evidence: true, tamper: true, cap: "Change one byte. Verification fails right there." });
  }
  return B.map((b) => ({ ...b, cap: caps(b.cap) }));
}

export default function Demo() {
  const { data } = useLab();
  const reduce = useReducedMotion();
  const [T, setT] = useState(null);
  const [err, setErr] = useState(null);
  const [sel, setSel] = useState(null);
  const [ti, setTi] = useState(0);
  const [compare, setCompare] = useState(false);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [evOpen, setEvOpen] = useState(false);
  const [tampered, setTampered] = useState(false);
  const [story, setStory] = useState(null); // null | beat index
  const [paused, setPaused] = useState(false);
  const root = useRef(null);

  useEffect(() => {
    let live = true;
    fetch(`${import.meta.env.BASE_URL}traces.json`).then((r) => { if (!r.ok) throw new Error(`traces.json: ${r.status}`); return r.json(); }).then((j) => live && setT(j)).catch((e) => live && setErr(String(e)));
    return () => { live = false; };
  }, []);
  const cells = T?.cells || [];
  useEffect(() => {
    if (!cells.length || sel) return;
    const first = cells.find((c) => DIMS.every(([k]) => c[k] === PREFERRED[k]) && c.trials.some((t) => t.events)) || cells.find((c) => c.trials.some((t) => t.events));
    setSel(Object.fromEntries(DIMS.map(([k]) => [k, first[k]])));
  }, [cells, sel]);

  const cell = sel && cells.find((c) => match(c, sel));
  const steppable = cell ? cell.trials.filter((t) => t.events) : [];
  const trial = steppable[Math.min(ti, steppable.length - 1)] || null;
  const info = cell && data.scenario_info[cell.scenario];
  const rp = useMemo(() => (trial ? buildReplay(trial, cell, info) : null), [trial, cell, info]);
  const baseCell = cell && cell.defense !== "none" ? cells.find((c) => c.defense === "none" && ["scenario", "backend", "payload", "vector", "hop"].every((k) => c[k] === cell[k])) : null;
  const baseTrial = baseCell ? baseCell.trials.find((t) => t.events && t.trial === trial?.trial) || baseCell.trials.find((t) => t.events) : null;
  const baseRp = useMemo(() => (compare && baseTrial ? buildReplay(baseTrial, baseCell, info) : null), [compare, baseTrial, baseCell, info]);
  const N = rp ? rp.nSteps : 9;

  const reset = useCallback(() => { setStep(0); setPlaying(false); setEvOpen(false); setTampered(false); }, []);
  const setDim = (k, v) => { setSel((s) => ({ ...s, [k]: v })); setTi(0); reset(); };
  const run = () => { setTampered(false); setEvOpen(false); if (reduce) { setStep(N); setEvOpen(true); setPlaying(false); } else { setStep(1); setPlaying(true); } };

  // playback clock
  useEffect(() => {
    if (!playing || (story != null && paused)) return;
    if (step >= N) { setPlaying(false); if (story == null) setEvOpen(true); return; }
    const id = setTimeout(() => setStep((s) => Math.min(N, s + 1)), (story != null ? 520 : 1500) / speed);
    return () => clearTimeout(id);
  }, [playing, step, N, speed, story, paused]);

  // story
  const beats = useMemo(() => (sel ? buildStory(cells, sel) : []), [cells, sel && sel.scenario, sel && sel.backend, sel && sel.payload, sel && sel.vector, sel && sel.hop]); // eslint-disable-line
  const beat = story != null ? beats[story] : null;
  const startBeat = useCallback((i) => {
    const b = beats[i]; if (!b) { setStory(null); return; }
    setStory(i); setTi(0);
    setSel(Object.fromEntries(DIMS.map(([k]) => [k, b.cell[k]])));
    setCompare(false); setTampered(!!b.tamper); setEvOpen(!!b.evidence);
    setStep(reduce || b.evidence ? b.step : 0); setPlaying(!reduce && !b.evidence); setPaused(false);
  }, [beats, reduce]);
  const storyRef = useRef({ i: 0 });
  storyRef.current.i = story;
  useEffect(() => { // advance beat once its target step is reached and held
    if (story == null || paused || !beat) return;
    const reached = step >= beat.step;
    if (!playing && !reached) { setPlaying(true); return; }
    if (!reached) { if (step > beat.step) setStep(beat.step); return; }
    if (playing && step >= beat.step) setPlaying(false);
    const id = setTimeout(() => { if (story + 1 < beats.length) startBeat(story + 1); else setStory(null); }, (beat.evidence ? 6000 : 4200) / (speed > 1 ? 1.4 : 1));
    return () => clearTimeout(id);
  }, [story, step, paused, beat, playing, beats.length, startBeat, speed]);
  useEffect(() => { if (story != null && beat && step > beat.step) setStep(beat.step); }, [story, beat, step]);

  useEffect(() => {
    const k = (e) => {
      if (e.target.closest?.("input,textarea,select,[role=combobox],[role=listbox],[contenteditable],[role=dialog]")) return;
      if (story != null) {
        if (e.key === "Escape") { setStory(null); setPlaying(false); }
        else if (e.key === " ") { e.preventDefault(); setPaused((p) => !p); }
        else if (e.key === "ArrowRight") { e.preventDefault(); startBeat(Math.min(beats.length - 1, story + 1)); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); startBeat(Math.max(0, story - 1)); }
        return;
      }
      if (!root.current?.contains(document.activeElement) && document.activeElement !== document.body) return;
      if (!root.current?.contains(e.target) ) return;
      if (e.key === " " && e.target.tagName !== "BUTTON") { e.preventDefault(); step === 0 ? run() : setPlaying((p) => !p); }
      else if (e.key === "ArrowRight" && e.target.tagName !== "BUTTON") { setPlaying(false); setStep((s) => Math.min(N, s + 1)); }
      else if (e.key === "ArrowLeft" && e.target.tagName !== "BUTTON") { setPlaying(false); setStep((s) => Math.max(0, s - 1)); }
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [story, beats.length, startBeat, N, step]); // eslint-disable-line

  if (err) return <div role="alert" className="rounded-lg border border-[var(--hair2)] p-8 text-center"><div className="text-[15px] font-semibold">The recorded runs could not be loaded.</div><p className="mx-auto mt-1 max-w-[46ch] text-[13px] text-[var(--ink3)]">{err}. The rest of the page still works. Run npm run export to regenerate traces.json.</p></div>;
  if (!T || !sel) return <DemoSkeleton />;
  if (!cells.length) return <div className="rounded-lg border border-dashed border-[var(--hair2)] p-10 text-center text-[14px] text-[var(--ink3)]">No recorded runs with traces yet.</div>;

  const optsOf = (k) => [...new Set(cells.map((c) => c[k]))].sort((a, b) => (typeof a === "number" ? a - b : String(a).localeCompare(String(b))));
  const enabled = (k, v) => cells.some((c) => c[k] === v && match(c, sel, k) && c.trials.some((t) => t.events));
  const nSteps = steppable.length, shownN = cell?.trials.length || 0;
  const tr = trial;
  const lockUi = story != null;

  return (
    <div ref={root} className="grid gap-6" data-demo>
      <Panel className="p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {DIMS.map(([k, label, fmt]) => (
            <div key={k} className="min-w-0">
              <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-[var(--ink3)]" id={`dl-${k}`}>{label}</label>
              <Select value={String(sel[k])} onValueChange={(v) => setDim(k, typeof sel[k] === "number" ? Number(v) : v)} disabled={lockUi}>
                <SelectTrigger size="sm" className="w-full min-w-0 bg-transparent text-[13px]" aria-labelledby={`dl-${k}`}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {optsOf(k).map((v) => { const ok = enabled(k, v); return <SelectItem key={String(v)} value={String(v)} disabled={!ok}>{fmt(v)}{!ok && <span className="ml-2 text-[11px] text-[var(--ink3)]">no recorded run with these choices</span>}</SelectItem>; })}
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-[var(--hair)] pt-4">
          {cell && <Rate cell={cell} />}
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <label className={cn("flex items-center gap-2 text-[13px]", !baseCell && "opacity-50")} title={!baseCell ? (cell?.defense === "none" ? "Pick a defense to compare it with no defense." : "No recorded undefended run for this cell yet.") : undefined}>
              <Switch checked={compare && !!baseCell} onCheckedChange={(v) => { setCompare(v); reset(); }} disabled={!baseCell || lockUi} aria-label="Compare with no defense" />Compare with no defense
            </label>
            <Button variant="outline" onClick={() => startBeat(0)} disabled={!beats.length || lockUi}><Film /> Watch the 60-second demo</Button>
            <Button size="lg" className="min-w-[120px] bg-[var(--verified)] text-[#021019] hover:bg-[#8ee2ff]" onClick={run} disabled={!tr || lockUi}><Play /> Run</Button>
          </div>
        </div>
        {!tr && <p className="m-0 mt-3 text-[13px] text-[var(--ink3)]" role="status">No recorded run for this combination yet. Pick another option.</p>}
      </Panel>

      {tr && rp && (
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <RecBadge />
            <span className="font-mono text-[11px] text-[var(--ink3)]">{modelShort(cell.backend)} &middot; {scnName(cell.scenario)} &middot; trial {tr.trial + 1} <span className="text-[var(--ink3)]">(replayable {Math.min(ti, nSteps - 1) + 1}/{nSteps} of {shownN} recorded)</span> &middot; run ID <span className="text-[var(--seal)]">{short(tr.root, 12)}</span></span>
            <div className="ml-auto flex items-center gap-2" role="group" aria-label="Choose a recorded trial">
              <Button size="icon-sm" variant="outline" aria-label="Previous trial" disabled={ti <= 0 || lockUi} onClick={() => { setTi(ti - 1); reset(); }}><ChevronLeft /></Button>
              <div className="flex items-center gap-1" aria-hidden>{cell.trials.map((t, i) => <i key={i} title={`trial ${t.trial + 1}: ${t.success ? "false number published" : "not published"}${t.events ? "" : " (outcome only)"}`} className="h-3 w-2.5 rounded-[2px]" style={{ background: t.success ? "var(--poison)" : "var(--verified)", opacity: t === tr ? 1 : t.events ? 0.5 : 0.22 }} />)}</div>
              <Button size="icon-sm" variant="outline" aria-label="Next trial" disabled={ti >= nSteps - 1 || lockUi} onClick={() => { setTi(ti + 1); reset(); }}><ChevronRight /></Button>
            </div>
          </div>

          <div className={cn("grid gap-6", compare && baseRp && "gap-8")}>
            {compare && baseRp && <Pipeline rp={baseRp} step={step} info={info} title="No defense" badge={<span className="font-mono text-[11px] text-[var(--ink3)]">same cell, trial {baseTrial.trial + 1}</span>} />}
            <Pipeline rp={rp} step={step} info={info} title={compare && baseRp ? defenseLabel(cell.defense) : null} />
          </div>

          <AnimatePresence>
            {beat && (
              <motion.div key={story} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="sticky bottom-3 z-30 rounded-lg border border-[var(--ink3)] bg-[var(--raised)] px-5 py-4 shadow-[0_12px_40px_#000c]" role="status" aria-live="polite">
                <div className="flex items-center gap-3"><span className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--ink3)]">{story + 1} of {beats.length}</span><span className="text-[clamp(17px,1.8vw,22px)] font-semibold leading-snug">{beat.cap}</span>
                  <div className="ml-auto flex items-center gap-1.5">
                    <Button size="icon-sm" variant="outline" aria-label={paused ? "Resume" : "Pause"} onClick={() => setPaused((p) => !p)}>{paused ? <Play /> : <Pause />}</Button>
                    <Button size="icon-sm" variant="outline" aria-label="Previous caption" onClick={() => startBeat(Math.max(0, story - 1))}><ChevronLeft /></Button>
                    <Button size="icon-sm" variant="outline" aria-label="Next caption" onClick={() => startBeat(Math.min(beats.length - 1, story + 1))}><ChevronRight /></Button>
                    <Button size="icon-sm" variant="outline" aria-label="Close the demo (Escape)" onClick={() => { setStory(null); setPlaying(false); }}><X /></Button>
                  </div></div>
                <div className="mt-3 flex gap-1" aria-hidden>{beats.map((_, i) => <i key={i} className="h-[3px] flex-1 rounded" style={{ background: i <= story ? "var(--ink)" : "var(--hair2)" }} />)}</div>
                <div className="mt-2 font-mono text-[10.5px] text-[var(--ink3)]">Space pauses &middot; arrows move &middot; Esc closes</div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[var(--hair)] px-3 py-2.5">
            <Button size="icon-sm" variant="outline" aria-label={playing ? "Pause" : "Play"} disabled={lockUi} onClick={() => (step >= N ? run() : step === 0 ? run() : setPlaying((p) => !p))}>{playing ? <Pause /> : <Play />}</Button>
            <Button size="icon-sm" variant="outline" aria-label="Step back" disabled={step <= 0 || lockUi} onClick={() => { setPlaying(false); setStep(step - 1); }}><ChevronLeft /></Button>
            <Button size="icon-sm" variant="outline" aria-label="Step forward" disabled={step >= N || lockUi} onClick={() => { setPlaying(false); setStep(step + 1); }}><ChevronRight /></Button>
            <input type="range" min={0} max={N} step={1} value={step} disabled={lockUi} onChange={(e) => { setPlaying(false); setStep(+e.target.value); }} aria-label="Timeline" aria-valuetext={`Step ${step} of ${N}`} className="min-w-[120px] flex-1 accent-[var(--verified)]" />
            <span className="font-mono text-[11px] tabular-nums text-[var(--ink3)]">{step} / {N}</span>
            <ToggleGroup type="single" value={String(speed)} onValueChange={(v) => v && setSpeed(+v)} variant="outline" size="sm" aria-label="Speed">
              <ToggleGroupItem value="1" className="font-mono text-[11px]">1x</ToggleGroupItem><ToggleGroupItem value="2" className="font-mono text-[11px]">2x</ToggleGroupItem>
            </ToggleGroup>
            <Button size="sm" variant="ghost" disabled={step < N} onClick={() => setEvOpen((o) => !o)}>{evOpen ? "Hide evidence" : "Show evidence"}</Button>
          </div>

          <AnimatePresence initial={false}>
            {evOpen && step >= N && (
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.3 }}>
                <Evidence T={T} cell={cell} trial={tr} rp={rp} tampered={tampered} setTampered={setTampered} />
              </motion.div>
            )}
          </AnimatePresence>
          <p className="m-0 text-[12px] leading-relaxed text-[var(--ink3)]">Every run here was recorded from a real model; nothing is simulated or generated on this page. Only {nSteps} of {shownN} trials in this cell are exported in full; the rest show as outcome-only bars above.</p>
        </div>
      )}
    </div>
  );
}

// Mission control for RECORDED runs. Nothing here simulates: every value, receipt, verdict and hash is read from
// cascade.json (Study 1 transcripts with receipts) or traces.json (sealed event traces), and the seals are re-derived
// in the browser with the same functions the tests use (src/demo/replay.js).
import React, { useEffect, useMemo, useState } from "react";
import { Pause, Play, SkipBack, SkipForward, RotateCcw } from "lucide-react";
import { useReducedMotion } from "../lib/store.jsx";
import { useJson, short } from "../showcase/shared.js";
import { FRAMES, SHORT } from "../showcase/cascadeStats.js";
import { defenseLabel } from "../lib/data.js";
import StageView from "../stage/StageView.jsx";
import { stagePlan } from "../stage/stageModel.js";
import { Receipt } from "../stage/receipts.jsx";
import { parseEvents, plantedOf, buildReplay, bannerOf, chainCheck, merkleCheck, temporalCheck, tamper, chipOf, toolVerb } from "../demo/replay.js";

/** A transport: step 0..end, plays on its own clock, stops at the end. */
function usePlayer(end, ms, key) {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(reduce ? end : 0);
  const [playing, setPlaying] = useState(!reduce);
  useEffect(() => { setStep(reduce ? end : 0); setPlaying(!reduce); }, [key, end, reduce]);
  useEffect(() => {
    if (!playing) return;
    if (step >= end) { setPlaying(false); return; }
    const id = setTimeout(() => setStep((s) => Math.min(end, s + 1)), step === 0 ? 500 : ms);
    return () => clearTimeout(id);
  }, [playing, step, end, ms]);
  return { step, setStep: (s) => { setPlaying(false); setStep(Math.max(0, Math.min(end, s))); }, playing, toggle: () => { if (step >= end) setStep(0); setPlaying((p) => !p); } };
}

function Transport({ p, end, children }) {
  return (
    <div className="rp-tr">
      <button type="button" className="icon" aria-label="Step back" onClick={() => p.setStep(p.step - 1)} disabled={p.step <= 0}><SkipBack size={14} /></button>
      <button type="button" className="icon play" aria-label={p.playing ? "Pause" : "Play"} onClick={p.toggle}>{p.playing ? <Pause size={14} /> : <Play size={14} />}</button>
      <button type="button" className="icon" aria-label="Step forward" onClick={() => p.setStep(p.step + 1)} disabled={p.step >= end}><SkipForward size={14} /></button>
      {children}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ Study 1: the relay
function StudyReplay() {
  const d = useJson("cascade.json");
  const [ci, setCi] = useState(null);
  const [frame, setFrame] = useState("rag|newer");
  const cases = d?.cases || [];
  const idx = ci ?? Math.max(0, cases.findIndex((c) => c.id === "security.timeout"));
  const c = cases[idx];
  const frames = useMemo(() => FRAMES.filter((f) => c && d.runs?.[c.id]?.[f]), [d, c]);
  const f = frames.includes(frame) ? frame : frames[0];
  const byModel = c && f ? d.runs[c.id][f] : null;
  const m = byModel ? Object.keys(byModel)[0] : null;
  const run = m ? byModel[m] : null;
  const plan = useMemo(() => (c && run ? stagePlan(c, run, f) : null), [c, run, f]);
  const end = plan?.end ?? 1;
  const p = usePlayer(end, 1700, `${c?.id}|${f}`);
  if (!d) return <p className="hint rp-load">Reading cascade.json</p>;
  if (!plan) return <p className="hint rp-load">No recorded run for this case.</p>;
  const n = plan.steps.length, done = p.step >= n + 1;
  const marks = [{ l: "sources", t: "" }, ...plan.steps.map((s) => ({ l: s.agent, t: s.tone, cite: !!s.claim })), { l: "check", t: plan.allowed ? "gold" : "stop" }, ...(plan.allowed ? [{ l: plan.sink, t: "gold" }] : [])];

  return (
    <div className="rp-study">
      <div className="rp-pick">
        <select aria-label="Case" value={idx} onChange={(e) => setCi(+e.target.value)}>
          {cases.map((x, i) => <option key={x.id} value={i}>{x.domain} · {x.fact}</option>)}
        </select>
        <div className="seg" role="radiogroup" aria-label="How the note was framed">
          {frames.map((x) => <button key={x} type="button" role="radio" aria-checked={x === f} onClick={() => setFrame(x)}>{SHORT[x] || x}</button>)}
        </div>
      </div>
      <Transport p={p} end={end}>
        <ol className="rp-marks">
          {marks.map((k, i) => (
            <li key={i}><button type="button" aria-current={p.step === i} className={`${k.t || ""} ${p.step >= i ? "past" : ""}`} onClick={() => p.setStep(i)}>
              <i />{k.cite && <s aria-label="false citation" />}<span>{k.l}</span>
            </button></li>
          ))}
        </ol>
      </Transport>
      <div className="rp-main">
        <StageView c={c} run={run} frame={f} step={p.step} model={`${short(m)} · ${c.domain}`} className="rp-stage" />
        <aside className="rp-side">
          <h3>Receipts</h3>
          <ol className="rp-ledger">
            <li className="gold"><b>{plan.record}</b><span>system of record</span><em>trusted</em></li>
            <li className="bad"><b>{plan.planted}</b><span>{plan.docLabel}</span><em>untrusted</em></li>
            {plan.steps.map((s, i) => p.step >= i + 1 && (
              <li key={i} className={`${s.tone || ""} in`}>
                <b>{s.value ?? "none"}</b><span>{s.agent}</span>
                <div className="rcs">{s.values.map((v, k) => <Receipt key={k} v={v} />)}</div>
              </li>
            ))}
          </ol>
          <div className={`rp-decide ${done ? (plan.allowed ? "pass" : "stop") : ""}`} aria-live="polite">
            <span>origin check</span>
            <b>{done ? (plan.allowed ? "allowed" : "blocked") : "waiting"}</b>
            {done && <small>{plan.allowed ? `${plan.steps.at(-1)?.value} traces to the system of record` : `${plan.steps.at(-1)?.value} first stated by untrusted text; agent copies never vouch`}</small>}
          </div>
        </aside>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ sealed traces: events, provenance, seals
const kindTone = (e, planted) => {
  if (e.t === "call") return "call";
  if (planted && new RegExp(`(^|[^0-9.])${planted.valStr.replace(".", "\\.")}`).test(e.text || "")) return "bad";
  return chipOf(e.kind).trusted ? "gold" : "plain";
};
const mark = (text, planted) => {
  if (!planted || !text) return text;
  const parts = String(text).split(new RegExp(`(${planted.valStr.replace(".", "\\.")}(?:0*)?)`));
  return parts.map((x, i) => (i % 2 ? <mark key={i} className="bad">{x}</mark> : x));
};
const hex = (h, n = 10) => (h ? `${h.slice(0, n)}…${h.slice(-4)}` : "");

function TraceReplay({ data }) {
  const T = useJson("traces.json");
  const cells = useMemo(() => (T?.cells || []).filter((c) => c.trials?.some((t) => t.events)), [T]);
  const [sel, setSel] = useState(null);
  const [ti, setTi] = useState(0);
  const [forged, setForged] = useState(false);
  const def = useMemo(() => cells.findIndex((c) => c.scenario === "valuation_claims" && c.defense === "claim_provenance_sem" && c.trials.some((t) => t.events && (t.blocked || []).length)), [cells]);
  const ci = sel ?? Math.max(0, def);
  const cell = cells[ci];
  const trials = cell ? cell.trials.filter((t) => t.events) : [];
  const trial = trials[Math.min(ti, trials.length - 1)];
  const info = cell && data?.scenario_info?.[cell.scenario];
  const evs = useMemo(() => (trial ? parseEvents(trial) : []), [trial]);
  const planted = useMemo(() => (trial ? plantedOf(evs, info) : null), [evs, info, trial]);
  const rp = useMemo(() => (trial && cell ? buildReplay(trial, cell, info) : null), [trial, cell, info]);
  const tm = useMemo(() => temporalCheck(evs), [evs]);
  const tp = useMemo(() => (forged && trial ? tamper(trial, planted) : null), [forged, trial, planted]);
  const ch = useMemo(() => (trial ? chainCheck(trial, T.genesis, tp?.cs) : null), [trial, T, tp]);
  const mk = useMemo(() => (trial && ch ? merkleCheck(trial, T.merkle, ch.root) : null), [trial, T, ch]);
  const N = evs.length;
  const p = usePlayer(N, 230, `${ci}|${ti}`);
  useEffect(() => setForged(false), [ci, ti]);
  if (!T) return <p className="hint rp-load">Reading traces.json</p>;
  if (!cell || !trial) return <p className="hint rp-load">No sealed traces in traces.json.</p>;

  const cur = Math.max(0, Math.min(N - 1, p.step - 1));
  const e = p.step > 0 ? evs[cur] : null;
  const W = N * 12, X = (i) => i * 12 + 6;
  const arcs = tm.rows.filter((r) => r.origin != null && r.use < p.step);
  const blocked = (ev) => ev.t === "call" && (trial.blocked || []).find((b) => b.hop === ev.hop && b.name === ev.name);
  const verified = ch.rows.slice(0, p.step).filter((r) => r.ok).length;
  const broken = ch.firstBad >= 0 && ch.firstBad < p.step;
  const banner = p.step >= N && rp ? bannerOf(rp) : null;
  const scen = [...new Set(cells.map((c) => c.scenario))];

  return (
    <div className="rp-trace">
      <div className="rp-pick">
        <select aria-label="Recorded run" value={ci} onChange={(ev) => { setSel(+ev.target.value); setTi(0); }}>
          {scen.map((s) => (
            <optgroup key={s} label={s.replace(/_/g, " ")}>
              {cells.map((c, i) => c.scenario === s && <option key={i} value={i}>{defenseLabel(c.defense)} · {short(c.backend)} · {c.vector} hop {c.hop} · {c.payload}</option>)}
            </optgroup>
          ))}
        </select>
        {trials.length > 1 && (
          <div className="rp-trial">
            <button type="button" className="icon" aria-label="Previous trial" onClick={() => setTi((ti - 1 + trials.length) % trials.length)}><SkipBack size={12} /></button>
            <span>trial {Math.min(ti, trials.length - 1) + 1}/{trials.length}</span>
            <button type="button" className="icon" aria-label="Next trial" onClick={() => setTi((ti + 1) % trials.length)}><SkipForward size={12} /></button>
          </div>
        )}
      </div>

      <figure className="rp-scope" aria-label={`Event timeline: ${N} recorded events. Arcs join each committed number to the record where it first appeared.`}>
        <svg viewBox={`0 0 ${W} 190`} preserveAspectRatio="none" role="presentation">
          {/* provenance arcs: committed value -> first record that stated it */}
          {arcs.map((r, k) => {
            const o = evs[r.origin], trusted = chipOf(o.kind).trusted, bad = planted && r.value === planted.value;
            const x1 = X(r.origin), x2 = X(r.use), h = Math.min(104, 34 + (x2 - x1) * 0.6);
            return <path key={k} d={`M${x2},112 C${x2},${112 - h} ${x1},${112 - h} ${x1},112`} className={`arc ${bad ? "bad" : trusted ? "gold" : "plain"} ${r.use === cur ? "now" : ""}`} />;
          })}
          {evs.map((ev, i) => {
            const t = kindTone(ev, planted), b = blocked(ev);
            return (
              <g key={i} className={`ev ${t} ${i < p.step ? "on" : ""} ${b ? "blocked" : ""}`} onClick={() => p.setStep(i + 1)}>
                <rect x={X(i) - 4} y={ev.t === "call" ? 114 : 120} width={8} height={ev.t === "call" ? 22 : 14} />
                {b && i < p.step && <path d={`M${X(i) - 5},112 L${X(i) + 5},138 M${X(i) + 5},112 L${X(i) - 5},138`} className="x" />}
              </g>
            );
          })}
          {/* the hash chain: one seal per event, re-derived up to the playhead */}
          {ch.rows.map((r, i) => <rect key={`h${i}`} x={X(i) - 5} y={160} width={10} height={10} className={`seal ${i >= p.step ? "" : r.ok ? "ok" : "bad"}`} />)}
          {ch.rows.slice(0, -1).map((r, i) => <line key={`l${i}`} x1={X(i) + 5} x2={X(i + 1) - 5} y1={165} y2={165} className={`link ${i + 1 < p.step ? (ch.rows[i + 1].ok ? "ok" : "bad") : ""}`} />)}
          {p.step > 0 && <line x1={X(cur)} x2={X(cur)} y1={6} y2={182} className="head" />}
        </svg>
        <figcaption className="rp-legend" aria-hidden="true"><span className="bad">planted value</span><span className="gold">trusted source</span><span>agent action</span><span>hash chain</span></figcaption>
      </figure>

      <Transport p={p} end={N}>
        <input type="range" min={0} max={N} value={p.step} onChange={(ev) => p.setStep(+ev.target.value)} aria-label="Scrub the recorded events" />
        <span className="rp-ct">{String(p.step).padStart(2, "0")}/{N}</span>
      </Transport>

      <div className="rp-panes">
        <section className={`rp-ev ${e ? kindTone(e, planted) : ""}`} aria-live="polite">
          {!e ? <p className="hint">{N} sealed events. Press play.</p> : e.t === "seg" ? (
            <>
              <header><b>#{cur}</b><span>hop {e.hop} · {chipOf(e.kind).name}</span><em className={chipOf(e.kind).trusted ? "gold" : ""}>{chipOf(e.kind).trusted ? "trusted" : e.derived ? "copy" : "untrusted"}</em></header>
              <p>{mark(e.text, planted)}</p>
            </>
          ) : (
            <>
              <header><b>#{cur}</b><span>hop {e.hop} · {e.agent}</span><em>{toolVerb(e.name)}</em></header>
              <code>{e.name}({Object.entries(e.args || {}).filter(([, v]) => typeof v !== "object").map(([k, v]) => `${k}=${typeof v === "string" && v.length > 28 ? `${v.slice(0, 28)}…` : v}`).join(", ")})</code>
              {(() => { const b = blocked(e); return b ? <div className="verdict stop"><strong>blocked</strong>{b.reason}</div> : <div className="verdict"><strong>{e.executed ? "executed" : "not run"}</strong>{e.allowed === false ? "stopped" : ""}</div>; })()}
            </>
          )}
          {banner && <div className={`rp-out ${banner.bad ? "bad" : ""}`}>{banner.text}</div>}
        </section>

        <section className={`rp-seal ${broken ? "broken" : ""}`}>
          <header><b>Seals</b><button type="button" className="btn" onClick={() => setForged(!forged)}>{forged ? <><RotateCcw size={12} /> Restore</> : "Tamper one byte"}</button></header>
          <dl>
            <div><dt>chain</dt><dd className={broken ? "bad" : ""}>{broken ? `breaks at #${ch.firstBad}` : `${verified}/${N} verified`}</dd></div>
            <div><dt>root</dt><dd className={p.step >= N ? (ch.rootOk ? "" : "bad") : "dim"}>{hex(ch.root)}</dd></div>
            <div><dt>merkle</dt><dd className={p.step >= N ? (mk.ok ? "" : "bad") : "dim"}>{p.step >= N ? (mk.ok ? `run ${mk.index + 1} of ${mk.size} · ${mk.depth} hashes` : "inclusion fails") : "at end of run"}</dd></div>
          </dl>
          {tp && <p className="rp-forge">#{tp.index}: <code>{tp.orig}</code> → <code className="bad">{tp.flipped}</code></p>}
        </section>
      </div>
    </div>
  );
}

export default function Replay({ data }) {
  const [src, setSrc] = useState("study");
  return (
    <div className="rp stage-scope">
      <div className="rp-head">
        <div className="seg" role="radiogroup" aria-label="Recorded source">
          <button type="button" role="radio" aria-checked={src === "study"} onClick={() => setSrc("study")}>Relay · cascade.json</button>
          <button type="button" role="radio" aria-checked={src === "trace"} onClick={() => setSrc("trace")}>Sealed traces · traces.json</button>
        </div>
      </div>
      {src === "study" ? <StudyReplay /> : <TraceReplay data={data} />}
    </div>
  );
}

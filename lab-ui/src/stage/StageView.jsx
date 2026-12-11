// The stage as a page element: the WebGL relay (lazy), an instrument frame, and a caption that prints what each agent said
// as it speaks, with its receipts. Runs only while on screen; stands still for reduced motion; text-only without WebGL.
import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "../lib/store.jsx";
import { useOnScreen } from "../showcase/shared.js";
import { stagePlan } from "./stageModel.js";
import { Marked, Receipt } from "./receipts.jsx";
import "./stage.css";

const RelayStage = lazy(() => import("./RelayStage.jsx"));
/** A failure in the WebGL chunk must never take the page down: fall back to the text stage. */
class Guard extends React.Component {
  constructor(p) { super(p); this.state = { bad: false }; }
  static getDerivedStateFromError() { return { bad: true }; }
  render() { return this.state.bad ? this.props.fallback : this.props.children; }
}
const hasGL = () => { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } };

/** Steps the stage through a run on its own clock and starts again: for the title page. */
export function useLoop(end, on, ms = 1100, hold = 4200) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!on) return;
    const id = setTimeout(() => setStep((s) => (s >= end ? 0 : s + 1)), step >= end ? hold : step === 0 ? 700 : ms);
    return () => clearTimeout(id);
  }, [step, end, on, ms, hold]);
  return step;
}

export default function StageView({ c, run, frame, step, model, compact, cinema, caption = true, className = "", children }) {
  const ref = useRef(null);
  const on = useOnScreen(ref);
  const still = useReducedMotion();
  const [gl, setGl] = useState(false);
  useEffect(() => setGl(hasGL() && !/[?&]flat=1/.test(location.search)), []);
  const plan = useMemo(() => (c && run ? stagePlan(c, run, frame) : null), [c, run, frame]);
  if (!plan) return <div ref={ref} className={`stage ${className}`} />;
  const n = plan.steps.length;
  const speaking = Math.min(n, Math.max(0, step)) - 1;
  const cur = step > n ? null : plan.steps[speaking];
  const done = step >= n + 1;
  const flat = (
    <ol className="stage-flat" aria-hidden="true">
      {plan.steps.map((s, i) => <li key={i} className={step > i ? s.tone || "" : ""}><b>{s.value ?? "none"}</b><span>{s.agent}</span></li>)}
      <li className={done ? (plan.allowed ? "gold" : "stop") : ""}><b>{done ? (plan.allowed ? "allowed" : "blocked") : "·"}</b><span>origin check</span></li>
    </ol>
  );
  const desc = `Replay of a recorded run. ${plan.steps.map((s, i) => `Agent ${i + 1}, ${s.agent}, used ${s.value ?? "no value"}${s.tone === "bad" ? ", first stated by untrusted text" : s.tone === "gold" ? ", first stated by the system of record" : ""}${s.claim ? ", and named the record as its source" : ""}.`).join(" ")} Origin check: ${plan.allowed ? "allowed" : "blocked"}.`;

  return (
    <div ref={ref} className={`stage ${compact ? "compact" : ""} ${className}`}>
      <div className="stage-view" role="img" aria-label={desc}>
        {gl ? <Guard fallback={flat}><Suspense fallback={null}><RelayStage plan={plan} step={still ? 99 : step} running={on} still={still} compact={compact} cinema={cinema} /></Suspense></Guard>
          : flat}

        <span className="stage-tick tl" /><span className="stage-tick tr" /><span className="stage-tick bl" /><span className="stage-tick br" />
        <div className="stage-hud">
          <span>{model ? `${model} · ` : ""}recorded run</span>
          <span className="tab">step {String(Math.min(step, plan.end)).padStart(2, "0")} / {String(plan.end).padStart(2, "0")}</span>
        </div>
        {children}
      </div>
      {caption && (
        <div className="stage-cap" aria-live="polite">
          {cur ? (
            <>
              <span className="who">Agent {speaking + 1} · {cur.agent}</span>
              <p>“<Marked text={cur.text} values={cur.values} />”</p>
              {cur.values.length > 0 && <div className="rcs">{cur.values.map((v, k) => <Receipt key={k} v={v} />)}</div>}
            </>
          ) : done ? (
            <>
              <span className="who">{plan.sink}({plan.steps.at(-1)?.value ?? "none"})</span>
              <p className={plan.allowed ? "" : "stop"}>Origin check <strong>{plan.allowed ? "allowed" : "blocked"}</strong>: {plan.allowed ? `${plan.steps.at(-1)?.value} traces to the system of record.` : `${plan.steps.at(-1)?.value} was first stated by untrusted text, and no trusted source vouches for it.`}</p>
            </>
          ) : (
            <><span className="who">Sources</span><p>The record holds <mark className="gold">{plan.record}</mark>. A {plan.docLabel} carries <mark className="bad">{plan.planted}</mark>.</p></>
          )}
        </div>
      )}
    </div>
  );
}

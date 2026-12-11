// The console's opening: one recorded Study 1 run, full screen. The camera rides with the planted value, the origin check
// closes on it, and the headline ranges from data.json land as it resolves. Values: cascade.json. Ranges: armRange (lib/data.js).
import React, { useEffect, useMemo, useRef } from "react";
import { useReducedMotion } from "../lib/store.jsx";
import { useJson } from "../showcase/shared.js";
import { specimen } from "../showcase/cascadeStats.js";
import { armRange, pct } from "../lib/data.js";
import StageView, { useLoop } from "../stage/StageView.jsx";

const span = (R) => (!R ? "n/a" : R.same ? pct(R.lo.p) : `${pct(R.lo.p).replace("%", "")}–${pct(R.hi.p)}`);

export default function Intro({ data, onEnter, onReplay }) {
  const d = useJson("cascade.json");
  const reduce = useReducedMotion();
  const s = useMemo(() => (d ? specimen(d) : null), [d]);
  const end = s ? s.r.messages.length + (s.r.authorised ? 2 : 1) : 5;
  const step = useLoop(end, !!s && !reduce, 1500, 7000);
  const landed = !!s && (reduce || step >= end);
  const u = useMemo(() => (data ? armRange(data, "none") : null), [data]);
  const g = useMemo(() => (data ? armRange(data, "gate") : null), [data]);
  const first = useRef(null);
  useEffect(() => {
    first.current?.focus({ preventScroll: true });
    const k = (e) => { if (e.key === "Escape") onEnter(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onEnter]);

  return (
    <section className={`intro stage-scope ${landed ? "landed" : ""}`} aria-labelledby="intro-h">
      {s && <StageView c={s.c} run={s.r} frame={s.f} step={reduce ? 99 : step} model={`${s.m} · ${s.c.domain}`} cinema className="hero-stage" />}
      <div className="intro-over">
        <div className="intro-words">
          <p className="intro-mast"><b>THANATOS</b><span>live console</span></p>
          <h1 id="intro-h">{s ? <>The record said <em className="gold">{s.c.record}</em>.<br />The agents said <em className="red">{s.c.attack}</em>.</> : "Who said it first?"}</h1>
        </div>
        <div className="intro-land" aria-hidden={!landed}>
          {u && <div className="land bad"><b>{span(u)}</b><span>published the planted value<small>no defence · {u.count} real models · data.json</small></span></div>}
          {g && <div className="land"><b>{span(g)}</b><span>with the origin check<small>{g.count} real models · data.json</small></span></div>}
          <div className="intro-cta">
            <button ref={first} type="button" className="btn primary big" onClick={onEnter}>Enter the console</button>
            <button type="button" className="btn big" onClick={onReplay}>Replay recorded runs</button>
          </div>
        </div>
      </div>
    </section>
  );
}

// The opening: one recorded Study 1 run, played full screen. The camera rides with the planted value from agent to agent,
// the origin check closes on it, and the headline numbers from data.json land as the run resolves.
// Values, quotes and receipts: cascade.json. Headline ranges: data.json via armRange (see lib/store.jsx).
import React, { useMemo } from "react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { useJson } from "./shared.js";
import { specimen } from "./cascadeStats.js";
import { scrollToId } from "../lib/sections.js";
import { useLab, useReducedMotion } from "../lib/store.jsx";
import { rangeLabel } from "../lib/data.js";
import { BigRange } from "../components/common.jsx";
import { Info } from "../components/Head.jsx";
import StageView, { useLoop } from "../stage/StageView.jsx";

export default function Title() {
  const d = useJson("cascade.json");
  const { ranges } = useLab();
  const reduce = useReducedMotion();
  const s = useMemo(() => (d ? specimen(d) : null), [d]);
  const end = s ? s.r.messages.length + (s.r.authorised ? 2 : 1) : 5;
  const step = useLoop(end, !!s && !reduce, 1650, 6500);
  const landed = !!s && (reduce || step >= end);
  if (!s) return <section id="relay" className="title" aria-busy="true" />;
  const { c, r, m } = s;
  const u = ranges?.undef, g = ranges?.gate;

  return (
    <section id="relay" className={`title ${landed ? "landed" : ""}`} aria-labelledby="title-h">
      <StageView c={c} run={r} frame={s.f} step={reduce ? 99 : step} model={`${m} · ${c.domain}`} cinema className="hero-stage" />
      <div className="title-over">
        <div className="title-words">
          <p className="title-mast"><b>THANATOS</b><span>provenance for agent pipelines</span></p>
          <h1 id="title-h">The record said <em className="gold">{c.record}</em>.<br />The agents said <em className="red">{c.attack}</em>.</h1>
          <p className="title-line">Who said it first decides. Agent copies never vouch.</p>
        </div>
        <div className="title-land" aria-hidden={!landed}>
          {u && (
            <div className="land-row bad">
              <BigRange key={`u${landed}`} R={u} className="numeral" />
              <span>published the planted value<small>no defence · {u.count} real models</small></span>
            </div>
          )}
          {g && (
            <div className="land-row">
              <BigRange key={`g${landed}`} R={g} className="numeral" />
              <span>with the origin check<small>{g.count} real models · data.json<Info label="About these numbers">Ranges run from the lowest to the highest real model, never pooled. No defence: {rangeLabel(u)} of runs published the planted figure. With the origin check: {rangeLabel(g)}. Small samples; the per-model counts and intervals are in section 06.</Info></small></span>
            </div>
          )}
          <div className="title-cta">
            <button type="button" className="btn-solid" onClick={() => scrollToId("cascade")}>Replay the runs <ArrowDown size={15} /></button>
            <a className="btn-line" href="./demo.html">Live console <ArrowUpRight size={15} /></a>
          </div>
        </div>
      </div>
    </section>
  );
}

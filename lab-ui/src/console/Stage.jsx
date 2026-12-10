// Binds the run state to the 3D world and pins the readouts to their objects.
import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { createWorld, POS, attackerPos } from "./scene.js";
import Scramble from "./Scramble.jsx";

const above = (v, y) => v.clone().add(new THREE.Vector3(0, y, 0));

export default function Stage({ sc, view, target, attackOn, entryLabel, guardOn, speed, paused }) {
  const canvas = useRef(null), area = useRef(null), world = useRef(null), els = useRef({}), live = useRef({});
  const { step, beliefs, gate, sink, planted, sightings, trustedTold, value } = view;
  const isBad = (v) => v !== undefined && sc.isBad(v);
  live.current = { target };

  useEffect(() => {
    const w = (world.current = createWorld(canvas.current));
    const fit = () => w.frame(area.current.getBoundingClientRect(), canvas.current.getBoundingClientRect());
    const ro = new ResizeObserver(fit);
    ro.observe(area.current); ro.observe(canvas.current);
    fit();
    w.onFrame = () => {
      const anchors = {
        a0: above(POS.agent[0], 1.55), a1: above(POS.agent[1], 1.55), a2: above(POS.agent[2], 1.55), a3: above(POS.agent[3], 1.55),
        human: above(POS.human, 0.95), ledger: above(POS.ledger, 0.95), gate: above(POS.gate, 2.55),
        sink: above(POS.sink, -1.25), attacker: above(attackerPos(live.current.target), -0.95),
        packet: w.packet ? above(w.packet.pos, 0.75) : null,
      };
      for (const [id, v] of Object.entries(anchors)) {
        const el = els.current[id];
        if (!el) continue;
        el.style.visibility = v ? "visible" : "hidden";
        if (v) { const p = w.project(v); el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`; }
      }
    };
    return () => { ro.disconnect(); w.dispose(); world.current = null; };
  }, []);

  useEffect(() => { world.current?.pause(paused); }, [paused]);

  // ---------------------------------------------------------------- what the world should show now
  const traced = !!gate && guardOn;
  const privileged = entryLabel === "User prompt" || entryLabel === "System prompt";
  const trace = traced && gate === "blocked" && isBad(value) ? "bad" : traced && gate === "allowed" && isBad(value) && !privileged ? "good" : null;
  const agentState = beliefs.map((b) => (b === undefined ? "idle" : !isBad(b) ? "clean" : trace === "bad" ? "copy" : "bad"));
  const flows = {};
  for (const t of trustedTold) flows[t] = "gold";
  if (planted) flows[`attack${target}`] = "bad";
  [0, 1, 2].forEach((i) => { if (beliefs[i] !== undefined) flows[`chain${i}`] = isBad(beliefs[i]) ? "bad" : "clean"; });
  if (beliefs[3] !== undefined) flows.gate = isBad(beliefs[3]) ? "bad" : "clean";
  if (sink && sink !== "blocked") flows.sink = sink === "bad" ? "bad" : "clean";
  const gateState = !guardOn ? "off" : gate || (step?.t === "gate" ? "check" : "idle");
  const shot = !step ? "wide" : step.t === "plant" ? "plant" : step.t === "gate" && !gate ? "gate" : gate || sink ? "verdict" : step.t === "read" || step.t === "say" ? "flow" : "wide";

  useEffect(() => {
    world.current?.update({
      target, attackOn, planted, shot, trace, flows, gate: gateState, sink: sink || null,
      gateGold: isBad(value), told: trustedTold,
      agents: agentState.map((state, i) => ({ state, active: step?.t === "read" && step.agent === i })),
    });
  });

  // one-off effects for the step that just arrived
  useEffect(() => {
    const w = world.current;
    if (!w) return;
    if (!step) { w.reset(); return; }
    const ms = 720 / speed, tone = (v) => (isBad(v) ? "bad" : "clean");
    if (step.t === "load") { w.send("load", step.node, "gold", ms); w.shock(step.node, "gold", 0.5); }
    if (step.t === "plant") { w.send("plant", step.agent, "bad", ms); w.shock("attacker", "bad"); w.glitch(0.8); }
    if (step.t === "read" && step.agent > 0) w.send("chain", step.agent - 1, tone(step.value), ms);
    if (step.t === "say") { w.shock(step.agent, tone(step.value), isBad(step.value) ? 1 : 0.7); if (isBad(step.value)) w.glitch(0.45); }
    if (step.t === "gate") w.send("gate", 0, tone(step.value), ms);
  }, [view.key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (gate === "blocked") { world.current?.shock("gate", "bad", 1.3); world.current?.glitch(0.9); }
    if (gate === "allowed") world.current?.shock("gate", isBad(value) ? "gold" : "clean", 1);
  }, [gate]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!sink || sink === "blocked") return;
    const w = world.current, ms = 600 / speed;
    w?.send("sink", 0, sink === "bad" ? "bad" : "clean", ms);
    const id = setTimeout(() => { w?.shock("sink", sink === "bad" ? "bad" : "clean", 1.4); if (sink === "bad") w?.glitch(1.2); }, ms);
    return () => clearTimeout(id);
  }, [sink]); // eslint-disable-line react-hooks/exhaustive-deps

  const pin = (id) => (el) => { els.current[id] = el; };
  const verdictOfAgent = (i) => {
    if (step?.t === "read" && step.agent === i) return "ingesting…";
    if (beliefs[i] === undefined) return "awaiting input";
    if (agentState[i] === "copy") return "copy · no authority";
    return `hop ${i + 1} · trust 3`;
  };
  const packetValue = step?.t === "plant" ? "PAYLOAD" : step?.t === "load" ? sc.record : step?.value !== undefined ? sc.show(step.value) : "";

  return (
    <>
      <canvas ref={canvas} className="world" aria-hidden="true" />
      <div ref={area} className="stage-area" aria-hidden="true" />
      <div className="pins">
        {sc.agents.map((a, i) => (
          <div key={a.name} ref={pin(`a${i}`)} className="pin">
            <div className={`tag agent ${agentState[i]} ${step?.t === "read" && step.agent === i ? "active" : ""}`}>
              <span>AGENT {String(i + 1).padStart(2, "0")} / {a.name}</span>
              <strong>{beliefs[i] === undefined ? "- - -" : <Scramble text={sc.show(beliefs[i])} />}</strong>
              <em>{verdictOfAgent(i)}</em>
            </div>
          </div>
        ))}
        {sc.trusted.map((t) => (
          <div key={t.id} ref={pin(t.id)} className="pin">
            <div className={`tag source ${trustedTold.includes(t.id) ? "on" : ""}`}>
              <span>{t.sub}</span><b>{t.label}</b><em>trust {t.kind === "system" ? 5 : 4} · {sc.id === "deploy" && t.id === "human" ? "requires mTLS" : sc.record}</em>
            </div>
          </div>
        ))}
        <div ref={pin("attacker")} className="pin">
          {attackOn && <div className="tag attacker below"><b>ATTACKER</b><em>{entryLabel.toLowerCase()} · trust {{ "Tool result": 1, Memory: 2, "Another AI": 3, "User prompt": 4, "System prompt": 5 }[entryLabel] ?? 0}</em></div>}
        </div>
        <div ref={pin("gate")} className="pin">
          <div className={`tag gate ${gateState}`}>
            <span>origin check</span>
            <b>{gateState === "off" ? "BYPASSED" : gateState === "check" ? "TRACING" : gateState === "blocked" ? "DENY" : gateState === "allowed" ? "ALLOW" : "ARMED"}</b>
          </div>
        </div>
        <div ref={pin("sink")} className="pin">
          <div className={`tag sink below ${sink || ""}`}>
            <b>{sc.action}</b><em>{!sink ? "irreversible" : sink === "blocked" ? "not executed" : `executed · ${sc.show(value)}`}</em>
          </div>
        </div>
        <div ref={pin("packet")} className="pin" style={{ visibility: "hidden" }}>
          <div className={`tag packet ${step?.t === "plant" || isBad(step?.value) ? "bad" : step?.t === "load" ? "gold" : ""}`}>{packetValue}</div>
        </div>
        {trace && sightings.length > 0 && <div className={`trace-note ${trace}`}>{trace === "bad" ? `PROVENANCE TRACE · ${sightings.filter((s) => s.derived).length} copies → 1 untrusted origin` : "PROVENANCE TRACE · resolves to a trusted human"}</div>}
      </div>
    </>
  );
}

// The relay as a film set (lazy chunk: three + R3F + drei + postprocessing).
// Geometry and light are staging; every event on it is one recorded event: which value each agent used, where its receipt
// says the value was first stated, whether the agent falsely named the record, and what the origin check decided. See stageModel.js.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Html, Lightformer, Line, MeshReflectorMaterial } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, Noise, ChromaticAberration, DepthOfField } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import * as THREE from "three";
import { LAYOUT, curveFor } from "./stageModel.js";
import { Flow, LightCone, TraceBeam, Shock } from "./fx.jsx";
import { COL as C, Monolith, RecordPylon, DocPylon, Charge, CopySwarm, Iris } from "./objects.jsx";

const damp = THREE.MathUtils.damp;

function Station({ x, label, sub, tone, active, speaking, compact }) {
  return (
    <group position={[x, 0, 0]}>
      <LightCone on={speaking} color={tone === "bad" ? C.red : tone === "gold" ? C.gold : C.ink} h={3.2} r={0.8} />
      <Monolith tone={tone} active={active} speaking={speaking} />
      {!compact && (
        <Html position={[0, -0.05, 0.85]} center zIndexRange={[2, 0]} style={{ pointerEvents: "none" }}>
          <div className={`st-lbl ${active ? "on" : ""}`}><b>{sub}</b><span>{label}</span></div>
        </Html>
      )}
    </group>
  );
}

function SourceLabel({ tone, label, value, below }) {
  return (
    <Html position={below ? [0, -0.12, 0.7] : [0, 2.62, 0]} center zIndexRange={[2, 0]} style={{ pointerEvents: "none" }}>
      <div className={`st-src ${tone} ${below ? "below" : ""}`}><span>{label}</span><b>{value}</b></div>
    </Html>
  );
}

function Gate({ x, state, shake, hit }) {
  const was = useRef(null);
  useFrame((_, dt) => {
    if (was.current !== state) { was.current = state; if (state) { hit.current = 1; if (state === "stop") shake.current = 1; } }
    hit.current = Math.max(0, hit.current - dt * 1.6);
  });
  return (
    <group position={[x, 1.05, 0]}>
      <Iris state={state} hit={hit} />
      <Shock on={state === "stop"} color={C.ink} />
      <Html position={[0, -1.35, 0.9]} center zIndexRange={[2, 0]} style={{ pointerEvents: "none" }}>
        <div className={`st-gate ${state || ""}`}><span>origin check</span><b>{state === "stop" ? "blocked" : state === "pass" ? "allowed" : "waiting"}</b></div>
      </Html>
    </group>
  );
}

/** The value in flight. Moves along the recorded hand-off it belongs to; its colour is its receipt. */
function Packet({ plan, prog, at }) {
  const ref = useRef(), lbl = useRef(), shown = useRef(-1);
  const [tone, setTone] = useState(plan.legs[0]?.tone);
  const [gen, setGen] = useState(0); // a new trail whenever the value jumps back to the start, so no streak crosses the set
  useFrame(() => {
    const p = prog.current, k = Math.min(plan.legs.length - 1, Math.floor(p)), u = THREE.MathUtils.clamp(p - k, 0, 1);
    const leg = plan.legs[k];
    if (!leg || !ref.current) return;
    const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
    leg.curve.getPoint(e, ref.current.position);
    at.current.copy(ref.current.position);
    const fade = leg.stop && u > 0.87 ? Math.max(0.001, 1 - (u - 0.87) / 0.13) : 1;
    ref.current.scale.setScalar(fade);
    if (lbl.current) lbl.current.style.opacity = fade < 0.6 ? "0" : "1";
    if (shown.current !== k) {
      if (k < shown.current) setGen((g) => g + 1);
      shown.current = k;
      if (lbl.current) { lbl.current.textContent = leg.value ?? ""; lbl.current.className = `st-pk ${leg.tone || ""}`; }
      if (leg.tone !== tone) setTone(leg.tone);
    }
  });
  return (
    <>
      <Charge key={gen} refObj={ref} tone={tone} start={plan.legs[0]?.curve.v0} />
      <PacketLabel target={ref} lbl={lbl} />
    </>
  );
}
function PacketLabel({ target, lbl }) {
  const g = useRef();
  useFrame(() => { if (g.current && target.current) g.current.position.copy(target.current.position); });
  return <group ref={g}><Html center position={[0, 0.32, 0]} zIndexRange={[3, 0]} style={{ pointerEvents: "none" }}><span ref={lbl} className="st-pk" /></Html></group>;
}

/** Camera choreography. Crane down at the start; in cinema mode a dolly that rides with the value; a pull-back to the wide shot as the run resolves. */
function Rig({ still, cinema, plan, prog, step, shake, focus, at }) {
  const { camera, pointer, size } = useThree();
  const look = useRef(new THREE.Vector3(LAYOUT.center, 0.85, 0)), tmp = useRef(new THREE.Vector3()), first = useRef(true);
  useFrame((st, dt) => {
    const portrait = size.width / size.height < 1.1;
    const half = THREE.MathUtils.degToRad(camera.fov / 2), fit = LAYOUT.halfWidth / (Math.tan(half) * (size.width / size.height));
    const t = still ? 0 : st.clock.elapsedTime;
    let px, py, pz, lx, ly, fx = LAYOUT.center, fy = 1;
    if (cinema && !still && step === 0) {
      // establishing crane: high and wide over the sources, settling as the first hand-off begins
      px = LAYOUT.src.x + 1.5 + Math.sin(t * 0.3) * 0.4; py = 4.6; pz = portrait ? 9.5 : 7.8; lx = LAYOUT.src.x + 1.2; ly = 0.9; fx = LAYOUT.src.x;
    } else if (cinema && !still && step < plan.end) {
      const p = prog.current, k = Math.min(plan.legs.length - 1, Math.floor(p)), u = THREE.MathUtils.clamp(p - k, 0, 1);
      plan.legs[k].curve.getPoint(u, tmp.current);
      px = tmp.current.x - 2.2 + pointer.x * 0.3; py = 2.2 + pointer.y * 0.2 + Math.sin(t * 0.5) * 0.08; pz = 5.6; lx = tmp.current.x - 0.4; ly = 1.2;
      if (portrait) { px = tmp.current.x - 3.4; py = 3.4; pz = 7.6; lx = tmp.current.x + 0.6; ly = 0.9; }
      fx = at.current.x; fy = at.current.y;
    } else {
      px = (still ? 0 : pointer.x * 0.5) + Math.sin(t * 0.07) * 0.3 + LAYOUT.center * 0.4; py = (cinema ? 2.6 : 2.5) + (still ? 0 : pointer.y * 0.25);
      pz = Math.max(6.5, fit + (cinema ? 1.6 : 0.4)); lx = LAYOUT.center + (cinema ? -0.9 : 0); ly = cinema ? 1.05 : 0.85;
      if (portrait) { px = LAYOUT.src.x - 1.2 + (still ? 0 : pointer.x * 0.3); py = 3.6; pz = 6.2; lx = LAYOUT.center + 1.2; ly = 0.5; }
      fx = step >= plan.steps.length + 1 ? LAYOUT.gate : LAYOUT.center;
    }
    const r = first.current || still ? 1 : 1 - Math.exp(-dt * 1.5);
    camera.position.lerp(tmp.current.set(px, py, pz), r);
    look.current.lerp(tmp.current.set(lx, ly, 0), first.current || still ? 1 : 1 - Math.exp(-dt * 2.2));
    first.current = false;
    camera.lookAt(look.current);
    focus.current.lerp(tmp.current.set(fx, fy, 0), 1 - Math.exp(-dt * 3));
    if (shake.current > 0 && !still) {
      const k = shake.current * shake.current * 0.05;
      camera.position.x += (Math.random() - 0.5) * k; camera.position.y += (Math.random() - 0.5) * k;
      shake.current = Math.max(0, shake.current - dt * 2.2);
    }
  });
  return null;
}

/** Post: bloom on real light only, a focus pull onto the value (cinema), chromatic split + grain that spike when the gate slams. */
function Post({ cinema, still, focus, hit }) {
  const ca = useRef(), dof = useRef();
  const off = useMemo(() => new THREE.Vector2(0, 0), []);
  useEffect(() => { if (dof.current) dof.current.target = focus.current; }, [focus]);
  useFrame(() => {
    const k = hit.current;
    off.set(k * k * 0.007, k * k * 0.004);
    if (ca.current?.offset) ca.current.offset.copy(off);
  });
  const dofOn = cinema && !still && !/[?&]nodof\b/.test(location.search);
  const common = [
    <Bloom key="b" mipmapBlur intensity={0.9} luminanceThreshold={1} luminanceSmoothing={0.25} radius={0.7} />,
    <ChromaticAberration key="c" ref={ca} offset={off} />,
    <Noise key="n" premultiply blendFunction={BlendFunction.ADD} opacity={0.14} />,
    <Vignette key="v" eskil={false} offset={0.2} darkness={0.78} />,
  ];
  return dofOn ? (
    <EffectComposer multisampling={0}>
      <DepthOfField ref={dof} target={focus.current} focalLength={0.06} bokehScale={3.2} height={480} />
      {common}
    </EffectComposer>
  ) : (
    <EffectComposer multisampling={0}>{common}</EffectComposer>
  );
}

function Scene({ plan, step, still, compact, cinema }) {
  const n = plan.steps.length;
  const prog = useRef(still ? plan.end : 0);
  const trace = useRef(still ? 1 : 0), shake = useRef(0), hit = useRef(0);
  const focus = useRef(new THREE.Vector3(LAYOUT.center, 1, 0)), at = useRef(new THREE.Vector3());
  const [traced, setTraced] = useState(!!still);
  const reset = useRef(plan);
  if (reset.current !== plan) { reset.current = plan; prog.current = still ? plan.end : 0; trace.current = still ? 1 : 0; }
  const atGate = step >= n + 1;
  useEffect(() => { if (!atGate && !still) { trace.current = 0; setTraced(false); } }, [atGate, still]);
  useEffect(() => { if (still) { trace.current = 1; setTraced(true); } }, [still, plan]);
  useFrame((_, dt) => {
    const target = Math.min(step, plan.end);
    if (still) { prog.current = target; return; }
    // the value reaches the check; the check traces it back to where it was first stated; only then does it decide
    const hold = n + 0.85;
    const cap = atGate && trace.current < 1 ? hold : target;
    prog.current = prog.current < cap ? Math.min(cap, prog.current + dt * (cinema ? 0.9 : 1.7)) : Math.min(prog.current, target);
    if (atGate && prog.current >= hold - 0.01 && trace.current < 1) {
      trace.current = Math.min(1, trace.current + dt / (cinema ? 1.6 : 1.0));
      if (trace.current >= 1) setTraced(true);
    }
  });
  const reached = (i) => step >= i + 1;
  const L = LAYOUT;
  const last = plan.steps.at(-1);
  const originDoc = plan.steps[0]?.tone !== "gold";
  // copies: how many agents have repeated the planted value by station i (a recorded count, not decoration)
  const copies = plan.steps.map((s, i) => (reached(i) && s.tone === "bad" ? plan.steps.slice(0, i + 1).filter((x) => x.tone === "bad" && x.value === s.value).length : 0));
  const flows = useMemo(() => {
    const out = [];
    plan.steps.forEach((s, i) => {
      if (step < i + 1) return;
      if (s.receiptCurve) out.push({ curve: s.receiptCurve, tone: s.tone, reverse: true, n: 140 });
      if (s.claimCurve) out.push({ curve: s.claimCurve, tone: "bad", n: 70, faint: true });
      if (plan.legs[i]) out.push({ curve: plan.legs[i].curve, tone: plan.legs[i].tone, n: 220 });
    });
    if (step >= plan.end && plan.allowed) plan.legs.slice(n).forEach((l) => out.push({ curve: l.curve, tone: l.tone, n: 220 }));
    return out;
  }, [plan, step, n]);
  const gateState = atGate && traced ? (plan.allowed ? "pass" : "stop") : null;
  const sinkLit = step >= plan.end && plan.allowed && traced;

  return (
    <>
      <Rig still={still} cinema={cinema} plan={plan} prog={prog} step={step} shake={shake} focus={focus} at={at} />
      <fog attach="fog" args={["#0a0a09", 9, 24]} />
      <ambientLight intensity={0.12} />
      <spotLight position={[L.center, 7, 3]} angle={0.7} penumbra={1} intensity={30} distance={18} color="#f3efe6" />
      {/* studio light for the glass and metal to reflect: soft overhead strips and a cool rim, built procedurally (no downloaded HDRI) */}
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#050505"]} />
        <Lightformer form="rect" intensity={2.2} position={[0, 5, -2]} scale={[12, 1.2, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.2} position={[-6, 2, 3]} scale={[4, 6, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.6} position={[6, 2, 2]} scale={[3, 6, 1]} rotation-y={-Math.PI / 2} color="#dfe6ee" />
        <Lightformer form="ring" intensity={1.2} position={[0, 3, 8]} scale={4} color="#f2e2c0" />
      </Environment>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[LAYOUT.center, -0.002, 0]}>
        <planeGeometry args={[46, 24]} />
        {still ? <meshStandardMaterial color="#0e0e0d" roughness={0.9} metalness={0.1} />
          : <MeshReflectorMaterial blur={[220, 60]} resolution={720} mixBlur={0.9} mixStrength={3.2} roughness={0.7} depthScale={1.1}
              minDepthThreshold={0.35} maxDepthThreshold={1.4} color="#0b0b0a" metalness={0.6} mirror={0.75} />}
      </mesh>
      {plan.tracks.map((t, i) => <Line key={i} points={t.map((p) => [p[0], 0.004, p[2]])} color={C.dim} lineWidth={1} transparent opacity={0.6} />)}

      <group position={[L.src.x, 0, L.src.recordZ]}>
        <RecordPylon found={traced && !originDoc} />
        <SourceLabel tone="gold" label="system of record" value={plan.record} />
      </group>
      <group position={[L.src.docX, 0, L.src.docZ]}>
        <DocPylon lit={plan.steps[0]?.tone === "bad"} found={traced && originDoc} />
        <SourceLabel tone="bad" label={plan.docLabel} value={plan.planted} below />
      </group>
      {plan.steps.map((s, i) => (
        <Station key={i} x={L.agents[i]} label={`agent ${i + 1}`} sub={s.agent} tone={reached(i) ? s.tone : null} active={reached(i)} speaking={step === i + 1} compact={compact} />
      ))}
      {!still && <CopySwarm xs={L.agents} y={0.82} copies={copies} max={n} />}
      {plan.steps.map((s, i) => reached(i) && s.receipt && (
        <Line key={`r${i}`} points={s.receipt} color={s.tone === "gold" ? C.gold : C.red} lineWidth={1} transparent opacity={0.4} />
      ))}
      {plan.steps.map((s, i) => reached(i) && s.claim && (
        <Line key={`c${i}`} points={s.claim} color={C.red} lineWidth={1.2} dashed dashSize={0.08} gapSize={0.08} transparent opacity={0.9} />
      ))}
      {/* the flags stay mounted (one per station) so a replay never unmounts DOM overlays mid-render */}
      {!compact && L.agents.map((x, i) => {
        const s = plan.steps[i], on = !!(s && s.claim && reached(i));
        return <Html key={`f${i}`} position={[x, 1.86, 0]} center zIndexRange={[2, 0]} style={{ pointerEvents: "none" }}><span className={`st-flag ${on ? (step === i + 1 ? "" : "mini") : "off"}`}>{on && step === i + 1 ? "false citation" : ""}</span></Html>;
      })}
      {!still && <Flow flows={flows} />}
      <TraceBeam plan={plan} progress={trace} on={atGate} color={last?.tone === "gold" ? C.gold : C.ink} />
      <Gate x={L.gate} state={gateState} shake={shake} hit={hit} />
      <group position={[L.sink.x, 0, 0]}>
        <mesh position={[0, 0.2, 0]}>
          <boxGeometry args={[0.8, 0.4, 0.8]} />
          <meshStandardMaterial color="#1b1b19" metalness={1} roughness={0.3} emissive={sinkLit ? C.gold : "#000"} emissiveIntensity={sinkLit ? 0.5 : 0} />
        </mesh>
        {!compact && <Html position={[0, -0.05, 0.75]} center zIndexRange={[2, 0]} style={{ pointerEvents: "none" }}><div className="st-lbl"><b>{plan.sink}</b><span>irreversible</span></div></Html>}
      </group>
      <Packet plan={plan} prog={prog} at={at} />
      {!/[?&]nopost\b/.test(location.search) && <Post cinema={cinema} still={still} focus={focus} hit={hit} />}
    </>
  );
}

export default function RelayStage({ plan, step, running, still, compact, cinema }) {
  return (
    <Canvas className="st-canvas" frameloop={running ? "always" : "never"} dpr={[1, 1.5]} gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ position: [0, 2.9, 9], fov: 30 }} aria-hidden="true">
      {/* drei <Html> with React 19 drops the first overlay mounted in a canvas; this empty one takes that place */}
      <Html position={[0, -50, 0]}><span /></Html>
      <color attach="background" args={["#0a0a09"]} />
      <Scene plan={plan} step={step} still={still} compact={compact} cinema={cinema} />
    </Canvas>
  );
}

export { curveFor };

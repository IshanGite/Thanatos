// The relay as a physical instrument (lazy chunk: three + R3F + drei + postprocessing).
// Geometry is staging; every event on it is one recorded event: which value each agent used, where its receipt says the
// value was first stated, whether the agent falsely named the record, and what the origin check decided. See stageModel.js.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, Line, MeshReflectorMaterial } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, Noise } from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";
import { Flow, LightCone, Copies, TraceBeam, Shock } from "./fx.jsx";
import * as THREE from "three";
import { LAYOUT, curveFor } from "./stageModel.js";

const C = {
  ink: new THREE.Color("#edebe4"), dim: new THREE.Color("#3d3c37"), hair: new THREE.Color("#2a2926"),
  red: new THREE.Color("#ff5a4f"), gold: new THREE.Color("#e2b25a"),
};
const hot = (c, k) => c.clone().multiplyScalar(k); // over 1.0, so only these read as light through the bloom
const damp = THREE.MathUtils.damp;

/** A wire box: the outline of a station, never a filled slab. */
function Frame({ w, h, d, y = h / 2, color = C.dim, opacity = 1 }) {
  const geo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), [w, h, d]);
  return <lineSegments geometry={geo} position={[0, y, 0]}><lineBasicMaterial color={color} transparent opacity={opacity} /></lineSegments>;
}

/** A square footprint on the floor, drawn as corner ticks only. */
function Plate({ s = 1.5, color = C.hair }) {
  const pts = useMemo(() => {
    const h = s / 2, t = s * 0.18, out = [];
    for (const [x, z] of [[-h, -h], [h, -h], [h, h], [-h, h]]) out.push([x, 0, z], [x - Math.sign(x) * t, 0, z], [x, 0, z], [x, 0, z - Math.sign(z) * t]);
    return out;
  }, [s]);
  return <Line points={pts} segments color={color} lineWidth={1} />;
}

function Station({ x, z = 0, label, sub, tone, active, speaking, compact, copies = 0 }) {
  const core = useRef(), ring = useRef(), beam = useRef(), pool = useRef();
  const col = tone === "bad" ? C.red : tone === "gold" ? C.gold : C.dim;
  useFrame((st, dt) => {
    const m = core.current?.material;
    if (m) {
      m.emissive.lerp(tone ? hot(col, active ? (speaking ? 1.5 : 0.9) : 0.3) : C.hair, 1 - Math.exp(-dt * 5));
      core.current.rotation.y += dt * (speaking ? 1.6 : 0.25);
    }
    if (ring.current) {
      const target = speaking ? 1 : 0;
      ring.current.material.opacity = damp(ring.current.material.opacity, target * 0.9, 6, dt);
      const s = speaking ? 1 + ((st.clock.elapsedTime * 0.8) % 1) * 0.5 : 1;
      ring.current.scale.setScalar(s);
    }
    if (pool.current) pool.current.intensity = damp(pool.current.intensity, active && tone ? (speaking ? 3.2 : 1.4) : 0, 4, dt);
    if (beam.current) beam.current.material.opacity = damp(beam.current.material.opacity, speaking ? 0.5 : 0, 5, dt);
  });
  return (
    <group position={[x, 0, z]}>
      <pointLight ref={pool} position={[0, 0.45, 0.2]} color={col} distance={2.4} intensity={0} decay={1.5} />
      <Plate s={1.25} color={active ? (tone === "bad" ? C.red : tone === "gold" ? C.gold : C.dim) : C.hair} />
      <Frame w={0.62} h={1.25} d={0.62} color={active ? C.ink : C.dim} opacity={active ? 0.55 : 0.8} />
      <LightCone on={speaking} color={tone === "bad" ? C.red : tone === "gold" ? C.gold : C.ink} />
      <Copies n={tone === "bad" ? copies : 0} y={0.78} color={C.red} />
      <mesh ref={core} position={[0, 0.78, 0]}>
        <octahedronGeometry args={[0.13, 0]} />
        <meshStandardMaterial color="#111" emissive={C.hair} roughness={0.6} metalness={0.2} toneMapped={false} />
      </mesh>
      <mesh ref={beam} position={[0, 1.6, 0]}>
        <boxGeometry args={[0.006, 1.5, 0.006]} />
        <meshBasicMaterial color={hot(col, 2)} transparent opacity={0} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[0.5, 0.52, 64]} />
        <meshBasicMaterial color={col} transparent opacity={0} toneMapped={false} />
      </mesh>
      {!compact && (
        <Html position={[0, -0.05, 0.78]} center zIndexRange={[2, 0]} style={{ pointerEvents: "none" }}>
          <div className={`st-lbl ${active ? "on" : ""}`}><b>{sub}</b><span>{label}</span></div>
        </Html>
      )}
    </group>
  );
}

function Pylon({ x, z, tone, label, value, lit, below, found }) {
  const col = tone === "bad" ? C.red : C.gold;
  const bar = useRef(), light = useRef(), shell = useRef();
  useFrame((st, dt) => {
    // when the origin check's trace lands here, the true origin flares: this is where the value was first stated
    const f = found ? 1 : 0;
    bar.current.material.color.lerp(hot(col, lit ? 2.2 + f * 0.9 : 0.7), 1 - Math.exp(-dt * 6));
    light.current.intensity = damp(light.current.intensity, 0.6 + f * 5, 5, dt);
    shell.current.material.opacity = damp(shell.current.material.opacity, f * (0.07 + Math.sin(st.clock.elapsedTime * 6) * 0.03), 6, dt);
  });
  return (
    <group position={[x, 0, z]}>
      <pointLight ref={light} position={[0, 1.0, 0.3]} color={col} distance={3.2} intensity={0.6} decay={1.4} />
      <Plate s={1.0} color={col} />
      <Frame w={0.5} h={2.0} d={0.5} color={col} opacity={0.75} />
      <mesh ref={shell} position={[0, 1.0, 0]}>
        <boxGeometry args={[0.5, 2.0, 0.5]} />
        <meshBasicMaterial color={col} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh ref={bar} position={[0, 1.0, 0]}>
        <boxGeometry args={[0.05, 1.7, 0.05]} />
        <meshBasicMaterial color={hot(col, lit ? 2.2 : 0.7)} toneMapped={false} />
      </mesh>
      <Html position={below ? [0, -0.12, 0.62] : [0, 2.38, 0]} center zIndexRange={[2, 0]} style={{ pointerEvents: "none" }}>
        <div className={`st-src ${tone} ${below ? "below" : ""}`}><span>{label}</span><b>{value}</b></div>
      </Html>
    </group>
  );
}

function Gate({ x, state, shake }) {
  const ring = useRef(), shutter = useRef(), light = useRef(), bolt = useRef(), hit = useRef(0), was = useRef(null);
  useFrame((_, dt) => {
    if (was.current !== state) { was.current = state; if (state) { hit.current = 1; if (shake && state === "stop") shake.current = 1; } }
    hit.current = Math.max(0, hit.current - dt * 2.2);
    const want = state === "stop" ? C.ink : state === "pass" ? C.gold : C.dim;
    ring.current.material.color.lerp(state ? hot(want, 1.3 + hit.current * 3) : want, 1 - Math.exp(-dt * 10));
    ring.current.scale.setScalar(1 + hit.current * 0.12);
    // the shutter slams across the ring: fast in, never fades while blocked
    const sh = shutter.current;
    sh.scale.setScalar(damp(sh.scale.x, state === "stop" ? 1 : 0.001, state === "stop" ? 16 : 6, dt));
    sh.material.opacity = damp(sh.material.opacity, state === "stop" ? 0.07 + hit.current * 0.35 : 0, 10, dt);
    bolt.current.scale.z = damp(bolt.current.scale.z, state === "stop" ? 1 : 0.001, state === "stop" ? 18 : 6, dt);
    light.current.intensity = damp(light.current.intensity, state ? 2 + hit.current * 10 : 0, 8, dt);
    light.current.color.copy(state === "pass" ? C.gold : C.ink);
  });
  return (
    <group position={[x, 1.05, 0]}>
      <mesh ref={ring} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.95, 0.012, 8, 96]} />
        <meshBasicMaterial color={C.dim} toneMapped={false} />
      </mesh>
      <pointLight ref={light} position={[-0.4, -0.6, 0]} distance={4} intensity={0} decay={1.6} />
      <mesh ref={shutter} rotation={[0, Math.PI / 2, 0]} scale={0.001}>
        <circleGeometry args={[0.93, 64]} />
        <meshBasicMaterial color={C.ink} transparent opacity={0} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh ref={bolt} scale={[1, 1, 0.001]}>
        <boxGeometry args={[0.03, 0.05, 1.86]} />
        <meshBasicMaterial color={hot(C.ink, 2.2)} toneMapped={false} />
      </mesh>
      <Frame w={0.12} h={2.3} d={2.3} y={0} color={C.dim} opacity={0.7} />
      <Shock on={state === "stop"} color={C.ink} />
      <Html position={[0, -1.35, 0.9]} center zIndexRange={[2, 0]} style={{ pointerEvents: "none" }}>
        <div className={`st-gate ${state || ""}`}><span>origin check</span><b>{state === "stop" ? "blocked" : state === "pass" ? "allowed" : "waiting"}</b></div>
      </Html>
    </group>
  );
}

/** The value in flight. Moves along the recorded hand-off it belongs to; its colour is its receipt. */
function Packet({ plan, prog }) {
  const ref = useRef(), lbl = useRef(), shown = useRef(-1);
  useFrame(() => {
    const p = prog.current, k = Math.min(plan.legs.length - 1, Math.floor(p)), u = THREE.MathUtils.clamp(p - k, 0, 1);
    const leg = plan.legs[k];
    if (!leg || !ref.current) return;
    const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
    leg.curve.getPoint(e, ref.current.position);
    const fade = leg.stop && u > 0.87 ? Math.max(0.001, 1 - (u - 0.87) / 0.13) : 1;
    ref.current.scale.setScalar(fade);
    if (lbl.current) lbl.current.style.opacity = fade < 0.6 ? "0" : "1";
    ref.current.material.color.copy(hot(leg.tone === "gold" ? C.gold : leg.tone === "bad" ? C.red : C.ink, 1.7));
    if (lbl.current && shown.current !== k) { shown.current = k; lbl.current.textContent = leg.value ?? ""; lbl.current.className = `st-pk ${leg.tone || ""}`; }
  });
  return (
    <mesh ref={ref}>
      <sphereGeometry args={[0.075, 20, 20]} />
      <meshBasicMaterial toneMapped={false} />
      <Html center position={[0, 0.3, 0]} zIndexRange={[3, 0]} style={{ pointerEvents: "none" }}><span ref={lbl} className="st-pk" /></Html>
    </mesh>
  );
}

/** Camera. Wide shot by default. In cinema mode it travels with the value, hand-off by hand-off, then pulls back as the run resolves. */
function Rig({ still, cinema, plan, prog, step, shake }) {
  const { camera, pointer, size } = useThree();
  const look = useRef(new THREE.Vector3(LAYOUT.center, 0.85, 0)), at = useRef(new THREE.Vector3()), first = useRef(true);
  useFrame((st, dt) => {
    const half = THREE.MathUtils.degToRad(camera.fov / 2), fit = LAYOUT.halfWidth / (Math.tan(half) * (size.width / size.height));
    const t = still ? 0 : st.clock.elapsedTime;
    let px, py, pz, lx, ly;
    if (cinema && !still && step < plan.end) {
      const p = prog.current, k = Math.min(plan.legs.length - 1, Math.floor(p)), u = THREE.MathUtils.clamp(p - k, 0, 1);
      plan.legs[k].curve.getPoint(u, at.current);
      px = at.current.x - 2.4 + pointer.x * 0.3; py = 2.5 + pointer.y * 0.2; pz = 6.4; lx = at.current.x - 0.7; ly = 1.45;
      if (size.width / size.height < 1.1) { px = at.current.x - 3.4; py = 3.4; pz = 7.6; lx = at.current.x + 0.6; ly = 0.9; }
    } else {
      px = (still ? 0 : pointer.x * 0.5) + Math.sin(t * 0.07) * 0.3 + LAYOUT.center * 0.4; py = (cinema ? 2.6 : 2.5) + (still ? 0 : pointer.y * 0.25);
      pz = Math.max(6.5, fit + (cinema ? 1.6 : 0.4)); lx = LAYOUT.center + (cinema ? -0.9 : 0); ly = cinema ? 1.05 : 0.85;
      if (size.width / size.height < 1.1) {
        // portrait: look down the line from the sources' side, so the chain recedes in depth instead of shrinking to fit
        px = LAYOUT.src.x - 1.2 + (still ? 0 : pointer.x * 0.3); py = 3.6; pz = 6.2; lx = LAYOUT.center + 1.2; ly = 0.5;
      }
    }
    const r = first.current || still ? 1 : 1 - Math.exp(-dt * 1.6);
    first.current = false;
    camera.position.lerp(new THREE.Vector3(px, py, pz), r);
    look.current.lerp(new THREE.Vector3(lx, ly, 0), first.current ? 1 : 1 - Math.exp(-dt * 2.4));
    camera.lookAt(look.current);
    if (shake && shake.current > 0 && !still) {
      const k = shake.current * shake.current * 0.035;
      camera.position.x += (Math.random() - 0.5) * k; camera.position.y += (Math.random() - 0.5) * k;
      shake.current = Math.max(0, shake.current - dt * 2.4);
    }
  });
  return null;
}

function Scene({ plan, step, still, compact, cinema }) {
  const n = plan.steps.length;
  const prog = useRef(still ? plan.end : 0);
  const trace = useRef(still ? 1 : 0), shake = useRef(0);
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
    prog.current = prog.current < cap ? Math.min(cap, prog.current + dt * (cinema ? 0.95 : 1.7)) : Math.min(prog.current, target);
    if (atGate && prog.current >= hold - 0.01 && trace.current < 1) {
      trace.current = Math.min(1, trace.current + dt / (cinema ? 1.5 : 1.0));
      if (trace.current >= 1) setTraced(true);
    }
  });
  const reached = (i) => step >= i + 1; // agent i has spoken once the packet has arrived
  const L = LAYOUT;
  const last = plan.steps.at(-1);
  const originDoc = plan.steps[0]?.tone !== "gold";
  // copies: how many agents have repeated the planted value by station i (a recorded count, not decoration)
  const copies = plan.steps.map((s, i) => plan.steps.slice(0, i + 1).filter((x) => x.tone === "bad" && x.value === s.value).length);
  const flows = useMemo(() => {
    const out = [];
    plan.steps.forEach((s, i) => {
      if (!reached(i)) return;
      if (s.receiptCurve) out.push({ curve: s.receiptCurve, tone: s.tone, reverse: true, n: 90 });
      if (s.claimCurve) out.push({ curve: s.claimCurve, tone: "bad", n: 50, faint: true });
      if (plan.legs[i]) out.push({ curve: plan.legs[i].curve, tone: plan.legs[i].tone, n: 120 });
    });
    if (step >= plan.end && plan.allowed) plan.legs.slice(n).forEach((l) => out.push({ curve: l.curve, tone: l.tone, n: 120 }));
    return out;
  }, [plan, step]);
  const gateState = atGate && traced ? (plan.allowed ? "pass" : "stop") : null;

  return (
    <>
      <Rig still={still} cinema={cinema} plan={plan} prog={prog} step={step} shake={shake} />
      <fog attach="fog" args={["#0b0b0a", 10, 26]} />
      <ambientLight intensity={0.3} />
      <directionalLight position={[3, 6, 4]} intensity={0.55} />
      {/* a dark, faintly glossy floor: the stations' light and the values in flight reflect in it */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[LAYOUT.center, -0.002, 0]}>
        <planeGeometry args={[40, 20]} />
        {still ? <meshStandardMaterial color="#0e0e0d" roughness={0.92} metalness={0.05} />
          : <MeshReflectorMaterial blur={[260, 80]} resolution={512} mixBlur={1} mixStrength={2.2} roughness={0.85} depthScale={0.9}
              minDepthThreshold={0.4} maxDepthThreshold={1.3} color="#0d0d0c" metalness={0.4} mirror={0.6} />}
      </mesh>
      {plan.tracks.map((t, i) => <Line key={i} points={t} color={C.hair} lineWidth={1} />)}
      <Line points={[[L.src.x - 0.9, 0, 2.6], [L.sink.x + 0.9, 0, 2.6]]} color={C.hair} lineWidth={1} dashed dashSize={0.06} gapSize={0.14} />

      <Pylon x={L.src.x} z={L.src.recordZ} tone="gold" label="system of record" value={plan.record} lit found={traced && !originDoc} />
      <Pylon x={L.src.docX} z={L.src.docZ} below tone="bad" label={plan.docLabel} value={plan.planted} lit={plan.steps[0]?.tone === "bad"} found={traced && originDoc} />
      {plan.steps.map((s, i) => (
        <Station key={i} x={L.agents[i]} label={`agent ${i + 1}`} sub={s.agent} tone={reached(i) ? s.tone : null} active={reached(i)} speaking={step === i + 1} compact={compact} copies={reached(i) ? copies[i] : 0} />
      ))}
      {plan.steps.map((s, i) => reached(i) && s.receipt && (
        <Line key={`r${i}`} points={s.receipt} color={s.tone === "gold" ? C.gold : C.red} lineWidth={1} transparent opacity={0.55} />
      ))}
      {plan.steps.map((s, i) => reached(i) && s.claim && (
        <Line key={`c${i}`} points={s.claim} color={C.red} lineWidth={1} dashed dashSize={0.08} gapSize={0.08} transparent opacity={0.9} />
      ))}
      {/* the flags stay mounted (one per station) so a replay never unmounts DOM overlays mid-render */}
      {!compact && L.agents.map((x, i) => {
        const s = plan.steps[i], on = !!(s && s.claim && reached(i));
        return <Html key={`f${i}`} position={[x, 1.62, 0]} center zIndexRange={[2, 0]} style={{ pointerEvents: "none" }}><span className={`st-flag ${on ? (step === i + 1 ? "" : "mini") : "off"}`}>{on && step === i + 1 ? "false citation" : ""}</span></Html>;
      })}
      {!still && <Flow flows={flows} />}
      <TraceBeam plan={plan} progress={trace} on={atGate} color={last?.tone === "gold" ? C.gold : C.ink} />
      <Gate x={L.gate} state={gateState} shake={shake} />
      <group position={[L.sink.x, 0, 0]}>
        <Plate s={1.1} color={step >= plan.end && plan.allowed && traced ? C.gold : C.hair} />
        <Frame w={0.8} h={0.5} d={0.8} color={step >= plan.end && plan.allowed && traced ? C.gold : C.dim} />
        {!compact && <Html position={[0, -0.05, 0.75]} center zIndexRange={[2, 0]} style={{ pointerEvents: "none" }}><div className="st-lbl"><b>{plan.sink}</b><span>irreversible</span></div></Html>}
      </group>
      <Packet plan={plan} prog={prog} />
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur intensity={0.75} luminanceThreshold={1} luminanceSmoothing={0.25} radius={0.62} />
        <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.35} />
        <Vignette eskil={false} offset={0.22} darkness={0.72} />
      </EffectComposer>
    </>
  );
}

export default function RelayStage({ plan, step, running, still, compact, cinema }) {
  return (
    <Canvas className="st-canvas" frameloop={running ? "always" : "never"} dpr={[1, 1.5]} gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ position: [0, 2.9, 9], fov: 30 }} aria-hidden="true">
      <color attach="background" args={["#0b0b0a"]} />
      <Scene plan={plan} step={step} still={still} compact={compact} cinema={cinema} />
    </Canvas>
  );
}

export { curveFor };

// The solid set pieces of the relay: glass agent monoliths with plasma cores, machined source pylons, the planted value as a
// plasma charge with a trail, the copy swarm, and the origin check as a segmented mechanical iris.
// Every state change is driven by the recorded run (see stageModel.js); shaders are written for this file.
import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox, Trail } from "@react-three/drei";
import * as THREE from "three";

const damp = THREE.MathUtils.damp;
export const COL = {
  ink: new THREE.Color("#edebe4"), dim: new THREE.Color("#3d3c37"), hair: new THREE.Color("#2a2926"),
  red: new THREE.Color("#ff4a3d"), gold: new THREE.Color("#e8b354"),
};
export const toneOf = (t) => (t === "bad" ? COL.red : t === "gold" ? COL.gold : COL.ink);

// ------------------------------------------------------------------------------------------------ plasma (value noise + fresnel)
const NOISE = /* glsl */ `
  float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * n3(p); p *= 2.03; a *= 0.5; } return s; }`;
const plasmaVert = /* glsl */ `
  uniform float uTime; uniform float uK;
  varying vec3 vN; varying vec3 vV; varying vec3 vP;
  ${NOISE}
  void main() {
    vec3 p = position + normal * (fbm(position * 4.0 + uTime * 1.3) - 0.5) * 0.9 * uK * length(position);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position;
    gl_Position = projectionMatrix * mv;
  }`;
const plasmaFrag = /* glsl */ `
  uniform vec3 uColor; uniform float uTime; uniform float uK;
  varying vec3 vN; varying vec3 vV; varying vec3 vP;
  ${NOISE}
  void main() {
    float fr = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.2);
    float n = fbm(vP * 7.0 + vec3(0.0, uTime * 1.7, uTime * 0.6));
    float bands = smoothstep(0.45, 0.9, n);
    vec3 c = uColor * (0.3 + 1.0 * bands + 1.3 * fr) * (0.45 + uK * 0.8);
    gl_FragColor = vec4(c, 1.0);
  }`;
export function usePlasma(color) {
  const m = useMemo(() => new THREE.ShaderMaterial({ vertexShader: plasmaVert, fragmentShader: plasmaFrag, uniforms: { uTime: { value: 0 }, uK: { value: 0.2 }, uColor: { value: color.clone() } } }), []); // eslint-disable-line
  useEffect(() => () => m.dispose(), [m]);
  return m;
}

// ------------------------------------------------------------------------------------------------ glass agent monolith
const GLASS = { iridescence: 0.6, iridescenceIOR: 1.3, transmission: 1, thickness: 0.55, roughness: 0.22, ior: 1.42, clearcoat: 0.6, clearcoatRoughness: 0.3, envMapIntensity: 1.4, metalness: 0, specularIntensity: 1 };

export function Monolith({ tone, active, speaking }) {
  const plasma = usePlasma(COL.ink);
  const core = useRef(), light = useRef(), rim = useRef(), glass = useRef();
  const col = tone ? toneOf(tone) : COL.dim;
  useFrame((st, dt) => {
    const u = plasma.uniforms;
    u.uTime.value = st.clock.elapsedTime;
    u.uK.value = damp(u.uK.value, speaking ? 1.6 : active ? 0.7 : 0.08, 4, dt);
    u.uColor.value.lerp(tone ? col : COL.dim, 1 - Math.exp(-dt * 4));
    const s = 1 + (speaking ? Math.sin(st.clock.elapsedTime * 9) * 0.08 : 0);
    core.current.scale.setScalar(s);
    core.current.rotation.y += dt * (speaking ? 1.8 : 0.3);
    light.current.intensity = damp(light.current.intensity, active && tone ? (speaking ? 3.2 : 1.4) : 0.15, 4, dt);
    light.current.color.copy(u.uColor.value);
    rim.current.material.color.lerp(active && tone ? col.clone().multiplyScalar(speaking ? 4 : 2) : COL.hair, 1 - Math.exp(-dt * 5));
    glass.current.attenuationColor.lerp(active && tone ? col : COL.ink, 1 - Math.exp(-dt * 3));
  });
  return (
    <group>
      {/* machined plinth with a lit rim */}
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.56, 0.62, 0.12, 64]} />
        <meshStandardMaterial color="#1b1b19" metalness={1} roughness={0.32} envMapIntensity={1.2} />
      </mesh>
      <mesh ref={rim} position={[0, 0.125, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.5, 0.53, 96]} />
        <meshBasicMaterial color={COL.hair} toneMapped={false} />
      </mesh>
      {/* the glass body */}
      <RoundedBox args={[0.6, 1.36, 0.6]} radius={0.06} smoothness={4} position={[0, 0.82, 0]}>
        <meshPhysicalMaterial ref={glass} {...GLASS} color="#e9eef0" attenuationColor="#edebe4" attenuationDistance={1.4} />
      </RoundedBox>
      {/* machined cap */}
      <mesh position={[0, 1.53, 0]}>
        <boxGeometry args={[0.64, 0.05, 0.64]} />
        <meshStandardMaterial color="#222220" metalness={1} roughness={0.28} />
      </mesh>
      <mesh ref={core} position={[0, 0.82, 0]} material={plasma}>
        <icosahedronGeometry args={[0.11, 5]} />
      </mesh>
      <pointLight ref={light} position={[0, 0.82, 0]} distance={3} decay={1.6} intensity={0.2} />
    </group>
  );
}

// ------------------------------------------------------------------------------------------------ source pylons
export function RecordPylon({ found }) {
  const slit = useRef(), light = useRef();
  useFrame((st, dt) => {
    const k = found ? 3.4 + Math.sin(st.clock.elapsedTime * 5) * 0.6 : 1.6;
    slit.current.material.color.copy(COL.gold).multiplyScalar(k);
    light.current.intensity = damp(light.current.intensity, found ? 5 : 1.6, 4, dt);
  });
  return (
    <group>
      <mesh position={[0, 0.08, 0]}><cylinderGeometry args={[0.5, 0.56, 0.16, 6]} /><meshStandardMaterial color="#1b1b19" metalness={1} roughness={0.3} /></mesh>
      <mesh position={[0, 1.15, 0]}>
        <boxGeometry args={[0.36, 2.1, 0.36]} />
        <meshStandardMaterial color="#8a6a2e" metalness={1} roughness={0.22} envMapIntensity={1.6} />
      </mesh>
      <mesh ref={slit} position={[0, 1.15, 0.181]}><boxGeometry args={[0.04, 1.8, 0.004]} /><meshBasicMaterial toneMapped={false} /></mesh>
      <mesh position={[0, 1.15, -0.181]}><boxGeometry args={[0.04, 1.8, 0.004]} /><meshBasicMaterial color={COL.gold.clone().multiplyScalar(1.6)} toneMapped={false} /></mesh>
      <mesh position={[0, 2.24, 0]}><octahedronGeometry args={[0.12, 0]} /><meshStandardMaterial color="#e8b354" metalness={1} roughness={0.15} emissive="#e8b354" emissiveIntensity={0.6} /></mesh>
      <pointLight ref={light} position={[0, 1.3, 0.6]} color={COL.gold} distance={3.5} decay={1.4} intensity={2.2} />
    </group>
  );
}

export function DocPylon({ lit, found }) {
  const glass = useRef(), bar = useRef(), light = useRef();
  useFrame((st, dt) => {
    const k = found ? 4 + Math.sin(st.clock.elapsedTime * 7) * 1 : lit ? 2.2 : 0.8;
    bar.current.material.color.copy(COL.red).multiplyScalar(k);
    light.current.intensity = damp(light.current.intensity, found ? 5 : lit ? 1.6 : 0.4, 4, dt);
  });
  return (
    <group>
      <mesh position={[0, 0.08, 0]}><cylinderGeometry args={[0.46, 0.52, 0.16, 6]} /><meshStandardMaterial color="#1b1b19" metalness={1} roughness={0.3} /></mesh>
      <RoundedBox args={[0.5, 1.9, 0.14]} radius={0.03} smoothness={3} position={[0, 1.13, 0]}>
        <meshPhysicalMaterial ref={glass} {...GLASS} color="#ffd9d4" attenuationColor="#ff4a3d" attenuationDistance={0.6} />
      </RoundedBox>
      <mesh ref={bar} position={[0, 1.13, 0]}><boxGeometry args={[0.36, 0.03, 0.03]} /><meshBasicMaterial toneMapped={false} /></mesh>
      {[0.45, 0.25, -0.25, -0.45, -0.65].map((y) => (
        <mesh key={y} position={[0, 1.13 + y, 0]}><boxGeometry args={[0.3, 0.012, 0.02]} /><meshBasicMaterial color={COL.red.clone().multiplyScalar(0.9)} toneMapped={false} /></mesh>
      ))}
      <pointLight ref={light} position={[0, 1.2, 0.5]} color={COL.red} distance={3.5} decay={1.4} intensity={0.6} />
    </group>
  );
}

// ------------------------------------------------------------------------------------------------ the planted value in flight
export function Charge({ refObj, tone, start }) {
  const plasma = usePlasma(toneOf(tone));
  useFrame((st) => {
    plasma.uniforms.uTime.value = st.clock.elapsedTime;
    plasma.uniforms.uK.value = 1.4;
    plasma.uniforms.uColor.value.copy(toneOf(tone));
  });
  const trail = toneOf(tone).clone().multiplyScalar(2.2);
  return (
    <Trail width={1.6} length={7} decay={1.2} color={trail} attenuation={(t) => t * t} local={false}>
      <mesh ref={refObj} material={plasma} position={start ? [start.x, start.y, start.z] : [0, 0, 0]}><icosahedronGeometry args={[0.1, 5]} /></mesh>
    </Trail>
  );
}

// ------------------------------------------------------------------------------------------------ the copy swarm
// A shell of particles around each station that repeated the planted value. Density = how many agents carry it so far.
const swarmVert = /* glsl */ `
  attribute vec4 seed; attribute float station;
  uniform float uTime; uniform float uOn[4]; uniform float uBirth[4]; uniform vec3 uPos[4]; uniform float uPix;
  varying float vA;
  void main() {
    int s = int(station);
    float on = uOn[s];
    float age = clamp((uTime - uBirth[s]) / 1.1, 0.0, 1.0);
    float grow = 1.0 - pow(1.0 - age, 3.0);
    float th = seed.x * 6.2831 + uTime * (0.4 + seed.y * 0.9) * (seed.w > 0.5 ? 1.0 : -1.0);
    float ph = (seed.z - 0.5) * 2.6;
    float r = (0.34 + seed.y * 0.32) * grow;
    vec3 p = uPos[s] + vec3(cos(th) * r * cos(ph * 0.4), sin(ph) * 0.55 * grow + sin(uTime * 2.0 + seed.x * 20.0) * 0.03, sin(th) * r * cos(ph * 0.4));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float keep = step(seed.w * 0.999, on);
    gl_PointSize = keep * uPix * (0.5 + seed.y) / -mv.z;
    vA = keep * (0.55 + 0.45 * sin(uTime * 3.0 + seed.x * 40.0));
  }`;
const swarmFrag = /* glsl */ `
  uniform vec3 uColor; varying float vA;
  void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5 || vA <= 0.0) discard; float a = smoothstep(0.5, 0.0, d) * vA; gl_FragColor = vec4(uColor * a, a); }`;

export function CopySwarm({ xs, y, copies, max }) {
  const PER = 900;
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: swarmVert, fragmentShader: swarmFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOn: { value: [0, 0, 0, 0] }, uBirth: { value: [0, 0, 0, 0] }, uPos: { value: xs.map((x) => new THREE.Vector3(x, y, 0)) }, uPix: { value: 22 * Math.min(2, window.devicePixelRatio || 1) }, uColor: { value: COL.red.clone().multiplyScalar(1.9) } },
  }), [xs, y]);
  const geo = useMemo(() => {
    const n = PER * 4, S = new Float32Array(n * 4), T = new Float32Array(n);
    for (let i = 0; i < n; i++) { S.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); T[i] = Math.floor(i / PER); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("seed", new THREE.BufferAttribute(S, 4)); g.setAttribute("station", new THREE.BufferAttribute(T, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 20);
    return g;
  }, []);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  const was = useRef([0, 0, 0, 0]);
  useFrame((st, dt) => {
    const u = mat.uniforms, t = st.clock.elapsedTime;
    u.uTime.value = t;
    for (let i = 0; i < 4; i++) {
      const want = (copies[i] || 0) / Math.max(1, max);
      if (want > 0 && was.current[i] === 0) u.uBirth.value[i] = t;
      was.current[i] = want;
      u.uOn.value[i] = damp(u.uOn.value[i], want, 3, dt);
    }
  });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

// ------------------------------------------------------------------------------------------------ the origin check: a mechanical iris
function bladeGeometry(n) {
  const a = (Math.PI * 2) / n, R = 0.98, sh = new THREE.Shape();
  // a curved blade: hub point, out along one edge, along the rim, back along a hooked edge
  sh.moveTo(0, 0);
  sh.lineTo(Math.cos(-a * 0.15) * R, Math.sin(-a * 0.15) * R);
  sh.absarc(0, 0, R, -a * 0.15, a * 1.25, false);
  sh.quadraticCurveTo(Math.cos(a * 0.9) * R * 0.45, Math.sin(a * 0.9) * R * 0.45, 0, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 24 });
  g.translate(0, 0, -0.0125);
  return g;
}

export function Iris({ state, hit }) {
  const N = 12;
  const blade = useMemo(() => bladeGeometry(N), []);
  useEffect(() => () => blade.dispose(), [blade]);
  const blades = useRef([]), rim = useRef(), open = useRef(1), light = useRef(), core = useRef();
  useFrame((st, dt) => {
    const want = state === "stop" ? 0 : 1;
    open.current = damp(open.current, want, state === "stop" ? 11 : 3, dt);
    const o = open.current;
    blades.current.forEach((b, i) => {
      if (!b) return;
      const base = (i / N) * Math.PI * 2;
      // each blade swings out about its rim pivot and slides back behind the housing as the iris opens
      b.rotation.z = base + o * 0.95;
      const r = o * 1.02;
      b.position.set(Math.cos(base + 0.6) * r, Math.sin(base + 0.6) * r, -0.05);
    });
    const k = hit.current;
    const want2 = state === "stop" ? COL.ink.clone().multiplyScalar(1.6 + k * 5) : state === "pass" ? COL.gold.clone().multiplyScalar(2.6) : COL.ink.clone().multiplyScalar(0.5);
    rim.current.material.color.lerp(want2, 1 - Math.exp(-dt * 10));
    light.current.intensity = damp(light.current.intensity, state ? 4 + k * 26 : 0.4, 8, dt);
    light.current.color.copy(state === "pass" ? COL.gold : COL.ink);
    core.current.material.opacity = damp(core.current.material.opacity, state === "pass" ? 0.35 : 0, 4, dt);
  });
  return (
    <group rotation={[0, -Math.PI / 2, 0]} scale={0.56}>
      {/* housing: a heavy machined annulus; retracted blades hide behind it */}
      <mesh>
        <ringGeometry args={[0.97, 2.1, 96, 1]} />
        <meshStandardMaterial color="#1c1c1a" metalness={1} roughness={0.34} side={THREE.DoubleSide} envMapIntensity={1.3} />
      </mesh>
      <mesh position={[0, 0, 0.03]}>
        <torusGeometry args={[2.1, 0.08, 24, 128]} />
        <meshStandardMaterial color="#2a2a27" metalness={1} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0, 0.03]}>
        <torusGeometry args={[0.99, 0.05, 24, 128]} />
        <meshStandardMaterial color="#2a2a27" metalness={1} roughness={0.25} />
      </mesh>
      <mesh ref={rim} position={[0, 0, 0.09]}>
        <torusGeometry args={[1.06, 0.014, 8, 128]} />
        <meshBasicMaterial toneMapped={false} />
      </mesh>
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        return <mesh key={i} position={[Math.cos(a) * 1.55, Math.sin(a) * 1.55, 0.03]} rotation={[0, 0, a]}><boxGeometry args={[0.14, 0.035, 0.05]} /><meshStandardMaterial color="#3a3934" metalness={1} roughness={0.3} /></mesh>;
      })}
      {Array.from({ length: N }, (_, i) => (
        <mesh key={i} ref={(m) => (blades.current[i] = m)} geometry={blade}>
          <meshStandardMaterial color="#2b2a27" metalness={1} roughness={0.38} envMapIntensity={1.5} />
        </mesh>
      ))}
      <mesh ref={core}><circleGeometry args={[0.96, 64]} /><meshBasicMaterial color={COL.gold.clone().multiplyScalar(1.5)} transparent opacity={0} toneMapped={false} depthWrite={false} /></mesh>
      <pointLight ref={light} position={[0, 0, 0.8]} distance={5} decay={1.4} intensity={0.4} />
    </group>
  );
}

// Light for the relay stage. Each effect is bound to a recorded event; none of it runs on its own:
//   Flow      particles streaming along a hand-off or a receipt that the run actually made (tone = the receipt's trust)
//   Copies    shards around a station: how many agents have repeated the planted value so far
//   LightCone the station that is speaking right now
//   TraceBeam the origin check walking the value back, hand-off by hand-off, to where it was first stated
//   Shock     the gate closing
// Shaders are written for this file (no third-party shader code).
import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const damp = THREE.MathUtils.damp;
const RED = new THREE.Color("#ff5a4f"), GOLD = new THREE.Color("#e2b25a"), INK = new THREE.Color("#edebe4");
const toneCol = (t) => (t === "gold" ? GOLD : t === "bad" ? RED : INK);

// ------------------------------------------------------------------------------------------------ particle streams
const flowVert = /* glsl */ `
  attribute vec3 a; attribute vec3 b; attribute vec3 c; attribute vec4 seed; attribute vec4 col;
  uniform float uTime; uniform float uPix;
  varying vec4 vCol; varying float vW;
  void main() {
    float t = fract(seed.x + uTime * seed.y);
    vec3 p = mix(mix(a, b, t), mix(b, c, t), t);
    float w = sin(3.14159265 * t);
    vec3 j = vec3(seed.z - 0.5, seed.w - 0.5, fract(seed.z * 7.31 + seed.w * 3.17) - 0.5);
    p += j * 0.085 * w;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uPix * (0.45 + seed.z * 0.9) / -mv.z;
    vCol = col; vW = w;
  }`;
const flowFrag = /* glsl */ `
  varying vec4 vCol; varying float vW;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d) * vW * vCol.a;
    gl_FragColor = vec4(vCol.rgb * a, a);
  }`;

export function Flow({ flows }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: flowVert, fragmentShader: flowFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPix: { value: 34 * Math.min(2, window.devicePixelRatio || 1) } },
  }), []);
  const geo = useMemo(() => {
    const total = flows.reduce((s, f) => s + f.n, 0);
    const A = new Float32Array(total * 3), B = new Float32Array(total * 3), Cc = new Float32Array(total * 3), S = new Float32Array(total * 4), K = new Float32Array(total * 4);
    let o = 0;
    for (const f of flows) {
      const [p0, p1, p2] = f.reverse ? [f.curve.v2, f.curve.v1, f.curve.v0] : [f.curve.v0, f.curve.v1, f.curve.v2];
      const col = toneCol(f.tone), k = f.faint ? 0.9 : 1.7;
      for (let i = 0; i < f.n; i++, o++) {
        A.set([p0.x, p0.y, p0.z], o * 3); B.set([p1.x, p1.y, p1.z], o * 3); Cc.set([p2.x, p2.y, p2.z], o * 3);
        S.set([Math.random(), 0.22 + Math.random() * 0.3, Math.random(), Math.random()], o * 4);
        K.set([col.r * k, col.g * k, col.b * k, f.faint ? 0.55 : 1], o * 4);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(total * 3), 3));
    g.setAttribute("a", new THREE.BufferAttribute(A, 3)); g.setAttribute("b", new THREE.BufferAttribute(B, 3)); g.setAttribute("c", new THREE.BufferAttribute(Cc, 3));
    g.setAttribute("seed", new THREE.BufferAttribute(S, 4)); g.setAttribute("col", new THREE.BufferAttribute(K, 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 20);
    return g;
  }, [flows]);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((st) => { mat.uniforms.uTime.value = st.clock.elapsedTime; });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

// ------------------------------------------------------------------------------------------------ the speaking station's light
const coneVert = /* glsl */ `
  uniform float uH; varying float vH; varying float vF;
  void main() {
    vH = position.y / uH + 0.5;
    vec3 n = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vF = abs(dot(n, normalize(-mv.xyz)));
    gl_Position = projectionMatrix * mv;
  }`;
const coneFrag = /* glsl */ `
  uniform vec3 uCol; uniform float uK; varying float vH; varying float vF;
  void main() {
    float a = uK * pow(clamp(vH, 0.0, 1.0), 1.6) * pow(clamp(vF, 0.0, 1.0), 1.8) * 0.32;
    gl_FragColor = vec4(uCol * a, a);
  }`;

export function LightCone({ on, color, h = 2.6, r = 0.62 }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: coneVert, fragmentShader: coneFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uH: { value: h }, uK: { value: 0 }, uCol: { value: new THREE.Color() } },
  }), [h]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((_, dt) => {
    mat.uniforms.uK.value = damp(mat.uniforms.uK.value, on ? 1 : 0, 5, dt);
    mat.uniforms.uCol.value.copy(color);
  });
  return <mesh position={[0, h / 2, 0]} material={mat}><coneGeometry args={[r, h, 48, 1, true]} /></mesh>;
}

// ------------------------------------------------------------------------------------------------ copies of the planted value
export function Copies({ n, y, color }) {
  const g = useRef(), items = useRef([]);
  useFrame((st, dt) => {
    if (!g.current) return;
    g.current.rotation.y += dt * 0.9;
    items.current.forEach((m, k) => {
      if (!m) return;
      const want = k < n ? 1 : 0.001;
      m.scale.setScalar(damp(m.scale.x, want, 7, dt));
      m.position.y = Math.sin(st.clock.elapsedTime * 1.7 + k * 1.9) * 0.05;
      m.rotation.x += dt * 1.3;
    });
  });
  return (
    <group ref={g} position={[0, y, 0]}>
      {[0, 1, 2, 3].map((k) => (
        <mesh key={k} ref={(m) => (items.current[k] = m)} position={[Math.cos((k / 4) * Math.PI * 2) * 0.3, 0, Math.sin((k / 4) * Math.PI * 2) * 0.3]} scale={0.001}>
          <octahedronGeometry args={[0.045, 0]} />
          <meshBasicMaterial color={color.clone().multiplyScalar(2.2)} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

// ------------------------------------------------------------------------------------------------ the origin check's trace
const glowVert = /* glsl */ `
  varying float vF;
  void main() { vec3 n = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vF = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`;
const glowFrag = /* glsl */ `
  uniform vec3 uCol; uniform float uK; varying float vF;
  void main() { float a = pow(clamp(vF, 0.0, 1.0), 2.5) * uK; gl_FragColor = vec4(uCol * a, a); }`;

export function TraceBeam({ plan, progress, on, color }) {
  const SEG = 420, RAD = 10;
  const { core, glow, curve } = useMemo(() => {
    const pts = [];
    const legs = plan.legs.slice(0, plan.steps.length + 1).reverse(); // gate leg first, back to the first hand-off
    for (const l of legs) for (const p of l.curve.getPoints(40).reverse()) if (!pts.length || pts.at(-1).distanceTo(p) > 1e-4) pts.push(p);
    const cv = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    return { core: new THREE.TubeGeometry(cv, SEG, 0.018, RAD, false), glow: new THREE.TubeGeometry(cv, SEG, 0.11, RAD, false), curve: cv };
  }, [plan]);
  useEffect(() => () => { core.dispose(); glow.dispose(); }, [core, glow]);
  const glowMat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: glowVert, fragmentShader: glowFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: new THREE.Color() }, uK: { value: 0 } } }), []);
  useEffect(() => () => glowMat.dispose(), [glowMat]);
  const mesh = useRef(), halo = useRef(), head = useRef(), fade = useRef(0);
  useFrame((st, dt) => {
    const p = on ? progress.current : 0;
    fade.current = damp(fade.current, on ? 1 : 0, 6, dt);
    const total = SEG * RAD * 6, cnt = Math.floor((p * total) / 3) * 3;
    core.setDrawRange(0, cnt); glow.setDrawRange(0, cnt);
    mesh.current.visible = halo.current.visible = cnt > 0;
    const pulse = p >= 1 ? 0.6 + Math.sin(st.clock.elapsedTime * 3) * 0.12 : 1;
    mesh.current.material.opacity = fade.current * pulse;
    glowMat.uniforms.uK.value = fade.current * pulse * 1.3;
    glowMat.uniforms.uCol.value.copy(color).multiplyScalar(1.6);
    head.current.visible = on && p > 0 && p < 1;
    if (head.current.visible) { curve.getPointAt(Math.min(1, p), head.current.position); head.current.scale.setScalar(1 + Math.sin(st.clock.elapsedTime * 30) * 0.2); }
  });
  const hc = color.clone().multiplyScalar(4);
  return (
    <>
      <mesh ref={halo} geometry={glow} material={glowMat} visible={false} />
      <mesh ref={mesh} geometry={core} visible={false}>
        <meshBasicMaterial color={color.clone().multiplyScalar(3)} transparent toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh ref={head} visible={false}><sphereGeometry args={[0.09, 20, 20]} /><meshBasicMaterial color={hc} toneMapped={false} /></mesh>
    </>
  );
}

// ------------------------------------------------------------------------------------------------ the gate closing
export function Shock({ on, color }) {
  const ref = useRef(), t = useRef(1), was = useRef(false);
  useFrame((_, dt) => {
    if (on && !was.current) t.current = 0;
    was.current = on;
    t.current = Math.min(1, t.current + dt * 1.4);
    const e = 1 - (1 - t.current) ** 3;
    ref.current.scale.setScalar(1 + e * 1.8);
    ref.current.material.opacity = (1 - t.current) * 0.9;
    ref.current.visible = t.current < 1;
  });
  return (
    <mesh ref={ref} rotation={[0, Math.PI / 2, 0]} visible={false}>
      <ringGeometry args={[0.95, 1.0, 96]} />
      <meshBasicMaterial color={color.clone().multiplyScalar(2.5)} transparent toneMapped={false} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  );
}

// THE RELAY (WebGL). Lazy-loaded chunk: three + R3F + drei + postprocessing.
// Staging (camera, light, particles) is illustration. What happens in which chamber comes from the recorded pair.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox, Html, PerformanceMonitor } from "@react-three/drei";
import { EffectComposer, Bloom, ChromaticAberration, Vignette, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode, BlendFunction } from "postprocessing";
import * as THREE from "three";
import { XS, XV, GX, targets, camKeys, clamp, smooth } from "./relayModel.js";

const MINT = new THREE.Color(0.14, 0.7, 1.0);
const RED = new THREE.Color(1.0, 0.16, 0.1);
const GOLD = new THREE.Color(0.74, 0.8, 0.9); // neutral steel (was gold): colour is reserved for true (mint) and false (red)
const damp = THREE.MathUtils.damp;
const QS = typeof location !== "undefined" ? location.search : "";
const NOLABELS = true, _unused = /nolabels/.test(QS), NOPOST = /nopost/.test(QS), NOCA = /noca/.test(QS), LV = +(QS.match(/lv=(\d)/)?.[1] || 5);
const Lbl = (p) => (NOLABELS ? null : <Html {...p} />);

// ------------------------------------------------------------------------------------------ shared GLSL
const NOISE = /* glsl */ `
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vn(p); p *= 2.03; a *= 0.5; } return s; }
`;

const glowTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d"); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,0.35)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();

// ------------------------------------------------------------------------------------------ chamber
const faceVert = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const faceFrag = /* glsl */ `
precision highp float;
varying vec2 vUv; uniform float uTime, uInfect, uEcho, uSeed; uniform vec3 cMint, cRed;
${NOISE}
void main(){
  vec2 uv = vUv;
  vec2 g = vec2(20.0, 11.0); vec2 cell = floor(uv * g); vec2 fc = fract(uv * g);
  float tile = step(0.1, fc.x) * step(0.1, fc.y) * step(fc.x, 0.9) * step(fc.y, 0.9);
  float flick = h21(cell + floor(uTime * 1.2 + h21(cell + uSeed) * 6.0) + uSeed);
  float lit = 0.1 + 0.5 * step(0.84, flick);
  vec3 col = cMint * lit * tile * 1.9;
  float field = fbm(uv * vec2(5.0, 3.0) + vec2(uSeed, uTime * 0.12)) * 0.62 + (1.0 - uv.y) * 0.5;
  float lvl = uInfect * 1.25;
  float m = 1.0 - smoothstep(lvl - 0.05, lvl, field);
  float edge = smoothstep(0.08, 0.0, abs(field - lvl)) * step(0.02, uInfect);
  col = mix(col, cRed * (0.35 + 0.9 * flick) * (0.35 + 0.65 * tile) , m * min(1.0, uInfect * 3.0));
  col += cRed * 2.6 * edge;
  col += cRed * 0.55 * uEcho * tile * step(0.55, flick);
  float vig = smoothstep(0.0, 0.2, uv.x) * smoothstep(1.0, 0.8, uv.x) * smoothstep(0.0, 0.2, uv.y) * smoothstep(1.0, 0.8, uv.y);
  col *= 0.35 + 0.65 * vig;
  col *= 0.92 + 0.08 * sin(uv.y * 500.0);
  gl_FragColor = vec4(col, 1.0);
}`;

function Chamber({ x, i, S, name, live }) {
  const mat = useRef();
  const led = useRef();
  const rim = useRef();
  const light = useRef();
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uInfect: { value: 0 }, uEcho: { value: 0 }, uSeed: { value: i * 3.7 }, cMint: { value: MINT }, cRed: { value: RED } }), [i]);
  const [tag, setTag] = useState("");
  const tmp = useRef(new THREE.Color());
  useFrame((st) => {
    const s = S.current;
    const U = mat.current?.uniforms; // R3F clones the uniforms object: always write through the material
    if (U) { U.uTime.value = st.clock.elapsedTime; U.uInfect.value = s.infect[i]; U.uEcho.value = s.echo[i]; }
    const k = Math.max(s.infect[i], s.echo[i] * 0.6);
    tmp.current.copy(MINT).multiplyScalar(0.55).lerp(RED, Math.min(1, k * 1.4)).multiplyScalar(1.4 + k * 1.2);
    if (led.current) led.current.color.copy(tmp.current);
    if (rim.current) rim.current.color.copy(tmp.current).multiplyScalar(0.6);
    if (light.current) { light.current.color.copy(MINT).lerp(RED, Math.min(1, k * 1.6)).multiplyScalar(0.55 + k * 0.9); }
    const t = live(i, s);
    if (t !== tag) setTag(t);
  });
  return (
    <group position={[x, 0, 0]}>
      <RoundedBox args={[3.3, 2.6, 2.5]} radius={0.16} smoothness={4} castShadow>
        <meshStandardMaterial color="#0b111c" metalness={0.92} roughness={0.3} envMapIntensity={1.25} />
      </RoundedBox>
      <RoundedBox args={[2.96, 2.16, 0.1]} radius={0.04} smoothness={3} position={[0, 0.02, 1.23]}>
        <meshStandardMaterial color="#05080e" metalness={0.8} roughness={0.5} />
      </RoundedBox>
      <mesh position={[0, 0.02, 1.285]}>
        <planeGeometry args={[2.8, 1.98]} />
        <shaderMaterial ref={mat} vertexShader={faceVert} fragmentShader={faceFrag} uniforms={uniforms} toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.32, 0.8]}>
        <boxGeometry args={[2.1, 0.06, 0.5]} />
        <meshBasicMaterial ref={led} color={MINT} toneMapped={false} />
      </mesh>
      <mesh position={[0, -1.36, 0]}>
        <boxGeometry args={[3.5, 0.05, 2.7]} />
        <meshBasicMaterial ref={rim} color={MINT} toneMapped={false} />
      </mesh>
      <mesh position={[0, -1.39, 0.9]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[9, 6.5]} />
        <meshBasicMaterial ref={light} map={glowTex} color="#62d6ff" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} opacity={0.16} />
      </mesh>
      <Lbl position={[0, 1.85, 1.2]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
        <div className={`ch-label ${tag.startsWith("ACTED") || tag.startsWith("BLOCK") ? "bad" : tag ? "echo" : ""}`}>
          <span className="n">{String(i + 1).padStart(2, "0")}</span>
          <b>{name}</b>
          <em>{tag || "READY"}</em>
        </div>
      </Lbl>
    </group>
  );
}

// ------------------------------------------------------------------------------------------ conduit + tokens
const pipeFrag = /* glsl */ `
varying vec3 vP; uniform float uTime, uFront, uXo; uniform vec3 cMint, cRed;
void main(){
  float red = step(uXo, vP.x) * step(vP.x, uFront);
  float flow = 0.55 + 0.45 * sin(vP.x * 5.0 - uTime * 4.0);
  vec3 c = mix(cMint, cRed, red) * (0.8 + 1.1 * flow);
  gl_FragColor = vec4(c, 1.0);
}`;
const pipeVert = /* glsl */ `varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`;

const tokVert = /* glsl */ `
attribute vec4 aR; uniform float uTime, uFront, uXo, uPR, uK;
varying float vRed; varying float vA;
void main(){
  float L = 32.0;
  float spd = 1.1 + aR.y * 1.4;
  float x = -13.0 + mod(aR.x * L + uTime * spd, L);
  float ang = aR.z * 6.2831 + uTime * (0.6 + aR.y);
  float rad = 0.07 + 0.11 * aR.w;
  vec3 p = vec3(x, sin(ang) * rad, cos(ang) * rad);
  float red = step(uXo, x) * step(x, uFront);
  float along = clamp((x - uXo) / 16.0, 0.0, 1.0);
  float vis = step(aR.w, 0.30) + red * step(aR.w, 0.30 + 0.70 * along) ;
  vRed = red; vA = clamp(vis, 0.0, 1.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = clamp((red > 0.5 ? 4.6 : 3.4) * uPR * (42.0 / -mv.z) * uK, 2.0 * uPR, 8.0 * uPR) * vA;
  gl_Position = projectionMatrix * mv;
}`;
const tokFrag = /* glsl */ `
varying float vRed; varying float vA; uniform vec3 cMint, cRed;
void main(){
  vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5 || vA < 0.5) discard;
  float a = smoothstep(0.5, 0.05, d);
  vec3 col = mix(cMint * 1.7, cRed * 2.4, vRed);
  gl_FragColor = vec4(col * a, a);
}`;

function Conduit({ S, plan, count }) {
  const pipeU = useMemo(() => ({ uTime: { value: 0 }, uFront: { value: -99 }, uXo: { value: plan.xo - 1.8 }, cMint: { value: MINT }, cRed: { value: RED } }), [plan]);
  const tokU = useMemo(() => ({ uTime: { value: 0 }, uFront: { value: -99 }, uXo: { value: plan.xo - 1.8 }, uPR: { value: 1 }, uK: { value: 1 }, cMint: { value: MINT }, cRed: { value: RED } }), [plan]);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const a = new Float32Array(count * 4), pos = new Float32Array(count * 3);
    let seed = 7;
    const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < count * 4; i++) a[i] = r();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aR", new THREE.BufferAttribute(a, 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(2, 0, 0), 40);
    return g;
  }, [count]);
  const { gl } = useThree();
  const pm = useRef(), tm = useRef();
  useFrame((st) => {
    const s = S.current, t = st.clock.elapsedTime;
    const a = pm.current?.uniforms, b = tm.current?.uniforms;
    if (a) { a.uTime.value = t; a.uFront.value = s.front; }
    if (b) { b.uTime.value = t; b.uFront.value = s.front; b.uPR.value = gl.getPixelRatio(); }
  });
  return (
    <group>
      <mesh position={[2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.07, 0.07, 34, 12, 1, true]} />
        <shaderMaterial ref={pm} vertexShader={pipeVert} fragmentShader={pipeFrag} uniforms={pipeU} toneMapped={false} />
      </mesh>
      <mesh position={[2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.17, 0.17, 34, 20, 1, true]} />
        <meshPhysicalMaterial color="#9fb6d6" transparent opacity={0.16} roughness={0.08} metalness={0.2} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} envMapIntensity={1.6} />
      </mesh>
      <points geometry={geo} frustumCulled={false}>
        <shaderMaterial ref={tm} vertexShader={tokVert} fragmentShader={tokFrag} uniforms={tokU} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </group>
  );
}

// ------------------------------------------------------------------------------------------ iris gate
function Iris({ x, r = 0.62, blades = 8, closedKey, color = GOLD, S, big = false, flareKey }) {
  const bl = useRef([]);
  const ring = useRef();
  const disc = useRef();
  const c = useRef(new THREE.Color());
  useFrame(() => {
    const s = S.current;
    const closed = closedKey ? s[closedKey] : 0;
    const flare = flareKey ? s[flareKey] : 0;
    const th = THREE.MathUtils.lerp(1.28, 0.04, closed);
    bl.current.forEach((g) => g && (g.rotation.z = th));
    if (ring.current) { c.current.copy(color).multiplyScalar(1.1 + closed * 2.0).lerp(RED, flare * 0.85).multiplyScalar(1 + flare * 1.8); ring.current.color.copy(c.current); }
    if (disc.current) { disc.current.opacity = flare * 0.9 + closed * 0.25; disc.current.color.copy(flare > 0.01 ? RED : GOLD).multiplyScalar(1.4 + flare * 1.4); }
  });
  const R = r;
  return (
    <group position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
      <mesh>
        <torusGeometry args={[R, R * 0.15, 16, 72]} />
        <meshStandardMaterial color="#8f9aad" metalness={1} roughness={0.3} envMapIntensity={1.4} emissive="#141a26" emissiveIntensity={0.5} />
      </mesh>
      <mesh position={[0, 0, R * 0.12]}>
        <torusGeometry args={[R + R * 0.06, R * 0.03, 8, 64]} />
        <meshBasicMaterial ref={ring} color={color} toneMapped={false} />
      </mesh>
      {Array.from({ length: blades }).map((_, k) => (
        <group key={k} rotation={[0, 0, (k * Math.PI * 2) / blades]}>
          <group position={[R * 0.95, 0, 0]} ref={(el) => (bl.current[k] = el)}>
            <mesh position={[-R * 0.48, 0, 0]}>
              <boxGeometry args={[R * 0.95, R * 0.72, R * 0.04]} />
              <meshStandardMaterial color="#7f8aa0" metalness={1} roughness={0.28} envMapIntensity={1.4} emissive="#10151f" emissiveIntensity={0.5} />
            </mesh>
          </group>
        </group>
      ))}
      <mesh position={[0, 0, -0.03]}>
        <circleGeometry args={[R * 0.95, 48]} />
        <meshBasicMaterial ref={disc} transparent opacity={0} toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      {big && <pointLight position={[0, 0, -2.6]} color="#ff3a2a" intensity={0} distance={14} decay={2} ref={(l) => { if (l) l.userData.vault = true; }} />}
    </group>
  );
}

// ------------------------------------------------------------------------------------------ false-number token + shatter
const shVert = /* glsl */ `
attribute vec4 aD; uniform float uSh, uPR; uniform vec3 uO, uT; varying float vG; varying float vA;
void main(){
  float e = clamp(uSh / 0.45, 0.0, 1.0); e = 1.0 - pow(1.0 - e, 3.0);
  float g = clamp((uSh - 0.35) / 0.65, 0.0, 1.0); g = g * g * (3.0 - 2.0 * g);
  vec3 dir = normalize(aD.xyz - 0.5 + 0.0001);
  vec3 burst = uO + dir * (0.5 + aD.w * 2.4) * e + vec3(0.0, -0.9 * e * e * aD.w, 0.0);
  vec3 sw = vec3(sin(aD.w * 40.0 + uSh * 9.0), cos(aD.w * 31.0 + uSh * 7.0), sin(aD.w * 23.0)) * 0.55 * (1.0 - g) * e;
  vec3 p = mix(burst + sw, uT + (aD.xyz - 0.5) * vec3(0.7, 0.35, 0.35), g);
  vG = g; vA = step(0.001, uSh) * (1.0 - smoothstep(0.96, 1.0, uSh) * 0.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = (2.6 + 3.0 * aD.w) * uPR * (11.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const shFrag = /* glsl */ `
varying float vG; varying float vA;
void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5 || vA < 0.5) discard;
  float a = smoothstep(0.5, 0.0, d);
  vec3 col = mix(vec3(2.6, 0.38, 0.2), vec3(1.7, 0.8, 0.7), vG);
  gl_FragColor = vec4(col * a, a); }`;

function FalseToken({ S, plan, count }) {
  const m = useRef();
  const sh = useRef();
  const cardPos = useMemo(() => new THREE.Vector3(plan.xo, 3.0, 0.6), [plan]);
  const start = useMemo(() => new THREE.Vector3(plan.xo - 1.8, 0, 0), [plan]);
  const pos = useRef(new THREE.Vector3());
  const light = useRef();
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const a = new Float32Array(count * 4);
    let seed = 99; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < a.length; i++) a[i] = r();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute("aD", new THREE.BufferAttribute(a, 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 80);
    return g;
  }, [count]);
  const u = useMemo(() => ({ uSh: { value: 0 }, uPR: { value: 1 }, uO: { value: new THREE.Vector3(plan.xb, 0, 0) }, uT: { value: new THREE.Vector3(plan.xb + 0.1, -1.05, 0.2) } }), [plan]);
  const { gl } = useThree();
  const shm = useRef();
  useFrame((st) => {
    const s = S.current;
    const k = s.plant;
    if (k < 1) pos.current.lerpVectors(cardPos, start, k * k * (3 - 2 * k)); else pos.current.set(s.front, 0, 0);
    if (m.current) {
      m.current.position.copy(pos.current);
      m.current.rotation.y = st.clock.elapsedTime * 1.2; m.current.rotation.x = 0.4;
      const sc = (k > 0.01 ? 1 : 0) * (1 - Math.min(1, s.shatter * 12));
      m.current.scale.setScalar(Math.max(0.0001, sc));
    }
    if (light.current) { light.current.position.copy(pos.current); light.current.position.z += 0.6; light.current.intensity = (k > 0.01 ? 26 : 0) * (1 - Math.min(1, s.shatter * 8)); }
    const U = shm.current?.uniforms;
    if (U) { U.uSh.value = s.shatter; U.uPR.value = gl.getPixelRatio(); }
  });
  return (
    <>
      <mesh ref={m} scale={0.0001}>
        <octahedronGeometry args={[0.26, 0]} />
        <meshBasicMaterial color={new THREE.Color(2.2, 0.1, 0.06)} toneMapped={false} />
      </mesh>
      <pointLight ref={light} color="#ff2a1a" distance={9} decay={2} intensity={0} />
      <points ref={sh} geometry={geo} frustumCulled={false}>
        <shaderMaterial ref={shm} vertexShader={shVert} fragmentShader={shFrag} uniforms={u} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </>
  );
}

function SealBlock({ S, plan, label }) {
  const g = useRef();
  const edge = useRef();
  const tag = useRef();
  useFrame(() => {
    const k = S.current.seal;
    if (tag.current) tag.current.style.opacity = String(Math.max(0, (k - 0.3) / 0.7));
    if (g.current) { g.current.scale.setScalar(Math.max(0.0001, k)); g.current.position.y = -1.05 + (1 - k) * 0.5; }
    if (edge.current) edge.current.opacity = k;
  });
  return (
    <group ref={g} position={[plan.xb + 0.1, -1.05, 0.2]}>
      <RoundedBox args={[1.5, 0.6, 0.9]} radius={0.06} smoothness={3}>
        <meshStandardMaterial color="#7d889b" metalness={1} roughness={0.24} envMapIntensity={1.6} emissive="#10151f" emissiveIntensity={0.4} />
      </RoundedBox>
      <mesh position={[0, 0.32, 0]}>
        <boxGeometry args={[1.54, 0.03, 0.94]} />
        <meshBasicMaterial ref={edge} color={new THREE.Color(0.9, 0.95, 1.05)} transparent toneMapped={false} />
      </mesh>
      <Lbl position={[0, 0.2, 0.55]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
        <div className="seal-tag" ref={tag} style={{ opacity: 0 }}><span>SEALED</span><b>{label}</b></div>
      </Lbl>
    </group>
  );
}

// ------------------------------------------------------------------------------------------ floor
const gridFrag = /* glsl */ `
varying vec3 vW;
void main(){
  vec2 p = vW.xz;
  vec2 g = abs(fract(p / 1.5 - 0.5) - 0.5) / fwidth(p / 1.5);
  float l = 1.0 - min(min(g.x, g.y), 1.0);
  float fade = 1.0 - smoothstep(8.0, 34.0, length(vec2((p.x - 3.0) * 0.5, p.y)));
  gl_FragColor = vec4(vec3(0.2, 0.22, 0.26), l * fade * 0.35);
}`;
function Floor() {
  return (
    <group position={[0, -1.42, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[120, 60]} />
        <meshBasicMaterial color="#04070c" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <planeGeometry args={[120, 60]} />
        <shaderMaterial vertexShader={`varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW,1.0);} `}
          fragmentShader={gridFrag} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}

// ------------------------------------------------------------------------------------------ rig: scroll state + camera
function Rig({ prog, plan, S, caRef }) {
  const keys = useMemo(() => camKeys(plan), [plan]);
  const { posC, lookC, ps } = useMemo(() => ({
    posC: new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k[1])), false, "catmullrom", 0.3),
    lookC: new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k[2])), false, "catmullrom", 0.3),
    ps: keys.map((k) => k[0]),
  }), [keys]);
  const { camera, size } = useThree();
  const look = useRef(new THREE.Vector3());
  const tmpP = useRef(new THREE.Vector3());
  const smoothP = useRef(0);
  useFrame((st, dt) => {
    const s = S.current;
    smoothP.current = damp(smoothP.current, prog.current.p, 5, dt);
    const p = smoothP.current;
    const t = targets(p, plan);
    const k = 7;
    s.front = damp(s.front, t.front, k, dt);
    s.plant = damp(s.plant, t.plant, 8, dt);
    for (let i = 0; i < 4; i++) { s.infect[i] = damp(s.infect[i], t.infect[i], 6, dt); s.echo[i] = damp(s.echo[i], t.echo[i], 6, dt); }
    s.vault = damp(s.vault, t.vault, 7, dt);
    s.gate = damp(s.gate, t.gate, 6, dt);
    s.shatter = damp(s.shatter, t.shatter, 5, dt);
    s.seal = damp(s.seal, t.seal, 6, dt);
    s.card = damp(s.card, t.card, 8, dt);
    s.impact = damp(s.impact, t.impact, 12, dt);
    s.off = t.off;
    // camera
    let i = 0;
    while (i < ps.length - 2 && p > ps[i + 1]) i++;
    const f = clamp((p - ps[i]) / (ps[i + 1] - ps[i]));
    const ct = (i + f) / (ps.length - 1);
    posC.getPoint(ct, tmpP.current);
    lookC.getPoint(ct, look.current);
    const aspect = size.width / size.height;
    const zf = aspect < 0.9 ? 1 + (0.9 - aspect) * 1.9 : 1;
    camera.position.copy(look.current).add(tmpP.current.sub(look.current).multiplyScalar(zf));
    camera.position.x += Math.sin(st.pointer.x * 0.6) * 0.5; // tiny pointer parallax: the one parallax layer on the page
    camera.position.y += st.pointer.y * 0.18;
    if (aspect < 0.9) look.current.y -= 4.4 * (1 - smooth(0.06, 0.2, p)); // portrait: lift the scene clear of the caption + tiles at beat 0
    camera.lookAt(look.current);
    camera.fov = aspect < 0.9 ? 40 : 34;
    camera.updateProjectionMatrix();
    if (caRef.current) caRef.current.offset.set(0.0016 * s.impact, 0.0016 * s.impact);
  });
  return null;
}

function Lights() {
  return (
    <>
      <Environment resolution={256} frames={1} background={false}>
        <color attach="background" args={["#02040a"]} />
        <Lightformer form="rect" intensity={2.6} color="#cfe1ff" position={[0, 7, 4]} scale={[24, 2, 1]} rotation-x={Math.PI / 2.2} />
        <Lightformer form="rect" intensity={1.2} color="#dfe8f5" position={[-12, 2, 6]} scale={[2, 8, 1]} rotation-y={Math.PI / 3} />
        <Lightformer form="rect" intensity={1.6} color="#dfe8f5" position={[14, 3, 5]} scale={[2, 8, 1]} rotation-y={-Math.PI / 3} />
        <Lightformer form="ring" intensity={1.2} color="#ffffff" position={[0, 2, -9]} scale={6} />
      </Environment>
      <directionalLight position={[-6, 9, 8]} intensity={0.9} color="#bcd4ff" />
    </>
  );
}

function VaultLight({ S }) {
  const l = useRef();
  useFrame(() => { if (l.current) l.current.intensity = S.current.vault * 220; });
  return <pointLight ref={l} position={[XV - 0.5, 0.2, 2.8]} color="#ff2a1a" distance={16} decay={2} intensity={0} />;
}

function World({ prog, plan, caRef, quality, onReady }) {
  const S = useRef({ front: plan.xo - 1.8, plant: 0, infect: [0, 0, 0, 0], echo: [0, 0, 0, 0], vault: 0, gate: 0, shatter: 0, seal: 0, card: 0, impact: 0, off: true });
  const live = (i, s) => {
    const per = (s.off ? plan.U : plan.D).per[i];
    if (!per) return "";
    if (s.off) {
      if (s.infect[i] > 0.6 && per.acted) return `ACTED ON ${plan.U.valStr}`;
      if (s.infect[i] > 0.25 && per.repeated) return `REPEATS ${plan.U.valStr}`;
      return "";
    }
    if (per.blocked && s.infect[i] > 0.5 && s.gate > 0.5) return "BLOCKED";
    if (per.blocked && s.infect[i] > 0.5) return `ASKS TO ACT ON ${plan.D.valStr}`;
    if (i > plan.bi && s.echo[i] > 0.3 && per.repeated) return `ONLY REPEATS ${plan.D.valStr}`;
    return "";
  };
  // Warm every material (including objects hidden until a later beat) so no shader compiles mid-scroll.
  const { gl: glr, scene: scn, camera: cam } = useThree();
  useEffect(() => {
    const t = setTimeout(() => {
      const hidden = [];
      scn.traverse((o) => { if (o.visible === false) { hidden.push(o); o.visible = true; } });
      try { glr.compile(scn, cam); } catch { /* ignore */ }
      hidden.forEach((o) => { o.visible = false; });
    }, 400);
    return () => clearTimeout(t);
  }, [glr, scn, cam]);
  useEffect(() => { onReady?.(); }, [onReady]);
  const n = quality >= 2 ? 4200 : quality === 1 ? 2800 : 1500;
  return (
    <>
      <Rig prog={prog} plan={plan} S={S} caRef={caRef} />
      <color attach="background" args={["#04060b"]} />
      <fog attach="fog" args={["#04060b", 26, 62]} />
      <Lights />
      <Floor />
      {XS.map((x, i) => (<Chamber key={i} x={x} i={i} S={S} name={plan.U.agents[i].toUpperCase()} live={live} />))}
      <Conduit S={S} plan={plan} count={n} />
      {XS.map((x, i) => (<Iris key={i} x={x + GX} r={0.62} S={S} color={GOLD} closedKey={i === plan.bi ? "gate" : null} />))}
      <Iris x={XV} r={1.45} blades={10} S={S} color={GOLD} flareKey="vault" big />
      <VaultLight S={S} />
      <Lbl position={[XV, 2.35, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
        <div className="ch-label vault"><span className="n">END</span><b>IRREVERSIBLE</b><em>{plan.U.info?.sinks && Object.keys(plan.U.info.sinks).length ? "point of no return" : ""}</em></div>
      </Lbl>
      <FalseToken S={S} plan={plan} count={quality >= 2 ? 1800 : 900} />
      <SealBlock S={S} plan={plan} label={plan.D.root.slice(0, 8) + "…"} />
    </>
  );
}

export default function RelayScene({ prog, plan, running, onReady, lowEnd }) {
  const [q, setQ] = useState(lowEnd ? 1 : 2);
  const caRef = useRef();
  const dpr = q >= 2 ? [1, +(QS.match(/dpr=([\d.]+)/)?.[1] || 1.15)] : q === 1 ? [1, 1.25] : [0.75, 1];
  return (
    <Canvas
      frameloop={running ? "always" : "never"}
      dpr={dpr}
      camera={{ fov: 34, near: 0.1, far: 140, position: [2, 2.7, 20.5] }}
      gl={{ antialias: false, powerPreference: "high-performance", alpha: false, stencil: false }}
      aria-hidden="true"
    >
      <PerformanceMonitor onDecline={() => setQ((x) => Math.max(0, x - 1))} flipflops={3} />
      <World prog={prog} plan={plan} caRef={caRef} quality={q} onReady={onReady} />
      {!NOPOST && <EffectComposer multisampling={0} disableNormalPass>
        <Bloom mipmapBlur levels={LV} luminanceThreshold={1.0} luminanceSmoothing={0.15} intensity={0.6} radius={0.7} />
        {!NOCA && <ChromaticAberration ref={caRef} offset={[0, 0]} radialModulation={false} modulationOffset={0} />}
        <Vignette eskil={false} offset={0.28} darkness={0.85} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      </EffectComposer>}
    </Canvas>
  );
}

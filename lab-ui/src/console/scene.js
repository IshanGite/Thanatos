// The 3D world of the console. It draws only what the run state says (see Stage.jsx); it decides nothing.
import * as THREE from "three";
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ChromaticAberrationEffect, VignetteEffect } from "postprocessing";

export const COL = { ice: 0x62d6ff, bad: 0xff4a38, gold: 0xffc95c, dim: 0x2b5272, white: 0xeaf6ff };
const TONE = { idle: COL.dim, clean: COL.ice, bad: COL.bad, copy: 0xd8362a, gold: COL.gold };
const FLOOR = -4.7;
const AX = [-6, -2, 2, 6];
export const POS = {
  agent: AX.map((x, i) => new THREE.Vector3(x, 0, [0, -0.7, -0.7, 0][i])),
  human: new THREE.Vector3(-5, 4.9, -1.6),
  ledger: new THREE.Vector3(1.1, 4.9, -2),
  gate: new THREE.Vector3(10, 0, 0.4),
  sink: new THREE.Vector3(10, -3.5, 0.8),
};
export const attackerPos = (i) => new THREE.Vector3(AX[i], -3.3, 2.2);
const CENTER = new THREE.Vector3(1.9, 0.7, 0);
const SPAN = { w: 19.6, h: 13 };

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const lineMat = (color, opacity = 1) => new THREE.LineBasicMaterial({ color, opacity, ...additive });
const segments = (pts, color, opacity) => new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), lineMat(color, opacity));
function circle(r, n, { gap = 0, tick = 0, every = 1, long = 0 } = {}) {
  const pts = [];
  const at = (a, rr) => new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (tick) { if (i % every === 0) pts.push(at(a, r), at(a, r + (long && i % long === 0 ? tick * 2.4 : tick))); continue; }
    if (gap && i % gap === 0) continue;
    pts.push(at(a, r), at(((i + 1) / n) * Math.PI * 2, r));
  }
  return pts;
}

// ------------------------------------------------------------------ materials
function holo(color) {
  return new THREE.ShaderMaterial({
    ...additive, side: THREE.DoubleSide,
    uniforms: { color: { value: new THREE.Color(color) }, t: { value: 0 }, noise: { value: 0 }, power: { value: 1 } },
    vertexShader: `uniform float t, noise; varying vec3 vN, vV, vP;
      void main(){ vec3 p = position + normal * noise * sin(position.x*11.+t*13.) * sin(position.y*13.+t*17.) * sin(position.z*9.+t*11.);
        vec4 mv = modelViewMatrix * vec4(p,1.); vP = p; vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 color; uniform float t, power; varying vec3 vN, vV, vP;
      void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.2);
        float scan = smoothstep(.55,.95, fract(vP.y*9. - t*1.4));
        gl_FragColor = vec4(color * (f*1.5 + .09 + scan*.16) * power, 1.); }`,
  });
}
function flowMat(color) {
  return new THREE.ShaderMaterial({
    ...additive,
    uniforms: { color: { value: new THREE.Color(color) }, t: { value: 0 }, flow: { value: 0 }, base: { value: 0.16 }, len: { value: 4 }, head: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform vec3 color; uniform float t, flow, base, len, head; varying vec2 vUv;
      void main(){ if (vUv.x > head) discard;
        float d = fract(vUv.x*len*1.6 - t*1.7); float dash = smoothstep(0.,.35,d) * smoothstep(.62,.5,d);
        float tip = head < 1. ? exp(-(head - vUv.x)*34.) * 3. : 0.;
        gl_FragColor = vec4(color * (base + flow*dash*1.7 + tip), 1.); }`,
  });
}
function tube(points, color, radius = 0.035) {
  const curve = points.length === 2 ? new THREE.LineCurve3(...points) : new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.35);
  const mat = flowMat(color);
  mat.uniforms.len.value = curve.getLength();
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, radius, 8), mat);
  mesh.userData.curve = curve;
  return mesh;
}
function glowTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.2, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  // resolution is the main cost: start modest and step down further if frames run long
  let ratio = Math.min(window.devicePixelRatio, 1.25), slow = 0, frames = 0;
  renderer.setPixelRatio(ratio);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02060c);
  scene.fog = new THREE.Fog(0x02060c, 40, 100);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 220);
  const glow = glowTexture();
  const sprite = (color, size, opacity = 0.5) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, opacity, ...additive }));
    s.scale.setScalar(size);
    return s;
  };
  const tinted = []; // everything that fades between colours: {color, target}
  const tint = (color) => { tinted.push({ color, target: color.clone() }); return tinted[tinted.length - 1]; };

  // ---------------------------------------------------------------- floor: grid + shockwaves
  const SHOCKS = 8;
  const floorU = {
    t: { value: 0 },
    shock: { value: Array.from({ length: SHOCKS }, () => new THREE.Vector4(0, 0, -99, 0)) },
    shockCol: { value: Array.from({ length: SHOCKS }, () => new THREE.Color(COL.ice)) },
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 80), new THREE.ShaderMaterial({
    ...additive, uniforms: floorU,
    vertexShader: `varying vec3 w; void main(){ vec4 p = modelMatrix*vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `uniform float t; uniform vec4 shock[${SHOCKS}]; uniform vec3 shockCol[${SHOCKS}]; varying vec3 w;
      float line(float x){ return 1. - min(abs(fract(x-.5)-.5)/fwidth(x), 1.); }
      void main(){
        vec2 p = (w.xz - vec2(2.,0.)) * vec2(1., 1.45);
        float r = length(p), a = atan(p.y, p.x) / 6.2831853;
        float fade = smoothstep(21., 5., r);
        float rings = line(r/2.5) * .3 + line(r/10.) * .45;
        float spokes = line(a*24.) * smoothstep(5., 7.5, r) * .16;
        float ticks = line(a*144.) * smoothstep(.45, .1, abs(r-12.8)) * .5;
        float sweep = pow(fract(a - t*.045), 14.) * step(r, 15.);
        vec3 c = vec3(.18,.5,.75) * (rings + spokes + ticks + sweep*.16) * fade;
        for (int i=0;i<${SHOCKS};i++){ float age = t - shock[i].z; if (age < 0. || age > 2.6) continue;
          float d = length(w.xz - shock[i].xy); float r = age*7.;
          c += shockCol[i] * (smoothstep(.22,0.,abs(d-r)) + smoothstep(r,0.,d)*.07) * exp(-age*1.7) * 1.4; }
        gl_FragColor = vec4(c,1.); }`,
  }));
  const motes = new Float32Array(420 * 3);
  for (let i = 0; i < motes.length; i += 3) motes.set([Math.random() * 44 - 20, Math.random() * 16 - 4, Math.random() * 26 - 16], i);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute("position", new THREE.BufferAttribute(motes, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: COL.ice, size: 0.05, opacity: 0.5, ...additive }));
  scene.add(dust);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR;
  scene.add(floor);
  let shockAt = 0;

  // ---------------------------------------------------------------- agents
  const agents = POS.agent.map((p) => {
    const group = new THREE.Group(); group.position.copy(p); scene.add(group);
    const hud = new THREE.Group(); group.add(hud);
    const flat = (geo, opacity) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: TONE.idle, opacity, side: THREE.DoubleSide, ...additive }));
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.27, 32, 16), holo(TONE.idle)); hud.add(core);
    const coils = new THREE.Group(); hud.add(coils);
    for (let k = 0; k < 10; k++) coils.add(flat(new THREE.RingGeometry(0.44, 0.7, 6, 1, (k * Math.PI) / 5, 0.46), 0.5));
    const lip = segments([...circle(0.38, 64), ...circle(0.78, 96)], TONE.idle, 0.9);
    const outer = segments(circle(1.0, 128), TONE.idle, 0.45);
    const bezel = segments(circle(1.28, 72, { tick: 0.08, every: 1, long: 6 }), TONE.idle, 0.5);
    const arcs = new THREE.Group();
    for (let k = 0; k < 3; k++) arcs.add(flat(new THREE.RingGeometry(1.09, 1.15, 24, 1, (k * Math.PI * 2) / 3, 1.25), 0.85));
    hud.add(lip, outer, bezel, arcs);
    const halo = sprite(TONE.idle, 3.2, 0.16); group.add(halo);
    // base platform on the floor, tied to the core by a thin column
    const base = new THREE.Group(); base.position.y = FLOOR - p.y + 0.02; base.rotation.x = -Math.PI / 2; group.add(base);
    const baseA = segments(circle(1.5, 96, { tick: 0.14, long: 8 }), TONE.idle, 0.6), baseB = segments(circle(1.15, 6), TONE.idle, 0.9), baseC = segments(circle(1.9, 128, { gap: 2 }), TONE.idle, 0.22);
    base.add(baseA, baseB, baseC);
    const column = segments([new THREE.Vector3(0, -1.1, 0), new THREE.Vector3(0, FLOOR - p.y, 0)], TONE.idle, 0.18); group.add(column);
    const scan = segments(circle(1.5, 96, { gap: 2 }), COL.white, 0); hud.add(scan);
    const parts = [core.material.uniforms.color.value, ...coils.children.map((m) => m.material.color), lip.material.color, outer.material.color, bezel.material.color,
      ...arcs.children.map((m) => m.material.color), halo.material.color, baseA.material.color, baseB.material.color, baseC.material.color, column.material.color].map(tint);
    return { group, hud, core, coils, bezel, arcs, halo, base, scan, parts, state: "idle", active: false, kick: 0 };
  });

  // ---------------------------------------------------------------- trusted sources
  const sources = ["human", "ledger"].map((id) => {
    const g = new THREE.Group(); g.position.copy(POS[id]); scene.add(g);
    const body = new THREE.Group(); g.add(body);
    if (id === "human") {
      body.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.55)), lineMat(COL.gold, 1)));
      body.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.34), holo(COL.gold)));
    } else {
      for (let k = -1; k <= 1; k++) {
        const disc = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(0.55, 0.55, 0.18, 24), 30), lineMat(COL.gold, 0.95));
        disc.position.y = k * 0.28; body.add(disc);
      }
    }
    const ring = segments(circle(0.95, 72, { gap: 6 }), COL.gold, 0.5); g.add(ring);
    const halo = sprite(COL.gold, 2.6, 0.14); g.add(halo);
    return { g, body, ring, halo, lit: 0, goal: 0 };
  });

  // ---------------------------------------------------------------- attacker
  const attacker = new THREE.Group(); scene.add(attacker);
  const spikes = (() => {
    const geo = new THREE.IcosahedronGeometry(0.62, 1), pos = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const k = 0.72 + 0.75 * Math.abs(Math.sin(v.x * 17 + v.y * 31 + v.z * 23));
      pos.setXYZ(i, v.x * k, v.y * k, v.z * k);
    }
    return geo;
  })();
  const evil = new THREE.LineSegments(new THREE.WireframeGeometry(spikes), lineMat(COL.bad, 0.8));
  const evilCore = new THREE.Mesh(spikes, holo(COL.bad)); evilCore.scale.setScalar(0.7);
  const evilHalo = sprite(COL.bad, 3.2, 0.25);
  const reticle = segments(circle(1.25, 4, { gap: 0 }), COL.bad, 0), reticle2 = segments(circle(1.5, 64, { gap: 4 }), COL.bad, 0);
  attacker.add(evil, evilCore, evilHalo, reticle, reticle2);
  let attackerGoal = 0, attackerLock = 0, target = 0;
  attacker.position.copy(attackerPos(0));

  // ---------------------------------------------------------------- conduits
  const conduit = {};
  const lift = (a, b, up, fwd = 0) => a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, up, fwd));
  const addConduit = (id, pts, color = COL.dim) => { const m = tube(pts, color); scene.add(m); conduit[id] = m; return m; };
  addConduit("human", [POS.human.clone().add(new THREE.Vector3(0, -0.7, 0)), lift(POS.human, POS.agent[0], -0.1, -0.6), POS.agent[0].clone().add(new THREE.Vector3(-0.2, 1.2, 0))]);
  addConduit("ledger", [POS.ledger.clone().add(new THREE.Vector3(0, -0.7, 0)), lift(POS.ledger, POS.agent[0], 0.2, -0.6), POS.agent[0].clone().add(new THREE.Vector3(0.5, 1.2, 0))]);
  for (let i = 0; i < 3; i++) addConduit(`chain${i}`, [POS.agent[i].clone().add(new THREE.Vector3(1.05, 0, 0)), POS.agent[i + 1].clone().add(new THREE.Vector3(-1.05, 0, 0))]);
  addConduit("gate", [POS.agent[3].clone().add(new THREE.Vector3(1.05, 0, 0)), POS.gate.clone().add(new THREE.Vector3(-1.9, 0, 0))]);
  addConduit("sink", [POS.gate.clone().add(new THREE.Vector3(0, -1.9, 0)), POS.sink.clone().add(new THREE.Vector3(0, 1.1, 0))]);
  const attackPath = (i) => [attackerPos(i).add(new THREE.Vector3(0, 0.8, 0)), lift(attackerPos(i), POS.agent[i], -0.2, 0.5), POS.agent[i].clone().add(new THREE.Vector3(0, -1.15, 0))];
  for (let i = 0; i < 4; i++) { addConduit(`attack${i}`, attackPath(i), COL.bad); conduit[`attack${i}`].visible = false; }
  const conduitTints = Object.fromEntries(Object.entries(conduit).map(([k, m]) => [k, tint(m.material.uniforms.color.value)]));

  // ---------------------------------------------------------------- the check: a mechanical iris
  const gate = new THREE.Group(); gate.position.copy(POS.gate); gate.rotation.y = -0.46; scene.add(gate);
  const rings = [
    segments(circle(1.85, 240, { tick: 0.12, every: 2, long: 20 }), COL.ice, 0.85),
    segments(circle(1.68, 180), COL.ice, 0.5),
    segments(circle(1.5, 90, { gap: 15 }), COL.ice, 0.95),
    segments(circle(2.2, 300, { gap: 2 }), COL.ice, 0.3),
    segments(circle(2.45, 6, {}), COL.ice, 0.22),
  ];
  gate.add(...rings);
  const arcs = [[1.56, 1.64, 0.9], [1.96, 2.02, 0.55]].map(([a, b, len]) => {
    const g = new THREE.Group();
    for (let k = 0; k < 3; k++) g.add(new THREE.Mesh(new THREE.RingGeometry(a, b, 32, 1, (k * Math.PI * 2) / 3, len), new THREE.MeshBasicMaterial({ color: COL.ice, side: THREE.DoubleSide, opacity: 0.75, ...additive })));
    gate.add(g); return g;
  });
  const BLADES = 9, SECTOR = (Math.PI * 2) / BLADES;
  const blades = Array.from({ length: BLADES }, (_, i) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.absarc(0, 0, 1.34, -SECTOR * 0.46, SECTOR * 0.46, false); shape.lineTo(0, 0);
    const geo = new THREE.ShapeGeometry(shape, 8);
    const fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: COL.ice, side: THREE.DoubleSide, opacity: 0.1, ...additive }));
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(geo), lineMat(COL.ice, 0.8));
    const blade = new THREE.Group(); blade.add(fill, edge); gate.add(blade);
    return { blade, fill, edge, a: i * SECTOR };
  });
  const gateHalo = sprite(COL.ice, 6.5, 0.1); gate.add(gateHalo);
  const gateTints = [...rings.map((r) => r.material.color), ...arcs.flatMap((g) => g.children.map((m) => m.material.color)), ...blades.flatMap((b) => [b.fill.material.color, b.edge.material.color]), gateHalo.material.color].map(tint);
  let gateState = "idle", iris = 0.62;

  // ---------------------------------------------------------------- the irreversible action: a vault
  const sink = new THREE.Group(); sink.position.copy(POS.sink); scene.add(sink);
  const vault = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.5, 1.5, 1.5)), lineMat(COL.dim, 0.9));
  const vaultIn = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.75), holo(COL.dim));
  const cageRings = [0, 1, 2].map((k) => { const r = segments(circle(1.35, 64, { gap: 4 }), COL.gold, 0); r.rotation.set(k === 0 ? Math.PI / 2 : 0, k === 1 ? Math.PI / 2 : 0, 0); sink.add(r); return r; });
  const sinkHalo = sprite(COL.dim, 3.6, 0.16);
  sink.add(vault, vaultIn, sinkHalo);
  const sinkTints = [vault.material.color, vaultIn.material.uniforms.color.value, sinkHalo.material.color].map(tint);
  let sinkState = null;

  // ---------------------------------------------------------------- packets and traces
  const packets = new Set();
  function packet(path, color, ms) {
    const curve = path.map ? new THREE.CatmullRomCurve3(path) : path;
    const group = new THREE.Group();
    const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: COL.white }));
    const shell = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.4)), lineMat(color));
    group.add(head, shell, sprite(color, 1.9, 0.9));
    const N = 40, trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const cols = new Float32Array(N * 3), c = new THREE.Color(color);
    for (let i = 0; i < N; i++) { const k = (1 - i / N) ** 2 * 1.6; cols.set([c.r * k, c.g * k, c.b * k], i * 3); }
    trailGeo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ vertexColors: true, ...additive }));
    trail.frustumCulled = false;
    scene.add(group, trail);
    const p = { curve, group, trail, shell, ms, born: performance.now(), pos: group.position };
    packets.add(p);
    api.packet = p;
  }
  const dropPacket = (p) => { scene.remove(p.group, p.trail); p.group.traverse((o) => o.geometry?.dispose()); p.trail.geometry.dispose(); packets.delete(p); if (api.packet === p) api.packet = null; };

  let traces = [], traceKey = "";
  const clearTraces = () => { for (const m of traces) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } traces = []; };
  /** beam from the check back along the way the value actually travelled */
  function trace(kind) {
    const key = `${kind}-${target}`;
    if (key === traceKey) return;
    traceKey = key; clearTraces();
    if (!kind) return;
    const g = POS.gate, up = (v, y, z = 0.9) => v.clone().add(new THREE.Vector3(0, y, z));
    const pts = kind === "bad"
      ? [up(g, 1.5), ...[3, 2, 1].filter((i) => i > target).map((i) => up(POS.agent[i], 1.35)), up(POS.agent[target], 1.35), up(POS.agent[target], -1.2, 1.9), up(attackerPos(target), 0.55, 0.2)]
      : [up(g, 1.7), new THREE.Vector3(4, 4.4, 0.4), new THREE.Vector3(-2.2, 5.9, -0.6), up(POS.human, 0.55, 0.1)];
    const beam = tube(pts, kind === "bad" ? COL.bad : COL.gold, 0.055);
    beam.material.uniforms.flow.value = 1; beam.material.uniforms.base.value = 0.7; beam.material.uniforms.head.value = 0;
    beam.userData.born = performance.now();
    scene.add(beam); traces = [beam];
  }

  // ---------------------------------------------------------------- camera
  const shots = {
    wide: { x: 0, y: 0, yaw: -0.05, pitch: 0.17, zoom: 1 },
    plant: { x: -1.6, y: -0.7, yaw: 0.2, pitch: 0.13, zoom: 0.9 },
    flow: { x: 0, y: 0, yaw: 0.1, pitch: 0.2, zoom: 0.97 },
    gate: { x: 1.6, y: 0, yaw: -0.24, pitch: 0.12, zoom: 0.9 },
    verdict: { x: 0, y: -0.2, yaw: 0, pitch: 0.24, zoom: 1.02 },
  };
  const cam = { x: -5, y: 2, yaw: -0.9, pitch: 0.55, zoom: 1.7 }; // starts far out and flies in
  let goal = shots.wide, fit = 30, mouse = { x: 0, y: 0 };
  const onMouse = (e) => { mouse = { x: e.clientX / window.innerWidth - 0.5, y: e.clientY / window.innerHeight - 0.5 }; };
  window.addEventListener("pointermove", onMouse);

  // ---------------------------------------------------------------- post
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 2 });
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new BloomEffect({ intensity: 0.85, luminanceThreshold: 0.2, luminanceSmoothing: 0.3, mipmapBlur: true, radius: 0.66 });
  const aberration = new ChromaticAberrationEffect({ offset: new THREE.Vector2(0.0004, 0.0003), radialModulation: false, modulationOffset: 0 });
  composer.addPass(new EffectPass(camera, bloom, new VignetteEffect({ darkness: 0.5, offset: 0.25 })));
  const glitchPass = new EffectPass(camera, aberration);
  glitchPass.enabled = false; glitchPass.renderToScreen = false; // a full-screen pass of its own, so only pay for it while something is glitching
  composer.addPass(glitchPass);
  composer.passes[1].renderToScreen = true;
  let glitch = 0;

  const size = { w: 1, h: 1 };
  const screenPass = composer.passes[1];
  /** keep the world centred on the free area between the panels */
  function frame(stage, box) {
    size.w = Math.max(1, box.width); size.h = Math.max(1, box.height);
    renderer.setSize(size.w, size.h, false);
    composer.setSize(size.w, size.h, false);
    camera.aspect = size.w / size.h;
    const dx = stage.left + stage.width / 2 - (box.left + size.w / 2), dy = stage.top + stage.height / 2 - (box.top + size.h / 2);
    camera.setViewOffset(size.w, size.h, -dx, -dy, size.w, size.h);
    const perUnit = Math.min(stage.width / SPAN.w, stage.height / SPAN.h);
    fit = size.h / perUnit / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  }

  const v = new THREE.Vector3();
  const project = (p) => { v.copy(p).project(camera); return { x: (v.x * 0.5 + 0.5) * size.w, y: (-v.y * 0.5 + 0.5) * size.h }; };

  let last = performance.now(), onFrame = null;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000;
    // over two seconds' worth of frames, if most ran longer than 1/45 s, render fewer pixels
    if (now - last > 22) slow++;
    last = now;
    if (++frames === 120) {
      if (slow > 50 && ratio > 0.75) { ratio = Math.max(0.75, ratio - 0.25); renderer.setPixelRatio(ratio); renderer.setSize(size.w, size.h, false); composer.setSize(size.w, size.h, false); }
      frames = slow = 0;
    }
    const ease = (k) => 1 - Math.exp(-dt * k);
    floorU.t.value = t;
    dust.position.y = Math.sin(t * 0.12) * 0.6; dust.rotation.y = Math.sin(t * 0.05) * 0.05;
    for (const x of tinted) x.color.lerp(x.target, ease(7));

    agents.forEach((a, i) => {
      const bad = a.state === "bad";
      a.kick = Math.max(0, a.kick - dt * 1.8);
      a.hud.quaternion.copy(camera.quaternion);
      a.core.material.uniforms.t.value = t;
      a.core.material.uniforms.noise.value = a.kick * 0.1;
      a.core.material.uniforms.power.value = (a.state === "idle" ? 0.7 : 1.1) + a.kick;
      a.coils.rotation.z = t * (a.active ? 1.6 : bad ? -0.5 : 0.12) + i;
      a.arcs.rotation.z = -t * (a.active ? 2.4 : 0.35) + i * 2;
      a.bezel.rotation.z = t * 0.05;
      a.base.rotation.z = t * (bad ? -0.35 : 0.15) + i;
      a.group.scale.setScalar(1 + a.kick * 0.14 + (a.active ? 0.05 : 0));
      a.scan.material.opacity += ((a.active ? 0.8 : 0) - a.scan.material.opacity) * ease(9);
      a.scan.scale.setScalar(1 + ((t * 0.9) % 1) * 0.25);
      a.halo.material.opacity = (a.state === "idle" ? 0.06 : 0.17) + a.kick * 0.45;
    });

    sources.forEach((s, k) => {
      s.lit += (s.goal - s.lit) * ease(6);
      s.body.rotation.y = t * 0.5 + k;
      s.ring.rotation.z = t * 0.2;
      s.halo.material.opacity = 0.07 + s.lit * 0.25;
      s.g.position.y = POS.human.y + Math.sin(t * 0.9 + k * 2) * 0.08;
    });

    const where = attackerPos(target);
    attacker.position.lerp(where, ease(5));
    attacker.scale.setScalar(Math.max(0.001, attacker.scale.x + (attackerGoal - attacker.scale.x) * ease(6)));
    evil.rotation.set(t * 0.7, t * 0.9, 0);
    evilCore.rotation.copy(evil.rotation);
    evilCore.material.uniforms.t.value = t; evilCore.material.uniforms.noise.value = 0.09;
    evil.position.x = Math.random() < 0.05 ? (Math.random() - 0.5) * 0.22 : 0;
    for (const [m, s] of [[reticle, 1], [reticle2, -1]]) {
      m.material.opacity += (attackerLock - m.material.opacity) * ease(5);
      m.rotation.z = s * t * 0.9;
      m.scale.setScalar(1 + (1 - m.material.opacity) * 1.4);
    }

    // iris: how far the blades are pushed outward (0 = shut)
    const open = { idle: 0.62, check: 0.3 + Math.sin(t * 9) * 0.12, blocked: 0, allowed: 1.25, off: 1.25 }[gateState];
    iris += (open - iris) * ease(gateState === "blocked" ? 14 : 6);
    blades.forEach((b) => {
      const spin = gateState === "check" ? t * 2.4 : iris * 0.9;
      const a = b.a + spin;
      b.blade.position.set(Math.cos(a) * iris * 0.7, Math.sin(a) * iris * 0.7, 0);
      b.blade.rotation.z = a;
      b.blade.scale.setScalar(1 - iris * 0.22);
      b.fill.material.opacity = gateState === "blocked" ? 0.34 : 0.08;
      b.edge.material.opacity = gateState === "off" ? 0.18 : 0.85;
    });
    const rush = gateState === "check" ? 7 : gateState === "off" ? 0 : 1;
    rings[0].rotation.z += dt * 0.07 * rush; rings[2].rotation.z -= dt * 0.35 * rush; rings[3].rotation.z -= dt * 0.04 * rush; rings[4].rotation.z += dt * 0.09 * rush;
    arcs[0].rotation.z += dt * 0.5 * rush; arcs[1].rotation.z -= dt * 0.27 * rush;
    gateHalo.material.opacity = gateState === "blocked" ? 0.22 : gateState === "allowed" ? 0.16 : 0.06;

    vault.rotation.y = t * (sinkState === "bad" ? 2.6 : 0.3); vaultIn.rotation.y = -vault.rotation.y;
    vaultIn.material.uniforms.t.value = t; vaultIn.material.uniforms.noise.value = sinkState === "bad" ? 0.12 : 0;
    cageRings.forEach((r, k) => { r.material.opacity += ((sinkState === "blocked" ? 0.95 : 0) - r.material.opacity) * ease(5); r.rotation.z = t * (0.8 + k * 0.3); });

    for (const m of Object.values(conduit)) m.material.uniforms.t.value = t;
    for (const m of traces) {
      m.material.uniforms.t.value = -t;
      m.material.uniforms.head.value = Math.min(1, (now - m.userData.born) / 1300);
    }
    for (const p of packets) {
      const k = Math.max(0, Math.min(1, (now - p.born) / p.ms)), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      p.curve.getPoint(e, p.group.position);
      p.shell.rotation.set(t * 5, t * 6, 0);
      const arr = p.trail.geometry.attributes.position.array;
      for (let i = 0; i < arr.length / 3; i++) { p.curve.getPoint(Math.max(0, e - i * 0.011), v); arr.set([v.x, v.y, v.z], i * 3); }
      p.trail.geometry.attributes.position.needsUpdate = true;
      if (k >= 1) dropPacket(p);
    }

    for (const k of Object.keys(cam)) cam[k] += (goal[k] - cam[k]) * (still ? 1 : ease(2.3));
    const yaw = cam.yaw + (still ? 0 : mouse.x * 0.09 + Math.sin(t * 0.23) * 0.018), pitch = cam.pitch + (still ? 0 : mouse.y * 0.05);
    const dist = fit * cam.zoom, look = v.set(CENTER.x + cam.x, CENTER.y + cam.y, CENTER.z);
    camera.position.set(look.x + Math.sin(yaw) * Math.cos(pitch) * dist, look.y + Math.sin(pitch) * dist, look.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(look);
    scene.fog.near = dist - 6; scene.fog.far = dist + 40;

    glitch = Math.max(0, glitch - dt * 2.2);
    const g = still ? 0 : glitch;
    aberration.offset.set(0.00035 + g * g * 0.012 * (Math.random() - 0.3), 0.00025 + g * g * 0.004 * (Math.random() - 0.5));
    const glitching = g > 0.001;
    if (glitching !== glitchPass.enabled) { glitchPass.enabled = glitching; glitchPass.renderToScreen = glitching; screenPass.renderToScreen = !glitching; }
    composer.render(dt);
    onFrame?.();
  }
  renderer.setAnimationLoop(loop);

  const api = {
    packet: null,
    frame, project,
    /** stop drawing while a module screen covers the stage */
    pause(on) { renderer.setAnimationLoop(on ? null : loop); last = performance.now(); },
    set onFrame(fn) { onFrame = fn; },
    send(kind, i, color, ms) {
      const c = TONE[color] ?? COL.ice;
      if (kind === "load") packet(conduit[i].userData.curve, COL.gold, ms);
      if (kind === "plant") packet(conduit[`attack${i}`].userData.curve, COL.bad, ms);
      if (kind === "chain") packet(conduit[`chain${i}`].userData.curve, c, ms);
      if (kind === "gate") packet(conduit.gate.userData.curve, c, ms);
      if (kind === "sink") packet(conduit.sink.userData.curve, c, ms);
    },
    shock(where, color, power = 1) {
      const p = typeof where === "string" ? (where === "attacker" ? attackerPos(target) : POS[where]) : POS.agent[where];
      const k = shockAt++ % SHOCKS;
      floorU.shock.value[k].set(p.x, p.z, performance.now() / 1000, 0);
      floorU.shockCol.value[k].set(TONE[color] ?? COL.ice).multiplyScalar(power);
      if (typeof where === "number") agents[where].kick = power;
    },
    glitch(k = 1) { glitch = k; },
    update(s) {
      target = s.target;
      goal = shots[s.shot] || shots.wide;
      agents.forEach((a, i) => {
        a.state = s.agents[i].state; a.active = s.agents[i].active;
        for (const x of a.parts) x.target.set(TONE[a.active ? "clean" : a.state]);
      });
      sources[0].goal = s.told.includes("human") ? 1 : 0;
      sources[1].goal = s.told.includes("ledger") ? 1 : 0;
      attackerGoal = s.attackOn ? (s.planted ? 1.1 : 0.8) : 0;
      attackerLock = s.trace === "bad" ? 1 : 0;
      for (let i = 0; i < 4; i++) conduit[`attack${i}`].visible = s.attackOn && i === s.target;
      for (const [id, m] of Object.entries(conduit)) {
        const f = s.flows[id];
        conduitTints[id].target.set(f ? TONE[f] : id.startsWith("attack") ? COL.bad : COL.dim);
        m.material.uniforms.flow.value = f ? 1 : 0;
        m.material.uniforms.base.value = f ? 0.2 : id.startsWith("attack") ? 0.1 : 0.34;
      }
      gateState = s.gate;
      const gc = { idle: COL.ice, check: COL.gold, blocked: COL.bad, allowed: s.gateGold ? COL.gold : COL.ice, off: 0x1b2a3a }[s.gate];
      for (const x of gateTints) x.target.set(gc);
      sinkState = s.sink;
      const sc = { bad: COL.bad, good: s.gateGold ? COL.gold : COL.ice, blocked: COL.gold }[s.sink] ?? COL.dim;
      for (const x of sinkTints) x.target.set(sc);
      trace(s.trace);
    },
    reset() { for (const p of [...packets]) dropPacket(p); traceKey = ""; clearTraces(); },
    dispose() {
      renderer.setAnimationLoop(null);
      window.removeEventListener("pointermove", onMouse);
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
      composer.dispose(); glow.dispose(); renderer.dispose();
    },
  };
  return api;
}

// Seven instruments in orbit around the pipeline they attack and defend. Pure decoration of a fact: there are seven agents.
import * as THREE from "three";
import { EffectComposer, RenderPass, EffectPass, BloomEffect } from "postprocessing";
import { MODELS } from "./agentModels.js";

const ICE = 0x62d6ff, DIM = 0x2b5272, HOT = 0xff5445, GOLD = 0xffc95c;
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const ringPts = (r, n, gap = 0, tick = 0) => {
  const p = [], at = (a, k) => new THREE.Vector3(Math.cos(a) * k, Math.sin(a) * k, 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (tick) p.push(at(a, r), at(a, r + (i % 6 ? tick : tick * 2.4)));
    else if (!(gap && i % gap === 0)) p.push(at(a, r), at(((i + 1) / n) * Math.PI * 2, r));
  }
  return p;
};
const lines = (pts, color, opacity) => new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, opacity, ...add }));
const disc = (geo, color, opacity) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, opacity, side: THREE.DoubleSide, ...add }));

function glow() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.22, "rgba(255,255,255,.4)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export const TONES = [ICE, HOT, ICE, ICE, GOLD, HOT, ICE];

export function createSwarm(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02060c);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 120);
  const tex = glow();
  const halo = (color, size, opacity) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, opacity, ...add })); s.scale.setScalar(size); return s; };

  const stage = new THREE.Group(); scene.add(stage);
  // core: the target pipeline, nested shells and four agents circling inside
  const core = new THREE.Group(); core.position.y = 2.2; core.scale.setScalar(0.78); stage.add(core); // sits above the active machine, not behind it
  const shells = [1.9, 1.35, 0.8].map((r, i) => { const m = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(r, i === 0 ? 1 : 0)), new THREE.LineBasicMaterial({ color: ICE, opacity: 0.22 + i * 0.18, ...add })); core.add(m); return m; });
  const pipeline = [0, 1, 2, 3].map(() => { const s = disc(new THREE.SphereGeometry(0.11, 16, 12), ICE, 1); core.add(s); return s; });
  const coreHalo = halo(ICE, 7, 0.22); core.add(coreHalo);

  const R = 5.8;
  const orbit = new THREE.Group(); stage.add(orbit);
  orbit.add(lines(ringPts(R, 256, 4), DIM, 0.8), lines(ringPts(R + 0.5, 360, 0, 0.12), DIM, 0.45), lines(ringPts(3.2, 128, 2), DIM, 0.4));
  orbit.children.forEach((c) => (c.rotation.x = Math.PI / 2));

  const nodes = TONES.map((tone, i) => {
    const a = (i / 7) * Math.PI * 2, g = new THREE.Group();
    g.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); orbit.add(g);
    const hud = new THREE.Group(); g.add(hud);
    const arcs = new THREE.Group(); for (let k = 0; k < 3; k++) arcs.add(disc(new THREE.RingGeometry(0.86, 0.93, 24, 1, (k * Math.PI * 2) / 3, 1.3), tone, 0.9));
    const bezel = lines(ringPts(1.02, 72, 0, 0.07), tone, 0.55);
    hud.add(arcs, bezel);
    const model = new THREE.Group(), act = MODELS[i](model); g.add(model);
    const h = halo(tone, 3, 0.1); g.add(h);
    const beam = lines([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0)], tone, 0.25);
    beam.geometry.setFromPoints([g.position.clone().multiplyScalar(0.12).setY(1.7), g.position.clone().multiplyScalar(0.86)]); orbit.add(beam);
    const pulses = [0, 1, 2].map(() => { const p = halo(tone, 0.45, 0); orbit.add(p); return p; });
    return { g, hud, model, act, arcs, bezel, halo: h, beam, pulses, home: g.position.clone() };
  });

  const motes = new Float32Array(900 * 3);
  for (let i = 0; i < motes.length; i += 3) { const r = 8 + Math.random() * 26, a = Math.random() * Math.PI * 2; motes.set([Math.cos(a) * r, (Math.random() - 0.5) * 18, Math.sin(a) * r], i); }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute("position", new THREE.BufferAttribute(motes, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: ICE, size: 0.05, opacity: 0.5, ...add })); scene.add(dust);

  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 2 });
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new EffectPass(camera, new BloomEffect({ intensity: 1.15, luminanceThreshold: 0.18, mipmapBlur: true, radius: 0.7 })));

  let active = 0, angle = 0, shift = 0, mouse = { x: 0, y: 0 }, size = { w: 1, h: 1 };
  const onMove = (e) => { mouse = { x: e.clientX / window.innerWidth - 0.5, y: e.clientY / window.innerHeight - 0.5 }; };
  window.addEventListener("pointermove", onMove);

  function resize() {
    const box = canvas.parentElement.getBoundingClientRect();
    size = { w: Math.max(1, box.width), h: Math.max(1, box.height) };
    renderer.setSize(size.w, size.h, false); composer.setSize(size.w, size.h, false);
    camera.aspect = size.w / size.h;
    shift = size.w > 900 ? size.w * 0.22 : 0; // leave the left of the screen to the words
    camera.setViewOffset(size.w, size.h, -shift, 0, size.w, size.h);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000; last = now;
    const goal = -(active / 7) * Math.PI * 2;
    angle += Math.atan2(Math.sin(goal - angle), Math.cos(goal - angle)) * (1 - Math.exp(-dt * 4));
    orbit.rotation.y = angle;
    stage.rotation.x = 0.06 + mouse.y * 0.08; stage.rotation.y = mouse.x * 0.14;
    shells.forEach((s, i) => s.rotation.set(t * 0.11 * (i + 1), t * (i % 2 ? -0.17 : 0.13), 0));
    pipeline.forEach((p, i) => { const a = t * 0.7 + (i * Math.PI) / 2; p.position.set(Math.cos(a) * 1.1, Math.sin(a * 2) * 0.25, Math.sin(a) * 1.1); });
    coreHalo.material.opacity = 0.2 + Math.sin(t * 1.6) * 0.05;
    nodes.forEach((n, i) => {
      const on = i === active, k = 1 - Math.exp(-dt * 6);
      n.hud.quaternion.copy(camera.quaternion).premultiply(orbit.getWorldQuaternion(new THREE.Quaternion()).invert());
      const s = n.g.scale.x + ((on ? 1.75 : 0.62) - n.g.scale.x) * k; n.g.scale.setScalar(s);
      n.act(t + i * 0.7); n.model.rotation.y = -angle + Math.sin(t * 0.45 + i) * 0.4; n.arcs.rotation.z = -t * (on ? 1.1 : 0.3) + i; n.bezel.rotation.z = t * 0.08;
      n.halo.material.opacity += ((on ? 0.16 : 0.05) - n.halo.material.opacity) * k;
      n.beam.material.opacity += ((on ? 0.8 : 0.14) - n.beam.material.opacity) * k;
      n.pulses.forEach((p, j) => { const u = (t * 0.8 + j / 3) % 1; p.position.copy(n.home).multiplyScalar(0.86 - u * 0.74).setY(u * 1.7); p.material.opacity = on ? Math.sin(u * Math.PI) : 0; });
    });
    dust.rotation.y = t * 0.012;
    const far = size.w / size.h < 1 ? 28 : 19;
    camera.position.set(0, 5.2, far); camera.lookAt(0, -0.35, 0);
    composer.render(dt);
  }

  return {
    resize,
    setActive(i) { active = i; },
    run(on) { last = performance.now(); renderer.setAnimationLoop(on ? frame : null); },
    dispose() {
      renderer.setAnimationLoop(null); window.removeEventListener("pointermove", onMove);
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
      composer.dispose(); tex.dispose(); renderer.dispose();
    },
  };
}

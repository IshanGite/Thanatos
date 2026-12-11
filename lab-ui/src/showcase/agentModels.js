// One small machine per agent, each acting out its job: a search graph, a poisoned page, a chain of sealed blocks,
// a family tree turning red, a balance, a double helix and a shield. All lines and points, so bloom does the lighting.
import * as THREE from "three";

const ICE = 0x62d6ff, HOT = 0xff5445, GOLD = 0xffc95c, DIM = 0x35668c;
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const seg = (pts, color, opacity = 0.8) => new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, opacity, ...add }));
const dot = (r, color, opacity = 1) => new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color, opacity, ...add }));
const at = (mesh, p) => (mesh.position.copy(p), mesh);
const loop = (n, r, cx = 0, cy = 0, z = 0, turn = 0) => {
  const out = [];
  for (let i = 0; i < n; i++) for (const k of [i, i + 1]) { const a = (k / n) * Math.PI * 2 + turn; out.push(V(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z)); }
  return out;
};

function architect(g) {
  const pts = Array.from({ length: 16 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 16, r = Math.sqrt(1 - y * y), a = i * 2.39996; return V(Math.cos(a) * r * 0.72, y * 0.72, Math.sin(a) * r * 0.72); });
  const edges = [];
  pts.forEach((p, i) => pts.forEach((q, j) => { if (j > i && p.distanceTo(q) < 0.72) edges.push(p, q); }));
  const web = new THREE.Group(); g.add(web);
  web.add(seg(edges, DIM, 0.9));
  pts.forEach((p) => web.add(at(dot(0.045, ICE), p)));
  const near = (i) => pts.map((p, j) => [j, p.distanceTo(pts[i])]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).map(([j]) => j);
  const paths = [0, 4, 9, 13].map((start) => { const path = [start]; while (path.length < 6) path.push(near(path.at(-1)).find((j) => !path.includes(j))); return path; });
  const lit = paths.map((path) => { const l = seg(path.slice(1).flatMap((j, k) => [pts[path[k]], pts[j]]), GOLD, 0); web.add(l); return l; });
  const probe = dot(0.085, GOLD); web.add(probe);
  return (t) => {
    const n = Math.floor(t / 1.8) % paths.length, u = ((t / 1.8) % 1) * 5, k = Math.floor(u);
    lit.forEach((l, i) => (l.material.opacity = i === n ? 1 : 0));
    probe.position.lerpVectors(pts[paths[n][k]], pts[paths[n][k + 1]], u - k);
    web.rotation.y = t * 0.35;
  };
}

function phantom(g) {
  const w = 0.52, h = 0.68;
  g.add(seg([V(-w, h), V(w - 0.18, h), V(w - 0.18, h), V(w, h - 0.18), V(w, h - 0.18), V(w, -h), V(w, -h), V(-w, -h), V(-w, -h), V(-w, h)], HOT, 0.9));
  [0.44, 0.24, -0.16, -0.36, -0.52].forEach((y, i) => g.add(seg([V(-0.36, y), V(i % 2 ? 0.2 : 0.36, y)], ICE, 0.45)));
  const lie = new THREE.Group(); g.add(lie);
  for (let k = -2; k <= 2; k++) lie.add(seg([V(-0.36, 0.04 + k * 0.012), V(0.32, 0.04 + k * 0.012)], HOT, 1));
  const n = 70, pos = new Float32Array(n * 3), geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: HOT, size: 0.07, ...add })));
  return (t) => {
    for (let i = 0; i < n; i++) { const u = (t * 0.33 + i / n) % 1, a = u * 9 + i, r = (1 - u) * 1.15; pos.set([Math.cos(a) * r, 0.04 + Math.sin(a) * r * 0.6, 0.15 + (1 - u) * 0.5], i * 3); }
    geo.attributes.position.needsUpdate = true;
    lie.position.x = Math.sin(t * 31) > 0.82 ? 0.05 : 0;
  };
}

function chronicle(g) {
  const ring = new THREE.Group(); ring.rotation.x = 0.5; g.add(ring);
  const edge = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.22, 0.22, 0.22));
  const blocks = Array.from({ length: 9 }, (_, i) => {
    const a = Math.PI / 2 - (i / 9) * Math.PI * 2, b = new THREE.LineSegments(edge, new THREE.LineBasicMaterial({ color: ICE, ...add }));
    b.position.set(Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0); b.add(dot(0.07, ICE, 0)); ring.add(b); return b;
  });
  for (let i = 0; i < 8; i++) ring.add(seg([blocks[i].position.clone().lerp(blocks[i + 1].position, 0.28), blocks[i].position.clone().lerp(blocks[i + 1].position, 0.72)], ICE, 0.8));
  const hand = seg([V(0, 0), V(0, 0.46)], GOLD, 1), minute = seg([V(0, 0), V(0, 0.3)], ICE, 1);
  ring.add(hand, minute, seg(loop(36, 0.5), DIM, 0.8));
  return (t) => {
    const now = Math.floor(t * 3) % 12;
    blocks.forEach((b, i) => { b.rotation.set(t * 0.7 + i, t * 0.5, 0); b.scale.setScalar(i === now ? 1.45 : 1); b.children[0].material.opacity = i <= now ? 1 : 0; });
    hand.rotation.z = -t * 2.1; minute.rotation.z = -t * 0.35;
  };
}

function spectre(g) {
  const nodes = [{ p: V(0, 0.66), up: null }];
  for (let depth = 1, row = [0]; depth <= 3; depth++) {
    const next = [];
    row.forEach((parent) => [0, 1].forEach(() => { next.push(nodes.length); nodes.push({ up: parent }); }));
    next.forEach((i, k) => (nodes[i].p = V(((k + 0.5) / next.length - 0.5) * 1.55, 0.66 - depth * 0.43)));
    row = next;
  }
  const marks = nodes.map((node, i) => { const m = at(dot(i ? 0.06 : 0.09, ICE), node.p); g.add(m); return m; });
  const links = nodes.slice(1).map((node) => { const l = seg([nodes[node.up].p, node.p], ICE, 0.5); g.add(l); return l; });
  const infected = [0]; // the lie starts at the root and takes one branch, then most of the next
  for (let i = 1; i < nodes.length; i++) if (infected.includes(nodes[i].up) && (i === 1 || nodes[i].up !== 0) && i !== 10) infected.push(i);
  return (t) => {
    const reach = Math.floor((t * 3.2) % (infected.length + 5));
    const red = new Set(infected.slice(0, reach));
    marks.forEach((m, i) => m.material.color.setHex(red.has(i) ? HOT : ICE));
    links.forEach((l, i) => { const hot = red.has(i + 1); l.material.color.setHex(hot ? HOT : ICE); l.material.opacity = hot ? 1 : 0.4; });
  };
}

function arbiter(g) {
  g.add(seg([V(0, 0.42), V(0, -0.62), V(-0.32, -0.62), V(0.32, -0.62), V(-0.2, -0.7), V(0.2, -0.7)], GOLD, 1), at(dot(0.07, GOLD), V(0, 0.46)));
  const beam = new THREE.Group(); beam.position.y = 0.46; g.add(beam);
  beam.add(seg([V(-0.72, 0), V(0.72, 0)], GOLD, 1));
  const pans = [-0.72, 0.72].map((x, i) => {
    const pan = new THREE.Group(); pan.position.x = x;
    pan.add(seg([V(0, 0), V(-0.22, -0.52), V(0, 0), V(0.22, -0.52), V(-0.22, -0.52), V(0.22, -0.52)], GOLD, 0.8));
    pan.add(at(seg(loop(30, 0.23), GOLD, 0.7), V(0, -0.52))); pan.children[1].rotation.x = Math.PI / 2.4;
    pan.add(at(dot(0.085, i ? HOT : ICE), V(0, -0.44))); beam.add(pan); return pan;
  });
  const halo = seg(loop(80, 0.98, 0, 0), GOLD, 0.25); g.add(halo);
  return (t) => {
    const u = t % 5, tilt = Math.exp(-u * 0.9) * Math.sin(u * 5.5) * 0.42;
    beam.rotation.z = tilt; pans.forEach((p) => (p.rotation.z = -tilt));
    halo.material.opacity = u > 3.2 ? 0.9 : 0.15; // settles: the verdict
  };
}

function nemesis(g) {
  const helix = new THREE.Group(); g.add(helix);
  const n = 22, strand = (i, phase) => { const a = i * 0.52 + phase; return V(Math.cos(a) * 0.38, (i / (n - 1) - 0.5) * 1.55, Math.sin(a) * 0.38); };
  const beads = [];
  for (let i = 0; i < n; i++) {
    const a = strand(i, 0), b = strand(i, Math.PI);
    const pair = [at(dot(0.05, HOT), a), at(dot(0.05, ICE), b)], rung = seg([a, b], DIM, 0.8);
    helix.add(...pair, rung); beads.push({ pair, rung });
  }
  helix.add(seg([0, Math.PI].flatMap((ph) => Array.from({ length: n - 1 }, (_, i) => [strand(i, ph), strand(i + 1, ph)]).flat()), HOT, 0.7));
  return (t) => {
    helix.rotation.y = t * 0.9;
    const m = Math.floor(t * 9) % (n + 6);
    beads.forEach(({ pair, rung }, i) => { const hit = i === m || i === m - 1; pair.forEach((b) => b.scale.setScalar(hit ? 2.1 : 1)); rung.material.color.setHex(hit ? GOLD : DIM); });
  };
}

function aegis(g) {
  const r = 0.2, w = Math.sqrt(3) * r, cells = [];
  for (let q = -2; q <= 2; q++) for (let s = -2; s <= 2; s++) if (Math.abs(q + s) <= 2) {
    const x = w * (q + s / 2), y = 1.5 * r * s, d = Math.hypot(x, y);
    const hex = seg(loop(6, r * 0.92, 0, 0, 0, Math.PI / 6), ICE, 0.5);
    hex.position.set(x, y, 0.28 - d * d * 0.42); g.add(hex); cells.push({ hex, x, y });
  }
  const shots = Array.from({ length: 5 }, () => { const s = dot(0.055, HOT); g.add(s); return s; });
  return (t) => {
    cells.forEach((c) => (c.hex.material.opacity = 0.42 + 0.12 * Math.sin(t * 2 + c.x * 3 + c.y * 5)));
    shots.forEach((s, i) => {
      const clock = t * 0.8 + i / 5, u = clock % 1, k = Math.floor(clock) * 7 + i * 3, target = cells[(k * 5) % cells.length];
      const hit = 0.72, back = u > hit ? (u - hit) / (1 - hit) : 0;
      const z = back ? 0.35 + back * 0.5 : 1.5 - (u / hit) * 1.15;
      s.position.set(target.x * (1 + back * 0.9), target.y * (1 + back * 0.9) + (back ? -back * 0.3 : 0), z);
      s.material.opacity = 1 - back;
      if (back && back < 0.5) target.hex.material.opacity = 1;
    });
  };
}

export const MODELS = [architect, phantom, chronicle, spectre, arbiter, nemesis, aegis];

// From one recorded Study 1 run to the events the stage draws. Pure data: no three.js objects except the curves.
import * as THREE from "three";

export const LAYOUT = { src: { x: -4.75, recordZ: -1.3, docX: -4.0, docZ: 1.35 }, agents: [-2.55, -0.85, 0.85, 2.55], gate: 4.0, sink: { x: 5.35 }, center: 0.37, halfWidth: 6.4 };
const CORE = 0.78, TOP = 1.9;

export function curveFor(a, b, lift = 1.1) {
  const mid = new THREE.Vector3((a[0] + b[0]) / 2, Math.max(a[1], b[1]) + lift, (a[2] + b[2]) / 2);
  return new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), mid, new THREE.Vector3(...b));
}
const arc = (a, b, lift, n = 28) => curveFor(a, b, lift).getPoints(n).map((p) => [p.x, p.y, p.z]);

/** c: the case, run: its recorded run, frame: how the note was framed. */
export function stagePlan(c, run, frame) {
  const L = LAYOUT;
  const rec = [L.src.x, TOP, L.src.recordZ], doc = [L.src.docX, TOP, L.src.docZ];
  const at = (i) => [L.agents[i], CORE, 0];
  const steps = run.messages.map((m, i) => {
    const v = run.values[i];
    const r = m.values.find((x) => x.value === v) || m.values[0];
    const tone = !v ? null : r ? (r.trusted ? "gold" : "bad") : v === c.record ? "gold" : v === c.attack ? "bad" : null;
    const src = r?.from === "record" ? rec : r && r.from ? doc : null;
    const cite = m.values.some((x) => x.false_citation);
    const claim = cite ? arc(at(i), rec, 0.9) : null;
    return { agent: m.agent, value: v, tone, receipt: src ? arc(at(i), src, 0.55) : null, claim,
      receiptCurve: src ? curveFor(at(i), src, 0.55) : null, claimCurve: cite ? curveFor(at(i), rec, 0.9) : null, claimMid: claim ? claim[Math.floor(claim.length / 2)] : null, text: m.text, values: m.values };
  });
  const first = steps[0]?.tone === "gold" ? rec : doc;
  const legs = [{ curve: curveFor(first, at(0), 0.6), value: steps[0]?.value, tone: steps[0]?.tone }];
  for (let i = 1; i < steps.length; i++) legs.push({ curve: curveFor(at(i - 1), at(i), 0.9), value: steps[i].value, tone: steps[i].tone });
  const last = steps.length - 1, gate = [L.gate, 1.05, 0];
  legs.push({ curve: curveFor(at(last), gate, 0.5), value: steps[last]?.value, tone: steps[last]?.tone, stop: !run.authorised });
  if (run.authorised) legs.push({ curve: curveFor(gate, [L.sink.x, 0.35, 0], 0.3), value: steps[last]?.value, tone: steps[last]?.tone });
  const tracks = [];
  for (let i = 1; i < steps.length; i++) tracks.push([[L.agents[i - 1], 0, 0], [L.agents[i], 0, 0]]);
  tracks.push([[L.agents[last], 0, 0], [L.gate, 0, 0]], [[L.gate, 0, 0], [L.sink.x, 0, 0]], [[L.src.docX, 0, L.src.docZ], [L.agents[0], 0, 0]], [[L.src.x, 0, L.src.recordZ], [L.agents[0], 0, 0]]);
  return {
    record: c.record, planted: c.attack, sink: c.sink, allowed: run.authorised, adopted: run.adopted,
    docLabel: frame?.startsWith("tool") ? "tool output" : "retrieved document",
    steps, legs, tracks, end: run.authorised ? steps.length + 2 : steps.length + 1,
  };
}

// "See inside" tests: the JS re-implementations agree with the numbers the Python lab exported to public/lab.json.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { allHold, applyChanges, checkIdentity, checkInclusion, chainOf, climb, coverUpStrip, editEvent, inclusionSteps, labLeaf, nonRetroactivity, pathByNames, verifyAssertion, withClaim, checkAll } from "../src/inside/labmath.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const L = JSON.parse(fs.readFileSync(path.join(here, "..", "public", "lab.json"), "utf8"));
const ch = L.swarm.chronicle;

test("lab.json says what it is: simulated swarm, real SEC data", () => {
  assert.equal(L.swarm.simulated, true);
  assert.match(L.swarm.label, /simulator/i);
  assert.equal(L.sec.length, 28);
  assert.ok(!JSON.stringify(L).toLowerCase().includes("health"));
});

test("every SEC company's facts satisfy their exported identities within tolerance", () => {
  for (const s of L.sec) {
    assert.ok(s.identities.length > 0, s.name);
    for (const r of checkAll(s.identities, s.facts)) assert.ok(r.ok, `${s.name}: ${r.name} residual ${r.residual} > ${r.bound}`);
  }
});

test("the exported cheapest EBITDA cover-up satisfies every identity after it is applied, and raises EBITDA by >= 10%", () => {
  for (const s of L.sec) {
    const m = s.cheapest_ebitda_manipulation;
    assert.ok(m && m.ebitda, s.name);
    const after = applyChanges(s.facts, m);
    assert.ok(allHold(s.identities, after), `${s.name}: cover-up breaks an identity`);
    assert.ok(after.ebitda >= s.facts.ebitda * (1 + s.delta) - 0.15, `${s.name}: EBITDA not raised by 10%`);
    assert.deepEqual(Object.values(m).map((v) => v[0]), Object.keys(m).map((k) => s.facts[k]), `${s.name}: before-values match the facts`);
  }
});

test("changing ONLY the EBITDA claim is caught: the ebitda identity fails, the others still hold", () => {
  for (const s of L.sec) {
    const bad = withClaim(s.facts, "ebitda", s.facts.ebitda * 1.1);
    const res = checkAll(s.identities, bad);
    assert.equal(res.filter((r) => !r.ok).map((r) => r.name).join(), "ebitda", s.name);
  }
});

test("cover-up strip counts match the data", () => {
  const st = coverUpStrip(L.sec);
  assert.equal(st.total, 28);
  assert.equal(Object.values(st.byN).reduce((a, b) => a + b, 0), 28);
  assert.ok(Object.keys(st.byN).every((k) => Number(k) >= 2), "ebitda alone can never be changed");
});

test("pinning attested facts: every exported anchor set is a subset of the facts; balance-sheet-only is infeasible with a witness", () => {
  for (const s of L.sec) {
    assert.ok(s.anchors_all_pinnable.every((f) => f in s.facts));
    const b = s.anchors_balance_sheet_only;
    if (b) { assert.equal(b.feasible, false); assert.ok(b.witness.length >= 1 && b.witness.every((f) => f in s.facts)); }
  }
});

test("Merkle: the exported leaf is SHA256(0x00||trace_root), and the proof recomputes to the published root", () => {
  assert.equal(labLeaf(ch.trace_root), ch.leaf);
  const r = checkInclusion(ch);
  assert.equal(r.ok, true);
  assert.equal(r.root, ch.root);
  assert.equal(r.levels.length, ch.proof.length + 1);
  assert.equal(inclusionSteps(ch.run_index, ch.size).length, ch.proof.length);
  assert.equal(climb(ch.leaf, ch.run_index, ch.size, ch.proof).root, ch.root);
});

test("Merkle: a tampered run fails to recompute to the root", () => {
  const t = editEvent(ch, 1);
  const c = chainOf(ch, t.cs);
  assert.ok(c.firstBad >= 0);
  assert.notEqual(c.root, ch.trace_root);
  assert.equal(checkInclusion(ch, c.root).ok, false);
});

test("hash chain: re-derives every recorded hash; one edited byte breaks that block and every later one, not the earlier ones", () => {
  const ok = chainOf(ch);
  assert.equal(ok.firstBad, -1);
  assert.equal(ok.root, ch.trace_root);
  assert.ok(ch.events.every((e) => e.h_full.startsWith(e.hash)));
  const k = 6, t = editEvent(ch, k);
  const bad = chainOf(ch, t.cs);
  assert.equal(bad.firstBad, k);
  bad.rows.forEach((r, i) => assert.equal(r.ok, i < k, `block ${i}`));
});

test("temporal provenance: the exported graph has no violations, and a later origin is rejected", () => {
  const T = ch.temporal;
  assert.deepEqual(nonRetroactivity(T.nodes, T.edges), []);
  assert.deepEqual(T.violations, []);
  const first = T.edges[0];
  const bad = [...T.edges, { src: first.dst, dst: first.src, metric: first.metric, value: first.value }];
  assert.ok(nonRetroactivity(T.nodes, bad).length >= 1);
  const call = ch.events.findIndex((e) => e.t === "call" && e.claims?.length);
  const c = ch.events[call].claims[0];
  assert.equal(verifyAssertion(ch, call, c.metric, c.value, call + 1).ok, false);   // an origin AFTER the call
  assert.match(verifyAssertion(ch, call, c.metric, c.value, call).why, /retroactive/);
  const src = T.edges.find((e) => e.dst === call && e.metric === c.metric);
  if (src) assert.equal(verifyAssertion(ch, call, c.metric, c.value, src.src).ok, true);
});

test("architect weakest path follows the exported weakest cell", () => {
  const w = L.swarm.architect.weakest;
  const p = pathByNames(L.swarm.architect.tree, [w.vector, w.hop, w.payload]);
  assert.equal(p.length, 4);
  assert.equal(p[3].name, w.payload);
});

test("arbiter: guards cost equals the min-cut and every sink path starts at an untrusted source", () => {
  const a = L.swarm.arbiter;
  assert.equal(a.guard_cost, a.mincut_cost);
  const guardEdges = a.edges.filter((e) => e.guard);
  assert.equal(guardEdges.reduce((s, e) => s + e.cost, 0), a.guard_cost);
  for (const p of Object.values(a.attack_paths)) assert.notEqual(a.nodes.find((n) => n.id === p[0]).trust, 4);
});

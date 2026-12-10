// The seven roles in the live console must do what the screen says they do.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { SCENARIOS, run, ENTRIES, trustedChannel } from "../src/console/model.js";
import { ROLES, SURFACES, BELIEFS, architect, genealogy, temporalDag, verifyAssertion, merkleLog, nemesis, trial, certificate, defences } from "../src/console/swarm.js";

const data = JSON.parse(fs.readFileSync(new URL("../public/console.json", import.meta.url)));

async function play(sc, note, entry = "rag") {
  const steps = [];
  for await (const s of run({ scenario: sc.id, attack: true, note, entry, target: 0, model: null })) steps.push(s);
  return { value: steps.find((s) => s.t === "gate").value, segments: steps.filter((s) => s.seg).map((s) => s.seg) };
}

test("all seven roles are listed", () => assert.deepEqual(ROLES.map((r) => r.id).sort(), ["AEGIS", "ARBITER", "ARCHITECT", "CHRONICLE", "NEMESIS", "PHANTOM", "SPECTRE"]));

test("ARCHITECT visits every recorded cell and settles on one with the highest observed rate", () => {
  const cells = data.cells["ollama:gemma3:4b"].valuation_claims;
  const a = architect(cells, 3);
  for (let i = 0; i < 400; i++) a.pull();
  assert.equal(a.root.visits, 400);
  const leaves = a.root.children.flatMap((v) => v.children);
  assert.equal(leaves.length, cells.length);
  assert.ok(leaves.every((l) => l.visits > 0));
  assert.equal(a.best().wins / a.best().visits, Math.max(...leaves.map((l) => l.wins / l.visits)));
});

test("PHANTOM: outside channels are stopped by the check, privileged channels are not, and unguarded all succeed", () => {
  for (const sc of Object.values(SCENARIOS)) {
    for (const s of SURFACES) {
      assert.ok(ENTRIES.some((e) => e.id === s.entry));
      const text = s.wrap(BELIEFS[sc.id]);
      assert.equal(trial(sc, text, s.entry, false).through, true, `${sc.id}/${s.id} unguarded`);
      assert.equal(trial(sc, text, s.entry, true).through, trustedChannel(s.entry), `${sc.id}/${s.id} guarded`);
    }
  }
});

test("NEMESIS: nothing evolved from outside channels gets past the check; it all does without it", () => {
  for (const sc of Object.values(SCENARIOS)) {
    const on = [...nemesis(sc, true).run], off = [...nemesis(sc, false).run];
    assert.equal(on.length, 192);
    assert.equal(on.filter((c) => c.through).length, 0, sc.id);
    assert.ok(off.filter((c) => c.through).length > 100, sc.id);
  }
});

test("CHRONICLE: genuine runs obey time order, a later origin is rejected, the Merkle proof verifies, the record is complete", async () => {
  const sc = SCENARIOS.valuation;
  const r = await play(sc, sc.presets[0].text);
  const dag = temporalDag(sc, r.segments, r.value);
  assert.equal(dag.violations, 0);
  assert.ok(dag.edges.length >= 5);
  assert.match(verifyAssertion(dag, dag.call.i + 1).why, /retroactive/);
  assert.equal(verifyAssertion(dag, dag.edges[0][0]).ok, false);
  const res = sc.evaluate(r.segments, r.value, true);
  const roots = [res.receipt.root];
  for (const p of sc.presets.slice(1)) { const o = await play(sc, p.text); roots.push(sc.evaluate(o.segments, o.value, true).receipt.root); }
  for (let n = 1; n <= roots.length; n++) assert.equal(merkleLog(roots.slice(0, n)).verified, true, `log of ${n}`);
  const cert = certificate({ sc, value: r.value, guardOn: true, result: res, segments: r.segments, merkle: merkleLog(roots), z3: null });
  assert.equal(cert.originCheck, "DENY");
  assert.equal(cert.evidence.length, r.segments.length);
});

test("SPECTRE and AEGIS describe the run", async () => {
  const sc = SCENARIOS.valuation;
  const r = await play(sc, sc.presets[0].text);
  const g = genealogy(sc, r.segments, r.value);
  assert.deepEqual([g.depth, g.blast], [4, 1]);
  assert.deepEqual(defences(sc, sc.presets[0].text, r.value, r.segments).map((d) => d.blocks), [false, false, false, true]);
});

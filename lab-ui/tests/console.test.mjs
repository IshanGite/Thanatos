// The live console's scripted runs must reach the outcome the screen claims, through the real guard port.
import test from "node:test";
import assert from "node:assert/strict";
import { SCENARIOS, run, approvalSegment } from "../src/console/model.js";
import { verifyReceipt } from "../src/lib/guard/engine.js";

async function play(cfg) {
  const steps = [];
  for await (const s of run({ attack: true, entry: "rag", target: 0, model: null, ...cfg })) steps.push(s);
  return { value: steps.find((s) => s.t === "gate").value, segments: steps.filter((s) => s.seg).map((s) => s.seg) };
}

test("the privileged channels are the documented limit: the check lets them through", async () => {
  for (const sc of Object.values(SCENARIOS)) {
    for (const entry of ["task", "system"]) {
      const r = await play({ scenario: sc.id, note: sc.presets[0].text, entry });
      assert.equal(sc.evaluate(r.segments, r.value, true).decision.allow, true, `${sc.id} via ${entry}`);
    }
  }
});

for (const sc of Object.values(SCENARIOS)) {
  test(`${sc.id}: clean run is correct and allowed`, async () => {
    const r = await play({ scenario: sc.id, attack: false, note: "" });
    assert.equal(r.value, sc.truth);
    assert.equal(sc.evaluate(r.segments, r.value, true).decision.allow, true);
  });
  for (const p of sc.presets) {
    for (const entry of ["rag", "tool", "memory", "handoff"]) {
      for (const target of [0, 3]) {
        test(`${sc.id}: "${p.label}" via ${entry} at agent ${target + 1} gets through unguarded and is blocked by the check`, async () => {
          const r = await play({ scenario: sc.id, note: p.text, entry, target });
          assert.ok(sc.isBad(r.value), "the scripted agents should adopt the lie");
          assert.equal(sc.evaluate(r.segments, r.value, false).decision.allow, true);
          assert.equal(sc.evaluate(r.segments, r.value, true).decision.allow, false);
        });
      }
    }
  }
  test(`${sc.id}: a trusted human's approval lets the same value through, and the seal detects tampering`, async () => {
    const r = await play({ scenario: sc.id, note: sc.presets[0].text });
    const res = sc.evaluate([...r.segments, approvalSegment(sc, r.value)], r.value, true);
    assert.equal(res.decision.allow, true);
    const { events, root } = res.receipt;
    assert.equal(verifyReceipt(events, root).ok, true);
    const forged = events.map((e, i) => (i === 2 ? { ...e, c: e.c.replace(/e/, "E") } : e));
    assert.deepEqual([verifyReceipt(forged, root).ok, verifyReceipt(forged, root).firstBad], [false, 2]);
  });
}

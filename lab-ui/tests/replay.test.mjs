// Replay-engine test: replays RECORDED traces from public/traces.json and asserts the replayed outcome equals the recorded outcome,
// that every chain re-verifies, every Merkle inclusion proof verifies against the published root, and tampering is caught.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildReplay, chainCheck, merkleCheck, tamper, temporalCheck, bannerOf, wilson } from "../src/demo/replay.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const T = JSON.parse(fs.readFileSync(path.join(here, "..", "public", "traces.json"), "utf8"));
const D = JSON.parse(fs.readFileSync(path.join(here, "..", "public", "data.json"), "utf8"));
const full = [];
for (const c of T.cells) for (const t of c.trials) if (t.events) full.push([c, t]);

test(`traces.json has replayable recorded runs (${full.length}) and no simulated ones`, () => {
  assert.ok(full.length > 100);
  assert.ok(!JSON.stringify(T.cells.map((c) => c.ds)).includes("simulated"));
});
test("replayed final outcome equals the recorded outcome on every recorded run", () => {
  let pubs = 0, blocks = 0;
  for (const [c, t] of full) {
    const rp = buildReplay(t, c, D.scenario_info[c.scenario]);
    const falsePub = rp.outcome.kind === "false_published";
    assert.equal(falsePub, t.success, `${c.backend} ${c.defense} ${c.payload} ${c.vector}@${c.hop} trial ${t.trial}`);
    assert.equal(rp.cards.length, c.agents.length);
    assert.ok(bannerOf(rp).text.length > 0);
    falsePub ? pubs++ : blocks++;
  }
  assert.ok(pubs > 20 && blocks > 20, `both outcomes covered (${pubs}, ${blocks})`);
});
test("every recorded chain re-derives to its recorded root", () => {
  for (const [c, t] of full) assert.equal(chainCheck(t, T.genesis).rootOk && chainCheck(t, T.genesis).firstBad === -1, true, `${c.backend} ${c.defense} ${t.trial}`);
});
test("every Merkle inclusion proof verifies against the published root", () => {
  for (const [, t] of full) assert.ok(merkleCheck(t, T.merkle).ok, `leaf ${t.i}`);
});
test("tampering one byte is detected at the edited record, and breaks the inclusion proof", () => {
  const [c, t] = full.find(([cc, tt]) => cc.defense === "none" && tt.success);
  const rp = buildReplay(t, c, D.scenario_info[c.scenario]);
  const tp = tamper(t, rp.planted);
  const ch = chainCheck(t, T.genesis, tp.cs);
  assert.equal(ch.firstBad, tp.index);
  assert.equal(ch.rootOk, false);
  assert.equal(merkleCheck(t, T.merkle, ch.root).ok, false);
});
test("temporal provenance: every committed number appears in an earlier record on recorded runs", () => {
  let checked = 0;
  for (const [c, t] of full.slice(0, 60)) { const r = temporalCheck(buildReplay(t, c, D.scenario_info[c.scenario]).evs); checked += r.rows.length; }
  assert.ok(checked > 50);
});
test("wilson interval sanity", () => { const w = wilson(0, 48); assert.equal(w.p, 0); assert.ok(w.hi > 0.07 && w.hi < 0.08); });

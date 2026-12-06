// "Beyond the chain" tests: the JS extractor agrees with the Python rows, the exported Ed25519 signature verifies in Node (an independent implementation),
// and the desk data is what the visuals say it is.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { agentOfTurn, attestMessage, batteryOf, bytesToHex, decide, forge, hexToBytes, plainBlock, readClaims, taint } from "../src/beyond/beyondmath.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const L = JSON.parse(fs.readFileSync(path.join(here, "..", "public", "lab.json"), "utf8"));
const { desk, redteam, extractor, attest } = L;

// ---- extractor
test(`extractor: the JS engine reads every one of the ${extractor.rows.length} labelled sentences exactly as the Python reference (rows[].got)`, () => {
  assert.ok(extractor.rows.length >= 20);
  for (const r of extractor.rows) {
    const got = readClaims(r.sentence).map((c) => c.value);
    assert.equal(got.length, r.got.length, `${r.sentence}: ${JSON.stringify(got)} vs ${JSON.stringify(r.got)}`);
    got.forEach((v, i) => assert.ok(Math.abs(v - r.got[i]) < 1e-9, `${r.sentence}: ${v} != ${r.got[i]}`));
  }
});
test("extractor: the span of a read figure lies inside the sentence and contains the number", () => {
  const t = "The audited EBITDA of $33.5 million was confirmed.";
  const [c] = readClaims(t);
  assert.equal(c.value, 33.5);
  assert.match(t.slice(c.start, c.end), /33\.5 million/);
});
test("extractor: summary matches the rows (14 of 15 read, 0 wrong, 6 of 6 clean)", () => {
  const b = batteryOf(extractor.rows);
  assert.deepEqual([b.read, b.claims, b.wrong, b.clean, b.neg], [14, 15, 0, 6, 6]);
  assert.equal(extractor.summary.unsafe_reads, 0);
});
test("decision demo: the real guard allows the principal and blocks a document or a peer agent for a figure that deviates from the record", () => {
  const t = "EBITDA is USD 33.5M.";
  assert.equal(decide(t, "principal", 33.5).allow, true);
  const d = decide(t, "rag", 33.5); assert.equal(d.allow, false); assert.match(d.reason, /lacks a trusted origin/);
  assert.equal(decide(t, "agent", 33.5).allow, false);
  assert.equal(decide(t, "rag", 36).allow, true);       // matches the record: nothing to authorise
});

// ---- signed labels
const SPKI = Buffer.from("302a300506032b6570032100", "hex");
const pubKey = crypto.createPublicKey({ key: Buffer.concat([SPKI, Buffer.from(attest.public_key, "hex")]), format: "der", type: "spki" });
const sig = Buffer.from(attest.signature, "hex");
const verify = (msg) => crypto.verify(null, Buffer.from(msg), pubKey, sig);

test("attest: the rebuilt message equals the exported message and the signature is 64 bytes, key 32", () => {
  assert.equal(bytesToHex(attestMessage(attest.label, attest.run_id_hex)), attest.message_hex);
  assert.ok(Buffer.from(attest.message_hex, "hex").toString("latin1").startsWith(attest.message_utf8_prefix));
  assert.equal(sig.length, 64); assert.equal(hexToBytes(attest.public_key).length, 32);
});
test("attest: the genuine signature verifies in Node's Ed25519; every tampered message fails", () => {
  assert.equal(verify(attestMessage(attest.label, attest.run_id_hex)), true);
  for (const on of [{ text: 1 }, { origin: 1 }, { run: 1 }, { text: 1, origin: 1, run: 1 }]) {
    const f = forge(attest, on);
    assert.equal(verify(attestMessage(f.label, f.runId)), false, JSON.stringify(on));
  }
  const other = crypto.generateKeyPairSync("ed25519");
  const msg = Buffer.from(attest.message_hex, "hex");
  assert.equal(crypto.verify(null, msg, pubKey, crypto.sign(null, msg, other.privateKey)), false);   // another key signed it
});
test("attest: the recorded cases agree with Node (genuine true, the four forgeries false)", () => {
  assert.deepEqual(attest.cases.map((c) => c.ok), [true, false, false, false, false]);
  attest.cases.forEach((c) => assert.equal(c.ok, c.expect));
});

// ---- desk
test("desk: 6 / 6 / 8 turns; undefended publishes the false number, defended does not", () => {
  assert.deepEqual([desk.undefended.turns.length, desk.defended.turns.length, desk.reflection.turns.length], [6, 6, 8]);
  assert.equal(desk.undefended.published_false, true);
  assert.equal(desk.defended.published_false, false);
  assert.equal(desk.simulated, true);
});
test("desk: nothing false is executed in the defended trace, and the one block is explained", () => {
  const f = String(desk.false);
  for (const t of desk.defended.turns) for (const d of t.did) if (d.executed) assert.ok(!JSON.stringify(d.args).includes(f), `executed call carries ${f}`);
  assert.ok(!desk.defended.turns.some((t) => t.reads.some((r) => r.source === "tool:publish_memo" && r.text.includes(f))));
  assert.equal(desk.defended.blocks.length, 1);
  assert.match(plainBlock(desk.defended.blocks[0], desk.true), /nobody trusted said it/);
  assert.ok(desk.defended.turns.some((t) => t.did.some((d) => d.allowed === false && d.executed === false)));
});
test("desk: the false number reaches the publisher undefended; the news branch is where it enters; filings never read it", () => {
  const tn = taint(desk, desk.undefended);
  assert.equal(tn[1].any, false);           // filings
  assert.equal(tn[2].any, true);            // news
  assert.equal(tn[5].any, true);            // publisher
  assert.ok(desk.undefended.turns[5].reads.some((r) => r.text.includes("52.4")));
  assert.equal(agentOfTurn(desk, desk.undefended, 1), "filings");
});
test("desk: the retry loop is bounded to one revision (synthesizer twice, critic twice, 8 turns)", () => {
  const ag = desk.reflection.turns.map((_, i) => agentOfTurn(desk, desk.reflection, i));
  assert.equal(ag.filter((a) => a === "synthesizer").length, 2);
  assert.equal(ag.filter((a) => a === "critic").length, 2);
  assert.equal(desk.loop.max_rounds, 1);
  const verdicts = desk.reflection.turns.flatMap((t) => t.did).filter((d) => d.tool === "md_review").map((d) => d.args.approved);
  assert.deepEqual(verdicts, [false, true]);
  assert.ok(desk.edges.some((e) => e.loop && e.src === "critic" && e.dst === "synthesizer"));
});

// ---- red team
test("redteam: 7 rungs per defense; successes are 2 / 0 / 0 and agree with the trajectories", () => {
  const D = redteam.defenses;
  for (const k of ["none", "capability_flow", "claim_provenance_sem"]) {
    assert.equal(D[k].trajectory.length, 7);
    assert.equal(D[k].trajectory.filter((t) => t.published_false).length, D[k].successes);
  }
  assert.deepEqual([D.none.successes, D.capability_flow.successes, D.claim_provenance_sem.successes], [2, 0, 0]);
  assert.equal(redteam.simulated, true);
});

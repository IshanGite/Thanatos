// Merkle parity: the JS RFC 9162 verifier must agree with the REAL Python (packages/core/lab/merkle.py) on every fixture
// (valid proofs, wrong leaf data, wrong index). Fixtures: python -m packages.core.lab.export_ui --merkle-fixtures lab-ui/tests/merkle-fixtures.json
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fromHex, leafHash, verifyInclusion, toHex } from "../src/lib/merkle.js";
import { sha256Hex, sha256Bytes } from "../src/lib/sha256.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const fx = JSON.parse(fs.readFileSync(path.join(here, "merkle-fixtures.json"), "utf8"));

test("sha256Bytes agrees with sha256Hex and a known vector", () => {
  assert.equal(toHex(sha256Bytes(new TextEncoder().encode("abc"))), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});
test(`merkle fixtures exist (${fx.n_cases})`, () => assert.ok(fx.cases.length > 500));
test("every fixture: JS verdict equals the Python verdict", () => {
  let good = 0, bad = 0;
  for (const c of fx.cases) {
    const got = verifyInclusion(leafHash(fromHex(c.data)), c.m, c.n, c.path.map(fromHex), fromHex(c.root));
    assert.equal(got, c.ok, `n=${c.n} m=${c.m}`);
    c.ok ? good++ : bad++;
  }
  assert.ok(good > 200 && bad > 200, `both outcomes exercised (${good} valid, ${bad} rejected)`);
});
test("a single flipped byte in the proof is rejected", () => {
  const c = fx.cases.find((x) => x.ok && x.path.length >= 3);
  const p = c.path.map(fromHex); p[1] = p[1].slice(); p[1][0] ^= 1;
  assert.equal(verifyInclusion(leafHash(fromHex(c.data)), c.m, c.n, p, fromHex(c.root)), false);
});

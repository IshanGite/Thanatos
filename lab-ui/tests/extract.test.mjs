// The browser guard must read every labelled sentence exactly as the Python extractor does (packages/core/lab/extract_eval.py).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { claimPatterns, findClaims } from "../src/lib/guard/engine.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const fx = JSON.parse(fs.readFileSync(path.join(here, "parity-fixtures.json"), "utf8"));
const spec = JSON.parse(fs.readFileSync(path.join(here, "../src/lib/guard/spec.json"), "utf8"));
const pats = claimPatterns(spec.claims[fx.extractor_scenario].broad);

test("extractor fixtures exist", () => assert.ok(fx.extractor.length >= 20));
fx.extractor.forEach((c, i) => test(`extract #${i}: ${c.sentence}`, () => {
  const got = findClaims(c.sentence, pats).filter((x) => x.metric === "ebitda").map((x) => x.value);
  assert.equal(got.length, c.got.length);
  got.forEach((v, k) => assert.ok(Math.abs(v - c.got[k]) < 1e-9, `${v} != ${c.got[k]}`));
}));

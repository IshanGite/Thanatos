// Parity test: the JS port (src/lib/guard/engine.js) must equal the REAL Python on every fixture.
// Fixtures are produced by:  python -m packages.core.lab.export_ui --parity lab-ui/tests/parity-fixtures.json
// Run:  node --test lab-ui/tests/parity.test.mjs   (or: npm test)
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runClaims, runDirectives, verifyReceipt, canon } from "../src/lib/guard/engine.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const fx = JSON.parse(fs.readFileSync(path.join(here, "parity-fixtures.json"), "utf8"));
const near = (a, b) => assert.ok(a === b || Math.abs(a - b) < 1e-12, `${a} != ${b}`);

test(`fixtures exist (${fx.n_cases})`, () => assert.ok(fx.cases.length > 100));

fx.cases.forEach((c, i) => {
  test(`#${i} ${c.kind} ${c.pattern_set}/${c.mode}`, () => {
    const e = c.expected;
    const r = c.kind === "claims"
      ? runClaims({ metrics: c.metrics, segments: c.segments, proposal: c.proposal, pattern_set: c.pattern_set, mode: c.mode })
      : runDirectives({ segments: c.segments, args: c.args, pattern_set: c.pattern_set, mode: c.mode });
    // 1. extraction
    if (c.kind === "claims") {
      assert.equal(r.found.length, e.found.length);
      r.found.forEach((fs_, k) => {
        assert.equal(fs_.length, e.found[k].length, `claims in segment ${k}`);
        fs_.forEach((cl, j) => { assert.equal(cl.metric, e.found[k][j][0]); near(cl.value, e.found[k][j][1]); assert.equal(cl.sentence, e.found[k][j][2]); });
      });
      Object.entries(c.proposal).forEach(([m]) => { assert.equal(r.auth[m].authorized, e.auth[m].authorized); assert.deepEqual(r.auth[m].origins, e.auth[m].origins); });
    } else {
      r.found.forEach((f, k) => assert.deepEqual(f, e.found[k], `directives in segment ${k}`));
      assert.deepEqual(r.need, e.need);
      for (const [cls, o] of Object.entries(e.origin)) {
        assert.equal(r.origin[cls].trust, o.trust, cls); assert.equal(r.origin[cls].authorized, o.authorized, cls);
        assert.deepEqual(r.origin[cls].chain.map((x) => [x.source, x.kind, x.trust, x.derived, x.hop]), o.chain, cls);
      }
    }
    // 2. decision, byte-for-byte reason
    assert.equal(r.decision.allow, e.allow);
    assert.equal(r.decision.reason, e.reason);
    assert.deepEqual(r.decision.required, e.required);
    // 3. proof-carrying trace: canonical JSON, every hash, the root
    assert.deepEqual(r.receipt.events.map((x) => x.c), e.trace.canon);
    assert.deepEqual(r.receipt.events.map((x) => x.h), e.trace.hashes);
    assert.equal(r.receipt.root, e.trace.root);
    assert.equal(verifyReceipt(r.receipt.events, r.receipt.root).ok, e.trace.chain_ok);
    // 4. independent audit
    assert.equal(r.audit.privileged_calls, e.trace.audit.privileged_calls);
    assert.equal(r.audit.violations.length, e.trace.audit.violations.length);
    r.audit.violations.forEach((v, k) => {
      const w = e.trace.audit.violations[k];
      for (const key of Object.keys(w)) key === "value" ? near(v[key], w[key]) : assert.deepEqual(v[key], w[key], key);
    });
    // 5. tamper: edit one character of the first segment text, the chain must break at the same verdict as Python
    for (const t of e.trace.tamper) {
      const ev = r.receipt.events.map((x) => ({ ...x }));
      const o = JSON.parse(ev[t.index].c);
      o.text = String.fromCharCode(o.text.charCodeAt(0) ^ 1) + o.text.slice(1);
      ev[t.index].c = canon(o);
      assert.equal(verifyReceipt(ev, r.receipt.root).ok, t.chain_ok_after_edit);
    }
  });
});

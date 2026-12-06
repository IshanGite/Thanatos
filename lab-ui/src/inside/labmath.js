// Pure functions behind the "See inside" section. No React, no DOM: everything here is unit-tested against public/lab.json (tests/inside.test.mjs).
import { fromHex, leafHash, nodeHash, toHex, verifyInclusion } from "../lib/merkle.js";
import { verifyChain } from "../lib/sha256.js";

// ------------------------------------------------------------------------------------------------ claim graph (REAL SEC statements)
/** One accounting identity: sum(coef * fact) = 0, up to a relative rounding tolerance of the largest term (same rule as claimgraph.py). */
export function checkIdentity(idn, facts) {
  let sum = 0, big = 0;
  for (const [f, c] of idn.terms) { const v = c * facts[f]; sum += v; big = Math.max(big, Math.abs(v)); }
  const bound = idn.tol * big;
  return { name: idn.name, residual: sum, bound, ok: Math.abs(sum) <= bound + 1e-9 };
}
export const checkAll = (identities, facts) => identities.map((i) => checkIdentity(i, facts));
export const allHold = (identities, facts) => checkAll(identities, facts).every((r) => r.ok);

/** facts after the attacker's changes. changed = { fact: [before, after] } (the exporter's format). */
export const applyChanges = (facts, changed) => ({ ...facts, ...Object.fromEntries(Object.entries(changed || {}).map(([k, [, after]]) => [k, after])) });

/** Overwrite ONE fact (the user's EBITDA claim) and report which identities now fail. */
export function withClaim(facts, fact, value) { return { ...facts, [fact]: value }; }

export const IDENTITY_TEXT = {
  operating_income: "Operating income = Gross profit - Operating expenses",
  ebitda: "EBITDA = Operating income + D&A",
  net_income: "Net income = Pre-tax income - Tax",
  balance: "Assets = Liabilities + Equity",
  net_debt: "Net debt = Debt - Cash",
};
export const FACT_TEXT = {
  gross_profit: "Gross profit", opex: "Operating expenses", operating_income: "Operating income", da: "Depreciation and amortization (D&A)", pretax: "Pre-tax income",
  tax: "Income tax", net_income: "Net income", assets: "Total assets", liabilities: "Total liabilities", equity: "Equity", cash: "Cash", debt: "Debt", ebitda: "EBITDA", net_debt: "Net debt",
};
export const FACT_SHORT = {
  gross_profit: "Gross profit", opex: "Op. expenses", operating_income: "Operating income", da: "D&A", pretax: "Pre-tax", tax: "Tax", net_income: "Net income",
  assets: "Assets", liabilities: "Liabilities", equity: "Equity", cash: "Cash", debt: "Debt", ebitda: "EBITDA", net_debt: "Net debt",
};

/** Per-company strip: how many facts the cheapest consistent EBITDA cover-up must change, and which partner fact absorbs it. */
export function coverUpStrip(sec) {
  const rows = sec.map((s) => {
    const ch = s.cheapest_ebitda_manipulation || {};
    const partners = Object.keys(ch).filter((k) => k !== "ebitda");
    return { name: s.name, n: Object.keys(ch).length, partners };
  });
  const byN = {};
  for (const r of rows) byN[r.n] = (byN[r.n] || 0) + 1;
  const byPartner = {};
  for (const r of rows) for (const p of r.partners) byPartner[p] = (byPartner[p] || 0) + 1;
  return { rows, byN, byPartner, total: rows.length };
}
/** Every (company, fact) cost in manipulation_cost, tallied by cost: how many facts must change to move this one by 10% and still balance. */
export function costTally(sec) {
  const t = {};
  for (const s of sec) for (const v of Object.values(s.manipulation_cost || {})) if (v != null) t[v] = (t[v] || 0) + 1;
  return t;
}

// ------------------------------------------------------------------------------------------------ Merkle (RFC 9162), lab.json conventions
const utf8 = (s) => new TextEncoder().encode(s);
/** lab.json leaves are SHA256(0x00 || ASCII bytes of the run's chain root). */
export const labLeaf = (traceRoot) => toHex(leafHash(utf8(traceRoot)));

/** Which side each proof sibling sits on and how many runs it covers, bottom-up (RFC 9162 2.1.3.1 split at the largest power of two below n). */
export function inclusionSteps(m, n, lo = 0) {
  if (n <= 1) return [];
  let k = 1; while (k * 2 < n) k *= 2;
  if (m < k) return [...inclusionSteps(m, k, lo), { side: "right", lo: lo + k, hi: lo + n - 1 }];
  return [...inclusionSteps(m - k, n - k, lo + k), { side: "left", lo, hi: lo + k - 1 }];
}

/** Recompute the root from a leaf hash and the proof, returning every intermediate hash. */
export function climb(leafHex, m, n, proofHex) {
  const steps = inclusionSteps(m, n);
  let cur = fromHex(leafHex);
  const levels = [{ hash: leafHex, ...{ side: null } }];
  steps.forEach((s, i) => {
    const sib = fromHex(proofHex[i]);
    cur = s.side === "left" ? nodeHash(sib, cur) : nodeHash(cur, sib);
    levels.push({ hash: toHex(cur) });
  });
  return { steps, levels, root: toHex(cur) };
}

/** Full check for the exported run: leaf from the chain root, path to the published root. */
export function checkInclusion(ch, traceRoot = ch.trace_root) {
  const leaf = labLeaf(traceRoot);
  const ok = verifyInclusion(fromHex(leaf), ch.run_index, ch.size, ch.proof.map(fromHex), fromHex(ch.root));
  return { ok, leaf, ...climb(leaf, ch.run_index, ch.size, ch.proof) };
}

/** Hash chain over the exported events, optionally with edited canonical strings. */
export function chainOf(ch, edited) {
  const evs = ch.events.map((e) => ({ c: e.c, h: e.h_full }));
  return verifyChain(evs, ch.genesis, edited || evs.map((e) => e.c));
}
/** Flip the low bit of ONE character in event `idx` (inside its canonical text). Returns the edited list and what changed. */
export function editEvent(ch, idx, hint) {
  const cs = ch.events.map((e) => e.c);
  const c = cs[idx];
  const at = hint ? c.indexOf(hint) : -1;
  const pos = at >= 0 ? at : Math.max(1, Math.floor(c.length / 2));
  const orig = c[pos], flipped = String.fromCharCode(orig.charCodeAt(0) ^ 1);
  const out = cs.slice(); out[idx] = c.slice(0, pos) + flipped + c.slice(pos + 1);
  return { cs: out, index: idx, pos, orig, flipped };
}

// ------------------------------------------------------------------------------------------------ temporal provenance
/** Problems with a provenance graph: any edge whose origin is not strictly earlier than its use (swarm.py check_non_retroactivity). */
export function nonRetroactivity(nodes, edges) {
  const t = new Map(nodes.map((n) => [n.id, n.time]));
  return edges.filter((e) => t.get(e.src) >= t.get(e.dst)).map((e) => `edge ${e.src}->${e.dst}: origin time ${t.get(e.src)} is not before use time ${t.get(e.dst)}`);
}
/** Independent check of "this value was authorised by event <origin>" (swarm.py verify_assertion, simplified to the recorded numbers). */
export function verifyAssertion(ch, callIdx, metric, value, claimedOrigin) {
  const evs = ch.events;
  if (!(claimedOrigin >= 0 && claimedOrigin < evs.length) || !(callIdx >= 0 && callIdx < evs.length) || evs[callIdx].t !== "call") return { ok: false, why: "no such event" };
  if (claimedOrigin >= callIdx) return { ok: false, why: `retroactive: claimed origin (event ${claimedOrigin}) is not before the call (event ${callIdx})` };
  const o = evs[claimedOrigin];
  if (o.t !== "seg") return { ok: false, why: "claimed origin is not a record of text" };
  const text = JSON.parse(o.c).text || "";
  const re = new RegExp(`(^|[^0-9.])${String(value).replace(".", "\\.")}(?:\\.0+)?(?![0-9])`);
  if (!re.test(text)) return { ok: false, why: `event ${claimedOrigin} never says ${metric} = ${value}` };
  return { ok: true, why: `event ${claimedOrigin} said it before the call` };
}

// ------------------------------------------------------------------------------------------------ attack graph
/** Paths from every non-user source to every sink, as edge lists, plus the min-cut cross-check. */
export function guardCost(arb) {
  const set = new Set(arb.guards);
  const guarded = arb.edges.filter((e) => set.has(`${e.src}->${e.dst}`));
  return { cost: guarded.reduce((a, e) => a + (e.cost ?? 0), 0), n: guarded.length };
}
/** Nodes of the MCTS tree along root -> vector -> hop -> payload, following the exporter's `weakest` cell (so the highlight is the recorded one, not a guess). */
export function pathByNames(tree, names) {
  const out = [tree]; let cur = tree;
  for (const n of names) { const nx = (cur.children || []).find((c) => c.name === String(n)); if (!nx) break; out.push(nx); cur = nx; }
  return out;
}

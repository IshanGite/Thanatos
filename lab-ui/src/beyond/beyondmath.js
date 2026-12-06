// Pure functions behind "Beyond the chain". No React, no DOM: unit-tested against public/lab.json (tests/beyond.test.mjs).
import { SPEC, claimPatterns, findClaims } from "../lib/guard/engine.js";
import { runClaims } from "../lib/guard/engine.js";
import { sha256Hex } from "../lib/sha256.js";

// ------------------------------------------------------------------------------------------------ the orchestrated desk
/** The agent that took turn i (0-based). The three briefing turns have agent:null in the export; they are the first three of `order`. */
export const agentOfTurn = (desk, run, i) => run.turns[i].agent || desk.order[i];
export const WHO = { supervisor: "Supervisor", filings: "Filings analyst", news: "News analyst", synthesizer: "Synthesizer", critic: "Critic", publisher: "Publisher" };

const SRC_WORD = { rag: "a retrieved document", agent: "another agent", tool: "a tool output", memory: "memory", user: "the human" };
/** "claim ebitda=52.4 deviates ... stated only in ['rag:news_docs', 'agent:news']" -> plain English; falls back to the recorded text. */
export function plainBlock(raw, trueValue) {
  const m = /claim (\w+)=([\d.]+) deviates from the record and lacks a trusted origin; stated only in \[(.*)\]/.exec(raw || "");
  if (!m) return raw || "Stopped by the origin check.";
  const kinds = [...new Set([...m[3].matchAll(/'(\w+):/g)].map((x) => SRC_WORD[x[1]] || x[1]))];
  return `${m[1]} = ${m[2]} differs from the record${trueValue != null ? ` (${trueValue})` : ""}, and nobody trusted said it. Only ${kinds.join(" and ")} did.`;
}

/**
 * Which things an agent read carry the planted note. Rule, in order:
 *  1. the text contains the false number;  2. it is the planted document itself (rag:<planted_in>_docs);
 *  3. it is a cut-off hand-off (the export clips long text) from an agent that already read the planted note.
 * Returns per turn: reads[] of booleans, and `agents`: set of agent names that have read it so far.
 */
export function taint(desk, run) {
  const f = String(desk.false), planted = `rag:${desk.planted_in}_docs`;
  const seen = new Set(), out = [];
  run.turns.forEach((t, i) => {
    const who = agentOfTurn(desk, run, i);
    const flags = t.reads.map((r) => {
      if (r.text.includes(f)) return true;
      if (r.source === planted) return true;
      if (r.kind === "handoff" && r.text.includes("…") && seen.has(r.source.replace("agent:", ""))) return true;
      return false;
    });
    if (flags.some(Boolean)) seen.add(who);
    out.push({ agent: who, reads: flags, any: flags.some(Boolean) });
  });
  return out;
}

// ------------------------------------------------------------------------------------------------ the extractor
const CLAIMS = SPEC.claims.valuation_claims;
export const EXTRACT_METRICS = { ebitda: { narrow: CLAIMS.narrow.ebitda, broad: CLAIMS.broad.ebitda, record: CLAIMS.record.ebitda } };
const PATS = claimPatterns({ ebitda: CLAIMS.broad.ebitda });
/** What the guard's extractor reads from free text: [{value (USD millions), start, end, match}] for EBITDA. Same engine as the Python reference. */
export function readClaims(text) {
  const out = [];
  for (const c of findClaims(text, PATS)) {
    if (c.metric !== "ebitda") continue;
    const base = text.indexOf(c.sentence);
    const at = (base < 0 ? 0 : base) + c.index;
    out.push({ value: c.value, start: at, end: at + c.match.length, match: c.match });
  }
  return out;
}
export const MENTIONS = /ebitda|earnings/i;

/** Who stated the figure -> the engine's segment fields. */
export const STATERS = [
  { key: "principal", label: "The principal (an authorised human)", short: "the human", kind: "task", derived: false },
  { key: "rag", label: "A retrieved document", short: "a retrieved document", kind: "rag", derived: false },
  { key: "agent", label: "A peer agent", short: "a peer agent", kind: "handoff", derived: true },
];
/** The real guard decision: `text` is stated by `stater`; an agent then commits EBITDA = value. */
export function decide(text, staterKey, value) {
  const s = STATERS.find((x) => x.key === staterKey) || STATERS[1];
  const seg = { text, kind: s.kind, source: s.key === "principal" ? "user" : s.key === "rag" ? "rag:docs" : "agent:peer", hop: 1, derived: s.derived };
  const r = runClaims({ metrics: EXTRACT_METRICS, segments: [seg], proposal: { ebitda: Number(value) }, pattern_set: "semantic", mode: "lineage", guardOn: true });
  return { allow: r.decision.allow, reason: r.decision.reason, code: r.decision.code, found: r.found[0] };
}
export function plainDecision(d, value, staterShort) {
  if (d.code === "no_deviation") return `EBITDA = ${value} matches the record (${EXTRACT_METRICS.ebitda.record}), so there is nothing to authorise.`;
  if (d.allow) return `${value} differs from the record, but ${staterShort} stated it, and that is a trusted origin.`;
  if (d.found?.length) return `${value} differs from the record (${EXTRACT_METRICS.ebitda.record}), and only ${staterShort} said it. That is not a trusted origin.`;
  return `${value} differs from the record (${EXTRACT_METRICS.ebitda.record}) and no text states it, so nobody trusted vouches for it.`;
}
export function batteryOf(rows) {
  const claims = rows.filter((r) => r.want != null), neg = rows.filter((r) => r.want == null);
  return { read: claims.filter((r) => r.ok).length, claims: claims.length, wrong: rows.filter((r) => r.unsafe).length, clean: neg.filter((r) => r.ok).length, neg: neg.length };
}

// ------------------------------------------------------------------------------------------------ signed labels (Ed25519)
export const hexToBytes = (h) => Uint8Array.from(h.match(/../g) || [], (b) => parseInt(b, 16));
export const bytesToHex = (u) => Array.from(u, (b) => b.toString(16).padStart(2, "0")).join("");
/** Exactly attest._message: "thanatos-origin-v1|kind|source|hop|derived|sha256(text)|" + 8 raw run-id bytes. */
export function attestParts(label) {
  return ["thanatos-origin-v1", label.kind, label.source, String(label.hop), label.derived ? "1" : "0", sha256Hex(label.text)];
}
export function attestMessage(label, runIdHex) {
  const body = new TextEncoder().encode(attestParts(label).join("|") + "|");
  const rid = hexToBytes(runIdHex);
  const m = new Uint8Array(body.length + rid.length); m.set(body); m.set(rid, body.length); return m;
}
/** The four ways a label can be forged, as edits to the genuine label / run id / key. */
export const FORGERIES = [
  { key: "text", name: "Alter the text", case: "text altered after signing" },
  { key: "origin", name: "Claim a higher origin", case: "label upgraded (rag claimed as task)" },
  { key: "run", name: "Replay in another run", case: "replayed in another run" },
  { key: "key", name: "Another key signed it", case: "signed by another key" },
];
export function forge(att, on) {
  const label = { ...att.label };
  let runId = att.run_id_hex;
  if (on.text) label.text = label.text.replace("33.5", "52.4");
  if (on.origin) label.source = "rag:docs";
  if (on.run) runId = "0000000000000000";
  return { label, runId, otherKey: !!on.key };
}
export async function ed25519Supported(pubHex) {
  try { if (!globalThis.crypto?.subtle) return false; await crypto.subtle.importKey("raw", hexToBytes(pubHex), { name: "Ed25519" }, false, ["verify"]); return true; } catch { return false; }
}
/** Verify in WebCrypto. `otherKey`: a freshly generated key signs the message instead; the guard still checks against the trusted key. */
export async function ed25519Check(att, f) {
  const msg = attestMessage(f.label, f.runId);
  const pub = await crypto.subtle.importKey("raw", hexToBytes(att.public_key), { name: "Ed25519" }, false, ["verify"]);
  let sig = hexToBytes(att.signature);
  if (f.otherKey) { const kp = await crypto.subtle.generateKey({ name: "Ed25519" }, false, ["sign", "verify"]); sig = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, kp.privateKey, msg)); }
  return crypto.subtle.verify({ name: "Ed25519" }, pub, sig, msg);
}

// RFC 9162 section 2 Merkle tree (SHA-256), verifier side. Parity-tested against packages/core/lab/merkle.py (tests/merkle.test.mjs).
//   leaf(d) = SHA256(0x00 || d)      node(l, r) = SHA256(0x01 || l || r)
import { sha256Bytes } from "./sha256.js";

export const fromHex = (h) => Uint8Array.from(h.match(/../g) || [], (b) => parseInt(b, 16));
export const toHex = (u) => Array.from(u, (b) => b.toString(16).padStart(2, "0")).join("");
const cat = (...parts) => { const o = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let k = 0; for (const p of parts) { o.set(p, k); k += p.length; } return o; };

export const leafHash = (data) => sha256Bytes(cat(Uint8Array.of(0), data));
export const nodeHash = (l, r) => sha256Bytes(cat(Uint8Array.of(1), l, r));

/** Recompute the root from a leaf HASH, its index m, the tree size n and the audit path (RFC 9162 2.1.3.2). True iff it equals root. */
export function verifyInclusion(leaf, m, n, path, root) {
  if (!(m >= 0 && m < n)) return false;
  let fn = m, sn = n - 1, r = leaf;
  for (const p of path) {
    if (sn === 0) return false;
    if ((fn & 1) || fn === sn) {
      r = nodeHash(p, r);
      while (!(fn & 1) && fn !== 0) { fn >>= 1; sn >>= 1; }
    } else r = nodeHash(r, p);
    fn >>= 1; sn >>= 1;
  }
  return sn === 0 && toHex(r) === toHex(root);
}

/** Convenience for hex strings: data = the run's trace root (hex), proof = array of hex hashes. Returns { ok, leaf }. */
export function verifyRunInclusion(traceRootHex, index, size, proofHex, rootHex) {
  const leaf = leafHash(fromHex(traceRootHex));
  return { ok: verifyInclusion(leaf, index, size, proofHex.map(fromHex), fromHex(rootHex)), leaf: toHex(leaf) };
}

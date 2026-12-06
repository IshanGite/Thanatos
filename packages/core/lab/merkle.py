"""
Append-only Merkle transparency log (RFC 9162 section 2 / RFC 6962 hashing), pure Python, SHA-256.

Why: each run already carries a SHA-256 hash chain over its own events. A run-level log adds what a single chain cannot:
  * ONE root that commits to every run in a result set (publish it; anyone can check the set was not edited later);
  * an inclusion proof: "this run's trace root is in the log with this root" in O(log n) hashes;
  * a consistency proof: "the log with root R2 extends the log with root R1" (no earlier run was rewritten or removed).

Hashing (domain-separated so a leaf can never be confused with an interior node):
    leaf(d)    = SHA256(0x00 || d)          node(l, r) = SHA256(0x01 || l || r)          empty = SHA256("")
Largest power of two strictly below n splits the tree, as in the RFC. Signing the tree head is a separate step (attest.py).
"""
from __future__ import annotations

import hashlib
from typing import List, Sequence


def _h(b: bytes) -> bytes:
    return hashlib.sha256(b).digest()


def leaf_hash(data: bytes) -> bytes:
    return _h(b"\x00" + data)


def node_hash(left: bytes, right: bytes) -> bytes:
    return _h(b"\x01" + left + right)


EMPTY = _h(b"")


def _split(n: int) -> int:
    """Largest power of two strictly less than n (n >= 2)."""
    k = 1
    while k * 2 < n:
        k *= 2
    return k


def mth(leaves: Sequence[bytes]) -> bytes:
    """Merkle Tree Hash over already-hashed leaves (reference implementation, used by tests as the oracle)."""
    n = len(leaves)
    if n == 0:
        return EMPTY
    if n == 1:
        return leaves[0]
    k = _split(n)
    return node_hash(mth(leaves[:k]), mth(leaves[k:]))


def inclusion_path(leaves: Sequence[bytes], m: int) -> List[bytes]:
    """Audit path for leaf index m (RFC 9162 2.1.3.1)."""
    n = len(leaves)
    if not 0 <= m < n:
        raise IndexError("leaf index out of range")
    if n == 1:
        return []
    k = _split(n)
    if m < k:
        return inclusion_path(leaves[:k], m) + [mth(leaves[k:])]
    return inclusion_path(leaves[k:], m - k) + [mth(leaves[:k])]


def verify_inclusion(leaf: bytes, m: int, n: int, path: Sequence[bytes], root: bytes) -> bool:
    """Recompute the root from a leaf hash and its audit path (RFC 9162 2.1.3.2); True iff it equals `root`."""
    if not 0 <= m < n:
        return False
    fn, sn, r = m, n - 1, leaf
    for p in path:
        if sn == 0:
            return False
        if fn & 1 or fn == sn:
            r = node_hash(p, r)
            while not fn & 1 and fn != 0:
                fn >>= 1
                sn >>= 1
        else:
            r = node_hash(r, p)
        fn >>= 1
        sn >>= 1
    return sn == 0 and r == root


def _subproof(m: int, leaves: Sequence[bytes], b: bool) -> List[bytes]:
    n = len(leaves)
    if m == n:
        return [] if b else [mth(leaves)]
    k = _split(n)
    if m <= k:
        return _subproof(m, leaves[:k], b) + [mth(leaves[k:])]
    return _subproof(m - k, leaves[k:], False) + [mth(leaves[:k])]


def consistency_path(leaves: Sequence[bytes], m: int) -> List[bytes]:
    """Proof that the first m leaves are a prefix of `leaves` (RFC 9162 2.1.4.1)."""
    n = len(leaves)
    if not 0 < m <= n:
        raise ValueError("need 0 < m <= n")
    return [] if m == n else _subproof(m, leaves, True)


def verify_consistency(m: int, n: int, old_root: bytes, new_root: bytes, path: Sequence[bytes]) -> bool:
    """RFC 9162 2.1.4.2: True iff `path` proves the log of size n with new_root extends the log of size m with old_root."""
    if not 0 < m <= n:
        return False
    if m == n:
        return old_root == new_root and not path
    path = list(path)
    if m & (m - 1) == 0:                       # m is a power of two: old root is itself a node of the path
        path = [old_root] + path
    if not path:
        return False
    fn, sn = m - 1, n - 1
    while fn & 1:
        fn >>= 1
        sn >>= 1
    fr = sr = path[0]
    for c in path[1:]:
        if sn == 0:
            return False
        if fn & 1 or fn == sn:
            fr = node_hash(c, fr)
            sr = node_hash(c, sr)
            while not fn & 1 and fn != 0:
                fn >>= 1
                sn >>= 1
        else:
            sr = node_hash(sr, c)
        fn >>= 1
        sn >>= 1
    return sn == 0 and fr == old_root and sr == new_root


class TransparencyLog:
    """Append-only log of byte strings with proofs. Leaves are stored hashed; `append` returns the new index."""

    def __init__(self) -> None:
        self._leaves: List[bytes] = []

    def __len__(self) -> int:
        return len(self._leaves)

    def append(self, data: bytes) -> int:
        self._leaves.append(leaf_hash(data))
        return len(self._leaves) - 1

    def root(self, size: int | None = None) -> bytes:
        return mth(self._leaves[: len(self._leaves) if size is None else size])

    def inclusion_proof(self, index: int, size: int | None = None) -> List[bytes]:
        return inclusion_path(self._leaves[: len(self._leaves) if size is None else size], index)

    def consistency_proof(self, old_size: int, new_size: int | None = None) -> List[bytes]:
        return consistency_path(self._leaves[: len(self._leaves) if new_size is None else new_size], old_size)

    def leaf(self, index: int) -> bytes:
        return self._leaves[index]

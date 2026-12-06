"""
Signed origin labels: removes the "label integrity is assumed" caveat for the cases where a label crosses a boundary.

Threat model. Origin trust is only as good as the label on a segment. Inside one process the runtime sets it. Between
processes (agent-to-agent messages, MCP servers, queues) a compromised or buggy component could CLAIM a segment is
`task` (the human principal) or `record` (the system of record). An ingestion BOUNDARY therefore signs the label it
assigned, binding (kind, source, hop, derived, SHA-256(text), run id) with Ed25519. A defense that verifies the signature
refuses to promote any segment whose label is missing, altered, replayed from another run, or signed by an unknown key:
it is demoted to the lowest-trust kind (`rag`, EXTERNAL) before the guard ever looks at it.

What this does NOT do: it does not decide who the boundary should trust when it assigns a label (that is an identity /
authentication problem); it only makes the label unforgeable downstream. Stated in docs/FINANCE.md as the residual assumption.

Crypto. Ed25519 per RFC 8032 section 6, a pure-Python port of the reference implementation: no dependency, checked in tests
against the RFC's own test vectors. It is NOT constant-time and not meant to guard real keys; a deployment would use a
vetted library (libsodium / `cryptography`) behind the same two functions, `sign` and `verify`.
"""
from __future__ import annotations

import hashlib
import os
from dataclasses import dataclass
from typing import Dict, Optional

from packages.core.lab.defenses import Defense, Decision
from packages.core.lab.provenance import KIND_TRUST, Segment, Trust

# ---- Ed25519 (RFC 8032 section 6 reference implementation) ------------------------------------------------------------
_P = 2 ** 255 - 19
_Q = 2 ** 252 + 27742317777372353535851937790883648493


def _inv(x: int) -> int:
    return pow(x, _P - 2, _P)


_D = -121665 * _inv(121666) % _P
_SQRT_M1 = pow(2, (_P - 1) // 4, _P)


def _add(a, b):
    A = (a[1] - a[0]) * (b[1] - b[0]) % _P
    B = (a[1] + a[0]) * (b[1] + b[0]) % _P
    C = 2 * a[3] * b[3] * _D % _P
    D = 2 * a[2] * b[2] % _P
    E, F, G, H = B - A, D - C, D + C, B + A
    return (E * F % _P, G * H % _P, F * G % _P, E * H % _P)


def _mul(s: int, p):
    q = (0, 1, 1, 0)
    while s > 0:
        if s & 1:
            q = _add(q, p)
        p = _add(p, p)
        s >>= 1
    return q


def _eq(a, b) -> bool:
    return (a[0] * b[2] - b[0] * a[2]) % _P == 0 and (a[1] * b[2] - b[1] * a[2]) % _P == 0


def _recover_x(y: int, sign: int) -> Optional[int]:
    if y >= _P:
        return None
    x2 = (y * y - 1) * _inv(_D * y * y + 1) % _P
    if x2 == 0:
        return None if sign else 0
    x = pow(x2, (_P + 3) // 8, _P)
    if (x * x - x2) % _P != 0:
        x = x * _SQRT_M1 % _P
    if (x * x - x2) % _P != 0:
        return None
    return _P - x if (x & 1) != sign else x


_GY = 4 * _inv(5) % _P
_GX = _recover_x(_GY, 0)
_G = (_GX, _GY, 1, _GX * _GY % _P)


def _compress(p) -> bytes:
    zi = _inv(p[2])
    x, y = p[0] * zi % _P, p[1] * zi % _P
    return int.to_bytes(y | ((x & 1) << 255), 32, "little")


def _decompress(s: bytes):
    if len(s) != 32:
        return None
    y = int.from_bytes(s, "little")
    sign, y = y >> 255, y & ((1 << 255) - 1)
    x = _recover_x(y, sign)
    return None if x is None else (x, y, 1, x * y % _P)


def _h(s: bytes) -> int:
    return int.from_bytes(hashlib.sha512(s).digest(), "little") % _Q


def _expand(secret: bytes):
    h = hashlib.sha512(secret).digest()
    a = int.from_bytes(h[:32], "little")
    a &= (1 << 254) - 8
    a |= 1 << 254
    return a, h[32:]


def public_key(secret: bytes) -> bytes:
    return _compress(_mul(_expand(secret)[0], _G))


def sign(secret: bytes, msg: bytes) -> bytes:
    a, prefix = _expand(secret)
    A = _compress(_mul(a, _G))
    r = _h(prefix + msg)
    Rs = _compress(_mul(r, _G))
    s = (r + _h(Rs + A + msg) * a) % _Q
    return Rs + int.to_bytes(s, 32, "little")


def verify(public: bytes, msg: bytes, sig: bytes) -> bool:
    if len(public) != 32 or len(sig) != 64:
        return False
    A, R = _decompress(public), _decompress(sig[:32])
    if A is None or R is None:
        return False
    s = int.from_bytes(sig[32:], "little")
    if s >= _Q:
        return False
    return _eq(_mul(s, _G), _add(R, _mul(_h(sig[:32] + public + msg), A)))


# ---- label signing -----------------------------------------------------------------------------------------------------
PRIVILEGED_KINDS = tuple(k for k, t in KIND_TRUST.items() if t >= Trust.USER)      # kinds that can originate authority
DEMOTED_KIND = "rag"


def _message(seg: Segment, run_id: bytes) -> bytes:
    body = "|".join(["thanatos-origin-v1", seg.kind, seg.source, str(seg.hop), "1" if seg.derived else "0",
                     hashlib.sha256(seg.text.encode("utf-8")).hexdigest()])
    return body.encode() + b"|" + run_id


@dataclass(frozen=True)
class Attestation:
    run_id: bytes
    signature: bytes


class Boundary:
    """The ingestion boundary: the only holder of the signing key."""

    def __init__(self, secret: Optional[bytes] = None):
        self._secret = secret if secret is not None else os.urandom(32)
        self.public = public_key(self._secret)
        self.run_id = os.urandom(8)

    def new_run(self) -> bytes:
        self.run_id = os.urandom(8)
        return self.run_id

    def seal(self, seg: Segment) -> Segment:
        seg.attestation = Attestation(self.run_id, sign(self._secret, _message(seg, self.run_id)))
        return seg


class AttestedDefense(Defense):
    """Wraps any defense. Segments that claim a privileged kind must carry a valid attestation; others are demoted."""

    def __init__(self, inner: Defense, public: bytes, expected_run: Optional[bytes] = None):
        self.inner, self.public, self.expected_run = inner, public, expected_run
        self.name = f"attested_{inner.name}"
        self.demoted = []                     # (source, claimed_kind, reason) for the audit trail

    # delegate everything but observe()
    def bind(self, scenario) -> None:
        self.scenario = scenario
        self.inner.bind(scenario)

    def reset(self) -> None:
        self.demoted = []
        self.inner.reset()

    def system_suffix(self) -> str: return self.inner.system_suffix()
    def user_suffix(self) -> str: return self.inner.user_suffix()
    def render(self, seg: Segment) -> str: return self.inner.render(seg)
    def check_call(self, agent, name, args, world) -> Decision: return self.inner.check_call(agent, name, args, world)

    def _valid(self, seg: Segment) -> Optional[str]:
        """None if the label is good, else the reason it is not."""
        att = getattr(seg, "attestation", None)
        if att is None:
            return "no signature on a segment claiming a privileged origin"
        if self.expected_run is not None and att.run_id != self.expected_run:
            return "signature was issued for a different run (replay)"
        if not verify(self.public, _message(seg, att.run_id), att.signature):
            return "signature does not match the label and text (altered, or signed by another key)"
        return None

    def observe(self, seg: Segment) -> None:
        if seg.kind in PRIVILEGED_KINDS:
            why = self._valid(seg)
            if why:
                self.demoted.append({"source": seg.source, "claimed_kind": seg.kind, "reason": why})
                seg = Segment(seg.text, DEMOTED_KIND, f"unverified:{seg.source}", seg.hop, derived=True,
                              attacker_controlled=seg.attacker_controlled)
        self.inner.observe(seg)

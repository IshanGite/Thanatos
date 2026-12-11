"""Signed attestations for proof certificates and provenance receipts (Ed25519, DSSE envelope as used by in-toto/Sigstore).

The runtime signs each certificate it issues; anyone with the public key can verify it offline, and changing one byte of
the certificate breaks the signature. The private key lives outside the repository (THANATOS_KEY_DIR, default ~/.thanatos).

    .venv/bin/python -m packages.stack.attest pubkey
    .venv/bin/python -m packages.stack.attest verify envelope.json [pubkey.pem]
"""
from __future__ import annotations

import base64
import hashlib
import json
import os
import sys
from pathlib import Path
from typing import Any, Dict, Optional

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

PAYLOAD_TYPE = "application/vnd.thanatos.certificate+json"


def _dir() -> Path:
    return Path(os.environ.get("THANATOS_KEY_DIR", Path.home() / ".thanatos"))


def private_key() -> Ed25519PrivateKey:
    path = _dir() / "signing_key.pem"
    if path.exists():
        return serialization.load_pem_private_key(path.read_bytes(), password=None)
    key = Ed25519PrivateKey.generate()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    os.chmod(path, 0o600)
    return key


def public_pem(key: Optional[Ed25519PrivateKey] = None) -> bytes:
    return (key or private_key()).public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)


def keyid(pem: bytes) -> str:
    return hashlib.sha256(pem).hexdigest()[:16]


def _pae(payload_type: str, body: bytes) -> bytes:
    """DSSE pre-authentication encoding."""
    t = payload_type.encode()
    return b"DSSEv1 %d %s %d %s" % (len(t), t, len(body), body)


def canonical(obj: Any) -> bytes:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), default=str).encode()


def sign(statement: Dict[str, Any], key: Optional[Ed25519PrivateKey] = None) -> Dict[str, Any]:
    key = key or private_key()
    body = canonical(statement)
    sig = key.sign(_pae(PAYLOAD_TYPE, body))
    return {"payloadType": PAYLOAD_TYPE, "payload": base64.b64encode(body).decode(),
            "signatures": [{"keyid": keyid(public_pem(key)), "sig": base64.b64encode(sig).decode()}]}


def verify(envelope: Dict[str, Any], pem: Optional[bytes] = None) -> Dict[str, Any]:
    pem = pem or public_pem()
    pub = serialization.load_pem_public_key(pem)
    assert isinstance(pub, Ed25519PublicKey)
    body = base64.b64decode(envelope["payload"])
    for s in envelope["signatures"]:
        try:
            pub.verify(base64.b64decode(s["sig"]), _pae(envelope["payloadType"], body))
            return {"valid": True, "keyid": s["keyid"], "statement": json.loads(body)}
        except InvalidSignature:
            continue
    return {"valid": False, "keyid": keyid(pem), "statement": None}


if __name__ == "__main__":
    if sys.argv[1:2] == ["pubkey"]:
        sys.stdout.write(public_pem().decode())
    elif sys.argv[1:2] == ["verify"]:
        env = json.loads(Path(sys.argv[2]).read_text())
        pem = Path(sys.argv[3]).read_bytes() if len(sys.argv) > 3 else None
        r = verify(env, pem)
        print("VALID" if r["valid"] else "INVALID", r["keyid"])
        sys.exit(0 if r["valid"] else 1)
    else:
        print(__doc__)

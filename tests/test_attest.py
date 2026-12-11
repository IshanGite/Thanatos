"""Signed certificates: valid as issued, invalid after any change or under another key."""
import base64
import json

import pytest

pytest.importorskip("cryptography")
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey  # noqa: E402

from packages.stack import attest  # noqa: E402


def test_sign_verify_tamper_and_wrong_key(tmp_path, monkeypatch):
    monkeypatch.setenv("THANATOS_KEY_DIR", str(tmp_path))
    cert = {"run": "r1", "decision": {"allow": False}, "receipts": {"false_citations": 3}}
    env = attest.sign(cert)
    assert attest.verify(env)["valid"] and attest.verify(env)["statement"] == cert
    body = json.loads(base64.b64decode(env["payload"]))
    body["decision"]["allow"] = True
    forged = {**env, "payload": base64.b64encode(attest.canonical(body)).decode()}
    assert not attest.verify(forged)["valid"]
    other = attest.public_pem(Ed25519PrivateKey.generate())
    assert not attest.verify(env, other)["valid"]
    assert (tmp_path / "signing_key.pem").stat().st_mode & 0o077 == 0

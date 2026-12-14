from __future__ import annotations

import asyncio
import hashlib
from datetime import datetime, timedelta, timezone

import httpx
import pytest

from app.database import SessionLocal
from app.models import Application, InstallerAsset
from app.services.installer_verification import (
    VerificationResult,
    needs_verification,
    verify_installer,
)

BODY = b"freevault installer bytes" * 1024
SHA = hashlib.sha256(BODY).hexdigest()
MIRROR = "https://github.com/yasinsk23/freevault/releases/download/mirror-ollama/ollama.exe"


def _asset(**overrides) -> InstallerAsset:
    values = {
        "platform": "windows",
        "architecture": "x64",
        "version": "0.40.22",
        "file_name": "ollama.exe",
        "mirror_url": MIRROR,
        "sha256": SHA,
        "size_bytes": len(BODY),
        "verified_at": datetime.now(timezone.utc),
    }
    values.update(overrides)
    return InstallerAsset(**values)


def _client(handler) -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


def _verify(asset: InstallerAsset, handler) -> VerificationResult:
    async def run() -> VerificationResult:
        async with _client(handler) as client:
            return await verify_installer(asset, client=client, max_bytes=10 * 1024 * 1024)

    return asyncio.run(run())


def test_needs_verification_respects_ttl_and_missing_digest():
    recent = _asset(verified_at=datetime.now(timezone.utc))
    stale = _asset(verified_at=datetime.now(timezone.utc) - timedelta(days=8))
    unverified = _asset(verified_at=None)
    no_digest = _asset(sha256=None, verified_at=None)

    assert needs_verification(recent) is False
    assert needs_verification(stale) is True
    assert needs_verification(unverified) is True
    assert needs_verification(no_digest) is False
    assert needs_verification(recent, ttl_hours=0) is True


def test_verify_accepts_matching_size_and_digest():
    result = _verify(_asset(), lambda request: httpx.Response(200, content=BODY))
    assert result.ok is True
    assert result.integrity is False
    assert result.sha256 == SHA
    assert result.size_bytes == len(BODY)
    assert result.verified_at is not None


def test_verify_flags_digest_changed():
    result = _verify(
        _asset(), lambda request: httpx.Response(200, content=BODY + b"tampered")
    )
    assert result.ok is False
    assert result.integrity is True
    assert result.sha256 != SHA


def test_verify_flags_size_changed():
    result = _verify(
        _asset(size_bytes=len(BODY) + 1),
        lambda request: httpx.Response(200, content=BODY),
    )
    assert result.ok is False
    assert result.integrity is True
    assert "Size changed" in result.message


def test_verify_reports_missing_mirror_and_http_errors():
    missing = _verify(_asset(mirror_url=None), lambda request: httpx.Response(200))
    assert missing.ok is False and missing.integrity is True

    not_found = _verify(_asset(), lambda request: httpx.Response(404))
    assert not_found.ok is False
    assert not_found.integrity is False
    assert "HTTP 404" in not_found.message


def test_verify_reports_transport_errors_without_integrity_failure():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("mirror offline", request=request)

    result = _verify(_asset(), handler)
    assert result.ok is False
    assert result.integrity is False
    assert "Could not download" in result.message


def _clear_ollama() -> None:
    with SessionLocal() as db:
        application = db.query(Application).filter(Application.slug == "ollama").one_or_none()
        if application is not None:
            db.query(InstallerAsset).filter(
                InstallerAsset.application_id == application.id
            ).delete()
            db.commit()


@pytest.fixture(autouse=True)
def clean_installers():
    _clear_ollama()
    yield
    _clear_ollama()


def _stored_asset(**overrides) -> int:
    with SessionLocal() as db:
        application = db.query(Application).filter(Application.slug == "ollama").one()
        values = {
            "platform": "windows",
            "architecture": "x64",
            "version": "0.40.22-test",
            "file_name": "ollama.exe",
            "mirror_url": MIRROR,
            "sha256": SHA,
            "size_bytes": len(BODY),
            "storage": "github",
            "release_tag": "mirror-ollama-test",
            "license_policy": "mirror-allowed",
            "redistribution_approved": True,
            "status": "available",
            "verified_at": datetime.now(timezone.utc) - timedelta(days=30),
        }
        values.update(overrides)
        asset = InstallerAsset(application_id=application.id, **values)
        db.add(asset)
        db.commit()
        db.refresh(asset)
        return asset.id


def test_stale_public_download_is_reverified_before_redirect(client, monkeypatch):
    asset_id = _stored_asset()

    async def fake_verify(asset, **_kwargs):
        return VerificationResult(True, SHA, len(BODY), "ok")

    monkeypatch.setattr("app.routers.installers.verify_installer", fake_verify)

    response = client.get(f"/api/installers/{asset_id}/download", follow_redirects=False)
    assert response.status_code == 302
    assert response.headers["location"] == MIRROR

    with SessionLocal() as db:
        asset = db.get(InstallerAsset, asset_id)
        assert asset.status == "available"
        assert asset.verified_at is not None


def test_integrity_failure_takes_asset_out_of_service(client, monkeypatch):
    asset_id = _stored_asset()

    async def fake_verify(asset, **_kwargs):
        return VerificationResult(
            False, "f" * 64, len(BODY), "SHA-256 digest does not match.", True
        )

    monkeypatch.setattr("app.routers.installers.verify_installer", fake_verify)

    response = client.get(f"/api/installers/{asset_id}/download", follow_redirects=False)
    assert response.status_code == 409

    with SessionLocal() as db:
        asset = db.get(InstallerAsset, asset_id)
        assert asset.status == "unavailable"
        assert asset.verified_at is None

    assert client.get(f"/api/installers/{asset_id}/download").status_code == 404


def test_transport_failure_returns_503_and_keeps_asset(client, monkeypatch):
    asset_id = _stored_asset()

    async def fake_verify(asset, **_kwargs):
        return VerificationResult(False, None, None, "mirror offline", False)

    monkeypatch.setattr("app.routers.installers.verify_installer", fake_verify)

    response = client.get(f"/api/installers/{asset_id}/download", follow_redirects=False)
    assert response.status_code == 503

    with SessionLocal() as db:
        asset = db.get(InstallerAsset, asset_id)
        assert asset.status == "available"


def test_admin_can_force_verification(client, admin_headers, monkeypatch):
    asset_id = _stored_asset()

    async def fake_verify(asset, **_kwargs):
        return VerificationResult(True, SHA, len(BODY), "Size and SHA-256 match.")

    monkeypatch.setattr("app.routers.installers.verify_installer", fake_verify)

    assert client.post(f"/api/admin/installers/{asset_id}/verify").status_code == 401

    response = client.post(
        f"/api/admin/installers/{asset_id}/verify", headers=admin_headers
    )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["ok"] is True
    assert payload["sha256"] == SHA
    assert payload["status"] == "available"
    assert payload["verified_at"] is not None


def test_admin_verification_requires_a_mirror(client, admin_headers):
    asset_id = _stored_asset(mirror_url=None, sha256=None, status="pending")

    response = client.post(
        f"/api/admin/installers/{asset_id}/verify", headers=admin_headers
    )
    assert response.status_code == 422

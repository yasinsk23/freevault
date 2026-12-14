from __future__ import annotations

import pytest

from app.database import SessionLocal
from app.models import Application, InstallerAsset
from app.services.installers import (
    InstallerValidationError,
    normalize_architecture,
    normalize_platform,
    normalize_sha256,
    resolve_license_policy,
)

SHA = "a" * 64
MIRROR = "https://github.com/yasinsk23/freevault/releases/download/mirror-ollama/ollama.exe"


def _clear(slug: str = "ollama") -> None:
    with SessionLocal() as db:
        application = db.query(Application).filter(Application.slug == slug).one_or_none()
        if application is not None:
            db.query(InstallerAsset).filter(
                InstallerAsset.application_id == application.id
            ).delete()
            db.commit()


@pytest.fixture(autouse=True)
def clean_installers():
    _clear()
    yield
    _clear()


def _create(client, admin_headers, **overrides):
    payload = {
        "slug": "ollama",
        "platform": "windows",
        "architecture": "x64",
        "version": "0.40.22",
        "file_name": "ollama-setup.exe",
        "official_url": "https://ollama.com/download/OllamaSetup.exe",
        "status": "available",
    }
    payload.update(overrides)
    return client.post("/api/admin/installers", json=payload, headers=admin_headers)


def test_policy_and_normalisation_helpers():
    assert resolve_license_policy("MIT")[0] == "mirror-allowed"
    assert resolve_license_policy("GPL-3.0-only")[0] == "mirror-allowed"
    assert resolve_license_policy(None)[0] == "official-only"
    assert resolve_license_policy("Proprietary")[0] == "official-only"

    assert normalize_platform("Win64") == "windows"
    assert normalize_platform("darwin") == "macos"
    assert normalize_architecture("AMD64") == "x64"
    assert normalize_architecture("aarch64") == "arm64"
    assert normalize_sha256("  " + "B" * 64 + "  ") == "b" * 64

    with pytest.raises(InstallerValidationError):
        normalize_platform("solaris")
    with pytest.raises(InstallerValidationError):
        normalize_architecture("mips")
    with pytest.raises(InstallerValidationError):
        normalize_sha256("not-a-hash")


def test_admin_routes_require_token(client):
    assert client.get("/api/admin/installers").status_code == 401
    response = client.post(
        "/api/admin/installers",
        json={
            "slug": "ollama",
            "platform": "windows",
            "version": "1.0.0",
            "file_name": "ollama.exe",
        },
    )
    assert response.status_code == 401


def test_official_only_asset_is_not_exposed_as_installable(client, admin_headers):
    response = _create(client, admin_headers)
    assert response.status_code == 201, response.text
    payload = response.json()
    assert payload["license_policy"] == "mirror-allowed"
    assert payload["redistribution_approved"] is False
    assert payload["official_url"].startswith("https://")

    listing = client.get("/api/apps/ollama/installers").json()
    assert listing == {"items": [], "total": 0}
    assert client.get(f"/api/installers/{payload['id']}/download").status_code == 404

    detail = client.get("/api/apps/ollama").json()
    assert detail["installers"] == []


def test_approved_mirror_becomes_installable_and_redirects(client, admin_headers):
    created = _create(client, admin_headers).json()
    response = client.patch(
        f"/api/admin/installers/{created['id']}",
        json={
            "mirror_url": MIRROR,
            "sha256": SHA,
            "size_bytes": 123456789,
            "storage": "github",
            "release_tag": "mirror-ollama-0.40.22",
            "redistribution_approved": True,
        },
        headers=admin_headers,
    )
    assert response.status_code == 200, response.text
    asset = response.json()
    assert asset["redistribution_approved"] is True
    assert asset["verified_at"] is not None

    listing = client.get("/api/apps/ollama/installers").json()
    assert listing["total"] == 1
    item = listing["items"][0]
    assert item["sha256"] == SHA
    assert item["size_bytes"] == 123456789
    assert item["download_url"] == f"/api/installers/{created['id']}/download"
    assert "mirror_url" not in item

    redirect = client.get(f"/api/installers/{created['id']}/download", follow_redirects=False)
    assert redirect.status_code == 302
    assert redirect.headers["location"] == MIRROR

    detail = client.get("/api/apps/ollama").json()
    assert len(detail["installers"]) == 1


@pytest.mark.parametrize(
    "overrides",
    [
        {"redistribution_approved": True},
        {"redistribution_approved": True, "mirror_url": MIRROR},
        {"mirror_url": MIRROR},
        {"mirror_url": MIRROR, "sha256": "abc"},
        {"mirror_url": "http://example.org/ollama.exe", "sha256": SHA},
        {"sha256": "z" * 64},
    ],
)
def test_unsafe_installer_records_are_rejected(client, admin_headers, overrides):
    response = _create(client, admin_headers, **overrides)
    assert response.status_code == 422, response.text


def test_same_build_is_upserted_instead_of_duplicated(client, admin_headers):
    first = _create(client, admin_headers)
    assert first.status_code == 201
    second = _create(client, admin_headers, file_name="ollama-setup-v2.exe")
    assert second.status_code == 200
    assert second.json()["id"] == first.json()["id"]
    assert second.json()["file_name"] == "ollama-setup-v2.exe"

    listing = client.get("/api/admin/installers", headers=admin_headers).json()
    assert len(listing) == 1


def test_delete_removes_installer(client, admin_headers):
    created = _create(client, admin_headers).json()
    response = client.delete(
        f"/api/admin/installers/{created['id']}", headers=admin_headers
    )
    assert response.status_code == 204
    assert client.get("/api/installers/%s/download" % created["id"]).status_code == 404
    assert client.get("/api/admin/installers", headers=admin_headers).json() == []


def test_unknown_application_is_not_found(client, admin_headers):
    response = _create(client, admin_headers, slug="does-not-exist")
    assert response.status_code == 404

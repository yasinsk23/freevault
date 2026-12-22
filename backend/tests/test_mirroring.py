from __future__ import annotations

import hashlib
from datetime import datetime, timezone

import httpx
import pytest

from app.config import settings
from app.database import SessionLocal
from app.integrations.github import GitHubRateLimitError
from app.models import Application, InstallerAsset
from app.services.mirroring import (
    MirrorError,
    build_release_tag,
    detect_architecture,
    download_installer,
    mirror_applications,
    select_installer_asset,
)
from app.services.storage import StoredInstaller, sha256_bytes

INSTALLER = b"MZ" + b"rufus-installer" * 500
DIGEST = hashlib.sha256(INSTALLER).hexdigest()
VERSION = "4.9"
TAG = "mirror-rufus-4.9-windows-universal"


def _release(assets, *, tag=VERSION, draft=False, prerelease=False):
    return {
        "version": tag,
        "name": tag,
        "url": f"https://github.com/pbatard/rufus/releases/tag/v{tag}",
        "published_at": datetime(2026, 12, 1, tzinfo=timezone.utc),
        "draft": draft,
        "prerelease": prerelease,
        "assets": assets,
    }


def _asset(name, *, digest=None, size=None, content_type="application/octet-stream"):
    return {
        "name": name,
        "size": len(INSTALLER) if size is None else size,
        "content_type": content_type,
        "digest": digest,
        "download_url": f"https://downloads.example/{name}",
    }


class FakeGitHub:
    def __init__(self, releases=None, error=None):
        self.releases = releases or []
        self.error = error
        self.calls: list[tuple[str, str]] = []

    async def get_releases(self, owner, name):
        self.calls.append((owner, name))
        if self.error:
            raise self.error
        return self.releases


class FakeStorage:
    name = "github"

    def __init__(self):
        self.uploaded = []
        self.fail = False

    async def upload_mirror(self, bundle):
        if self.fail:
            from app.services.storage import StorageError

            raise StorageError("boom")
        self.uploaded.append(bundle)
        return StoredInstaller(
            backend="github",
            download_url=f"https://github.com/mirror/releases/download/{bundle.tag}/{bundle.file_name}",
            storage_path=f"{bundle.tag}/{bundle.file_name}",
            size_bytes=len(bundle.data),
            sha256=sha256_bytes(bundle.data),
            release_tag=bundle.tag,
        )

    async def delete(self, storage_path):
        return True


def download_client(body=INSTALLER) -> httpx.AsyncClient:
    async def handler(request):
        return httpx.Response(
            200,
            content=body,
            headers={
                "content-type": "application/octet-stream",
                "content-length": str(len(body)),
            },
        )

    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


def _clear(slug="rufus"):
    with SessionLocal() as db:
        application = db.query(Application).filter(Application.slug == slug).one_or_none()
        if application is not None:
            db.query(InstallerAsset).filter(
                InstallerAsset.application_id == application.id
            ).delete()
            db.commit()


@pytest.fixture(autouse=True)
def clean_assets(client):
    _clear()
    yield
    _clear()


def test_asset_selection_prefers_native_installer():
    release = _release(
        [
            _asset("rufus-4.9-arm64.exe"),
            _asset("rufus-4.9_x86.exe"),
            _asset("rufus-4.9.exe"),
            _asset("rufus-4.9.zip"),
            _asset("rufus-4.9.exe.sha256"),
            _asset("rufus-4.9.pdb"),
        ]
    )
    selected = select_installer_asset(release, "windows", "x64")
    assert selected is not None
    assert selected.asset["name"] == "rufus-4.9.exe"
    assert selected.architecture is None

    msi_release = _release([_asset("rufus-4.9.exe"), _asset("rufus-4.9.msi")])
    assert select_installer_asset(msi_release, "windows").asset["name"] == "rufus-4.9.msi"

    assert select_installer_asset(_release([_asset("rufus-4.9.zip")]), "windows") is None
    assert select_installer_asset(_release([]), "windows") is None


def test_select_android_apk():
    android = _release(
        [
            _asset("app-arm64-v8a-release.apk"),
            _asset("app-armeabi-v7a-release.apk"),
            _asset("app-universal.apk"),
            _asset("app-source.zip"),
        ]
    )
    selected = select_installer_asset(android, "android", "arm64")
    assert selected is not None
    assert selected.asset["name"] == "app-universal.apk"
    assert selected.architecture is None

    universal = _release([_asset("app-universal.apk")])
    assert select_installer_asset(universal, "android").asset["name"] == "app-universal.apk"

    mixed = _release(
        [
            _asset("app-x86_64-release.apk"),
            _asset("app-arm64-v8a-release.apk"),
            _asset("app-universal.apk"),
        ]
    )
    assert select_installer_asset(mixed, "android").asset["name"] == "app-universal.apk"

    arm_only = _release(
        [_asset("app-x86_64-release.apk"), _asset("app-arm64-v8a-release.apk")]
    )
    assert (
        select_installer_asset(arm_only, "android").asset["name"]
        == "app-arm64-v8a-release.apk"
    )


def test_ignores_beta_and_nightly_builds():
    release = _release(
        [
            _asset("App-1.0-beta-setup.exe"),
            _asset("App-1.0-setup-x64.exe"),
        ]
    )
    assert (
        select_installer_asset(release, "windows", "x64").asset["name"]
        == "App-1.0-setup-x64.exe"
    )

    preview_only = _release([_asset("App-1.0-beta-setup.exe")])
    assert select_installer_asset(preview_only, "windows", "x64") is None


def test_detect_architecture():
    assert detect_architecture("App-win64.exe") == "x64"
    assert detect_architecture("App-aarch64.dmg") == "arm64"
    assert detect_architecture("App-x86.msi") == "x86"
    assert detect_architecture("HandBrake-1.11.2-x86_64-Win_GUI.exe") == "x64"
    assert detect_architecture("App-arm64-v8a-release.apk") == "arm64"
    assert detect_architecture("App-armeabi-v7a-release.apk") == "armv7"
    assert detect_architecture("Bravearm64Universal.apk") is None
    assert detect_architecture("Natron-2.5.0-MacOSX106-Universal-i386-x86_64.dmg") is None
    assert detect_architecture("App.exe") is None


def test_build_release_tag_is_safe():
    assert build_release_tag("rufus", "v4.9", "windows", "x64") == "mirror-rufus-v4.9-windows-x64"
    assert build_release_tag("my app", "1.0+build", "linux", "arm64") == (
        "mirror-my-app-1.0-build-linux-arm64"
    )


async def test_mirror_creates_pending_unapproved_record(client):
    fake = FakeGitHub(
        [
            _release(
                [
                    _asset("rufus-4.9.exe", digest=f"sha256:{DIGEST}"),
                    _asset("rufus-4.9-arm64.exe"),
                ]
            )
        ]
    )
    storage = FakeStorage()
    http = download_client()
    with SessionLocal() as db:
        result = await mirror_applications(
            db,
            ["rufus"],
            github=fake,
            storage=storage,
            download_client=http,
        )
        db.commit()
    await http.aclose()

    assert fake.calls == [("pbatard", "rufus")]
    assert result["summary"]["mirrored"] == 1
    assert result["summary"]["pending_approval"] == 1
    item = result["results"][0]
    assert item["status"] == "mirrored"
    assert item["sha256"] == DIGEST
    assert item["file_name"] == "rufus-4.9.exe"
    assert item["download_url"].endswith(f"{TAG}/rufus-4.9.exe")

    with SessionLocal() as db:
        asset = db.query(InstallerAsset).filter(InstallerAsset.release_tag == TAG).one()
        assert asset.status == "pending"
        assert asset.redistribution_approved is False
        assert asset.verified_at is None
        assert asset.license_policy == "mirror-allowed"
        assert asset.storage == "github"
        assert asset.size_bytes == len(INSTALLER)
        assert "Pending administrator approval" in asset.notes
    assert storage.uploaded[0].file_name == "rufus-4.9.exe"
    assert storage.uploaded[0].slug == "rufus"

    detail = client.get("/api/apps/rufus").json()
    assert detail["installers"] == []


async def test_digest_mismatch_blocks_upload():
    fake = FakeGitHub(
        [_release([_asset("rufus-4.9.exe", digest="sha256:" + "0" * 64)])]
    )
    storage = FakeStorage()
    client = download_client()
    with SessionLocal() as db:
        result = await mirror_applications(
            db, ["rufus"], github=fake, storage=storage, download_client=client
        )
    await client.aclose()

    assert result["results"][0]["status"] == "error"
    assert "SHA-256" in result["results"][0]["reason"]
    assert storage.uploaded == []
    with SessionLocal() as db:
        assert db.query(InstallerAsset).count() == 0


async def test_size_mismatch_blocks_upload():
    fake = FakeGitHub(
        [_release([_asset("rufus-4.9.exe", digest=f"sha256:{DIGEST}", size=len(INSTALLER) + 1)])]
    )
    storage = FakeStorage()
    client = download_client()
    with SessionLocal() as db:
        result = await mirror_applications(
            db, ["rufus"], github=fake, storage=storage, download_client=client
        )
    await client.aclose()

    assert result["results"][0]["status"] == "error"
    assert "bytes" in result["results"][0]["reason"]
    assert storage.uploaded == []


async def test_existing_build_is_skipped_unless_forced():
    release = _release([_asset("rufus-4.9.exe", digest=f"sha256:{DIGEST}")])
    client = download_client()

    with SessionLocal() as db:
        first = await mirror_applications(
            db, ["rufus"], github=FakeGitHub([release]), storage=FakeStorage(), download_client=client
        )
        second = await mirror_applications(
            db, ["rufus"], github=FakeGitHub([release]), storage=FakeStorage(), download_client=client
        )
    assert first["results"][0]["status"] == "mirrored"
    assert second["results"][0]["status"] == "skipped"
    assert second["results"][0]["asset_id"] == first["results"][0]["asset_id"]

    forced_storage = FakeStorage()
    with SessionLocal() as db:
        forced = await mirror_applications(
            db,
            ["rufus"],
            github=FakeGitHub([release]),
            storage=forced_storage,
            download_client=client,
            force=True,
        )
    await client.aclose()
    assert forced["results"][0]["status"] == "mirrored"
    assert len(forced_storage.uploaded) == 1
    with SessionLocal() as db:
        assert db.query(InstallerAsset).count() == 1


async def test_license_gate_skips_mirroring(monkeypatch):
    from app.services import mirroring

    monkeypatch.setattr(
        mirroring, "resolve_license_policy", lambda spdx: ("official-only", "Not allowed.")
    )
    storage = FakeStorage()
    client = download_client()
    with SessionLocal() as db:
        result = await mirror_applications(
            db, ["rufus"], github=FakeGitHub([]), storage=storage, download_client=client
        )
    await client.aclose()
    assert result["results"][0]["status"] == "skipped"
    assert "Not allowed" in result["results"][0]["reason"]
    assert storage.uploaded == []


async def test_rate_limit_aborts_remaining_applications():
    fake = FakeGitHub(error=GitHubRateLimitError("GitHub API rate limit reached"))
    client = download_client()
    with SessionLocal() as db:
        result = await mirror_applications(
            db,
            ["rufus", "obs-studio"],
            github=fake,
            storage=FakeStorage(),
            download_client=client,
        )
    await client.aclose()
    assert result["results"][0]["status"] == "error"
    assert "rate limit" in result["results"][0]["reason"]
    assert len(result["results"]) == 1


async def test_unknown_application_and_dry_run():
    client = download_client()
    with SessionLocal() as db:
        missing = await mirror_applications(
            db, ["nope"], github=FakeGitHub([]), storage=FakeStorage(), download_client=client
        )
        release = _release([_asset("rufus-4.9.exe")])
        dry = await mirror_applications(
            db,
            ["rufus"],
            github=FakeGitHub([release]),
            storage=FakeStorage(),
            download_client=client,
            dry_run=True,
        )
    await client.aclose()
    assert missing["results"][0]["status"] == "error"
    assert missing["results"][0]["reason"] == "Application not found."
    assert dry["results"][0]["status"] == "dry_run"
    assert dry["results"][0]["file_name"] == "rufus-4.9.exe"


async def test_download_cap_is_enforced():
    client = download_client()
    with pytest.raises(MirrorError, match="mirror cap"):
        await download_installer(
            "https://downloads.example/big.exe",
            client=client,
            max_bytes=10,
        )
    await client.aclose()


async def test_storage_failure_is_reported():
    class Failing(FakeStorage):
        def __init__(self):
            super().__init__()
            self.fail = True

    release = _release([_asset("rufus-4.9.exe")])
    client = download_client()
    with SessionLocal() as db:
        result = await mirror_applications(
            db, ["rufus"], github=FakeGitHub([release]), storage=Failing(), download_client=client
        )
    await client.aclose()
    assert result["results"][0]["status"] == "error"
    assert "Storage upload failed" in result["results"][0]["reason"]
    with SessionLocal() as db:
        assert db.query(InstallerAsset).count() == 0


def test_discovery_endpoint_requires_admin_and_valid_platform(client, admin_headers, monkeypatch):
    assert client.post("/api/admin/installers/discover", json={"slugs": ["rufus"]}).status_code == 401

    response = client.post(
        "/api/admin/installers/discover",
        json={"slugs": ["rufus"], "platform": "solaris"},
        headers=admin_headers,
    )
    assert response.status_code == 422


def test_discovery_endpoint_reports_unconfigured_storage(client, admin_headers, monkeypatch):
    monkeypatch.setattr(settings, "installer_mirror_repo", None)
    response = client.post(
        "/api/admin/installers/discover",
        json={"slugs": ["rufus"]},
        headers=admin_headers,
    )
    assert response.status_code == 503
    assert "INSTALLER_MIRROR_REPO" in response.json()["detail"]

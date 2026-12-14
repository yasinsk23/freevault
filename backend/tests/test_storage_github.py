from __future__ import annotations

import hashlib
import json

import httpx
import pytest

from app.config import settings
from app.services.storage import (
    GitHubReleaseStorage,
    MirrorBundle,
    StorageError,
    get_installer_storage,
    parse_mirror_repo,
)
from app.services.storage.github import sanitize_file_name

INSTALLER = b"fake-installer-bytes" * 10
DIGEST = hashlib.sha256(INSTALLER).hexdigest()


class FakeGitHub:
    """Minimal in-memory GitHub Releases API used by the storage tests."""

    def __init__(self, *, fail_first_upload: bool = False):
        self.releases: dict[str, dict] = {}
        self.uploads: list[dict] = []
        self._next_id = 100
        self.fail_first_upload = fail_first_upload
        self.deleted_assets: list[int] = []

    def new_id(self) -> int:
        self._next_id += 1
        return self._next_id

    async def handler(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        method = request.method

        if method == "GET" and "/releases/tags/" in path:
            tag = path.rsplit("/", 1)[-1]
            release = self.releases.get(tag)
            if release is None:
                return httpx.Response(404, json={"message": "Not Found"})
            return httpx.Response(200, json=release)

        if method == "POST" and path.endswith("/releases"):
            body = json.loads(request.content)
            tag = body["tag_name"]
            if tag in self.releases:
                return httpx.Response(422, json={"message": "Validation Failed"})
            release = {
                "id": self.new_id(),
                "tag_name": tag,
                "name": body.get("name") or tag,
                "assets": [],
            }
            self.releases[tag] = release
            return httpx.Response(201, json=release)

        if method == "DELETE" and "/releases/assets/" in path:
            asset_id = int(path.rsplit("/", 1)[-1])
            if self.fail_first_upload:
                self.fail_first_upload = False
                return httpx.Response(500, json={"message": "Server Error"})
            self.deleted_assets.append(asset_id)
            for release in self.releases.values():
                release["assets"] = [
                    asset for asset in release["assets"] if asset["id"] != asset_id
                ]
            return httpx.Response(204)

        if method == "POST" and path.endswith("/assets"):
            if self.fail_first_upload:
                self.fail_first_upload = False
                return httpx.Response(500, json={"message": "Server Error"})
            release_id = int(path.split("/releases/")[1].split("/")[0])
            name = request.url.params["name"]
            release = next(
                (item for item in self.releases.values() if item["id"] == release_id),
                None,
            )
            if release is None:
                return httpx.Response(404, json={"message": "Not Found"})
            asset = {
                "id": self.new_id(),
                "name": name,
                "browser_download_url": (
                    f"https://github.com/test-org/mirror/releases/download/"
                    f"{release['tag_name']}/{name}"
                ),
            }
            release["assets"].append(asset)
            self.uploads.append(
                {
                    "tag": release["tag_name"],
                    "name": name,
                    "content_type": request.headers.get("content-type"),
                    "body": request.content,
                }
            )
            return httpx.Response(201, json=asset)

        return httpx.Response(404, json={"message": "Unhandled"})

    def client(self) -> httpx.AsyncClient:
        return httpx.AsyncClient(transport=httpx.MockTransport(self.handler))


def storage_for(fake: FakeGitHub) -> GitHubReleaseStorage:
    return GitHubReleaseStorage(
        "test-org",
        "mirror",
        token="test-token",
        api_url="https://api.test",
        uploads_url="https://uploads.test",
        client=fake.client(),
    )


def bundle(**overrides) -> MirrorBundle:
    values = {
        "tag": "mirror-vlc-3.0.21-windows-x64",
        "file_name": "vlc-3.0.21-win64.exe",
        "data": INSTALLER,
        "content_type": "application/vnd.microsoft.portable-executable",
        "slug": "vlc",
        "version": "3.0.21",
        "platform": "windows",
        "architecture": "x64",
        "source_url": "https://get.videolan.org/vlc/3.0.21/win64/vlc-3.0.21-win64.exe",
        "license_spdx": "GPL-2.0-or-later",
    }
    values.update(overrides)
    return MirrorBundle(**values)


def test_parse_mirror_repo():
    assert parse_mirror_repo("yasinsk23/freevault") == ("yasinsk23", "freevault")
    assert parse_mirror_repo(" /yasinsk23/freevault/ ") == ("yasinsk23", "freevault")
    assert parse_mirror_repo("freevault") is None
    assert parse_mirror_repo(None) is None
    assert parse_mirror_repo("owner/") is None


def test_factory_requires_mirror_repository(monkeypatch):
    monkeypatch.setattr(settings, "installer_mirror_repo", None)
    with pytest.raises(StorageError):
        get_installer_storage()

    monkeypatch.setattr(settings, "installer_mirror_repo", "test-org/mirror")
    backend = get_installer_storage()
    assert isinstance(backend, GitHubReleaseStorage)
    assert backend.owner == "test-org"
    assert backend.repo == "mirror"


def test_sanitize_file_name():
    assert sanitize_file_name("VLC 3.0.21 win64.exe") == "VLC.3.0.21.win64.exe"
    assert sanitize_file_name("../../evil.exe") == "evil.exe"
    with pytest.raises(StorageError):
        sanitize_file_name("   ")


async def test_upload_creates_release_and_returns_public_url():
    fake = FakeGitHub()
    backend = storage_for(fake)
    try:
        stored = await backend.upload(bundle())
    finally:
        await backend.aclose()

    assert stored.backend == "github"
    assert stored.sha256 == DIGEST
    assert stored.size_bytes == len(INSTALLER)
    assert stored.storage_path == "mirror-vlc-3.0.21-windows-x64/vlc-3.0.21-win64.exe"
    assert stored.download_url.endswith("/mirror-vlc-3.0.21-windows-x64/vlc-3.0.21-win64.exe")
    assert fake.uploads[0]["body"] == INSTALLER
    assert fake.uploads[0]["content_type"] == "application/vnd.microsoft.portable-executable"
    assert "mirror-vlc-3.0.21-windows-x64" in fake.releases


async def test_upload_reuses_release_and_replaces_same_asset():
    fake = FakeGitHub()
    backend = storage_for(fake)
    try:
        await backend.upload(bundle())
        first_asset_id = fake.releases["mirror-vlc-3.0.21-windows-x64"]["assets"][0]["id"]
        await backend.upload(bundle(data=b"second-build"))
    finally:
        await backend.aclose()

    release = fake.releases["mirror-vlc-3.0.21-windows-x64"]
    assert len(release["assets"]) == 1
    assert first_asset_id in fake.deleted_assets
    assert fake.uploads[-1]["body"] == b"second-build"


async def test_upload_mirror_writes_checksums_and_metadata():
    fake = FakeGitHub()
    backend = storage_for(fake)
    try:
        stored = await backend.upload_mirror(bundle())
    finally:
        await backend.aclose()

    names = [upload["name"] for upload in fake.uploads]
    assert names == ["vlc-3.0.21-win64.exe", "SHA256SUMS", "metadata.json"]

    sums = next(item for item in fake.uploads if item["name"] == "SHA256SUMS")
    assert sums["body"].decode() == f"{stored.sha256}  vlc-3.0.21-win64.exe\n"

    metadata = json.loads(
        next(item for item in fake.uploads if item["name"] == "metadata.json")["body"]
    )
    assert metadata["application"] == "vlc"
    assert metadata["sha256"] == stored.sha256
    assert metadata["size_bytes"] == len(INSTALLER)
    assert metadata["platform"] == "windows"
    assert metadata["license"] == "GPL-2.0-or-later"


async def test_failed_upload_is_retried():
    fake = FakeGitHub(fail_first_upload=True)
    backend = storage_for(fake)
    try:
        stored = await backend.upload(bundle())
    finally:
        await backend.aclose()
    assert stored.sha256 == DIGEST


async def test_delete_removes_asset_and_reports_missing_entries():
    fake = FakeGitHub()
    backend = storage_for(fake)
    try:
        stored = await backend.upload(bundle())
        assert await backend.delete(stored.storage_path) is True
        assert fake.releases["mirror-vlc-3.0.21-windows-x64"]["assets"] == []
        assert await backend.delete(stored.storage_path) is False
        assert await backend.delete("mirror-missing/thing.exe") is False
    finally:
        await backend.aclose()


@pytest.mark.parametrize("tag", ["bad tag", "../escape", "", "-leading"])
async def test_invalid_release_tag_is_rejected(tag):
    backend = storage_for(FakeGitHub())
    try:
        with pytest.raises(StorageError):
            await backend.upload(bundle(tag=tag))
    finally:
        await backend.aclose()


async def test_upload_reports_github_errors():
    class AlwaysFailing(FakeGitHub):
        async def handler(self, request):
            if request.method == "GET":
                return httpx.Response(404, json={"message": "Not Found"})
            return httpx.Response(403, json={"message": "Resource not accessible by integration"})

    backend = storage_for(AlwaysFailing())
    try:
        with pytest.raises(StorageError, match="Resource not accessible"):
            await backend.upload(bundle())
    finally:
        await backend.aclose()

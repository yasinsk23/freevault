"""GitHub Releases installer storage.

Each mirrored build lives in its own release whose tag encodes the build, for
example ``mirror-vlc-3.0.21-windows-x64``. Besides the installer, the release
carries ``SHA256SUMS`` and ``metadata.json`` so a download can be verified
without trusting the database.

Uploads authenticate with a token that only needs ``contents: write``. In CI
that is the built-in ``GITHUB_TOKEN``; a backend worker can use a fine-grained
PAT restricted to the mirror repository.
"""

from __future__ import annotations

import asyncio
import re
from dataclasses import replace
from typing import Any

import httpx

from ...config import settings
from .base import (
    InstallerStorage,
    MirrorBundle,
    StorageConflictError,
    StorageError,
    StoredInstaller,
    build_metadata,
    build_sha256sums,
    sha256_bytes,
)

TAG_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$")
FILE_NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$")

MAX_ASSET_BYTES = 2 * 1024 * 1024 * 1024  # GitHub's per-file release limit.


def sanitize_file_name(raw: str) -> str:
    """GitHub rewrites unsupported characters, so normalise before uploading."""

    name = raw.strip().replace(" ", ".")
    name = re.sub(r"[^A-Za-z0-9._-]+", "-", name)
    name = name.strip(".-")
    if not name:
        raise StorageError("Installer file name is empty after sanitising.")
    if not FILE_NAME_RE.match(name):
        raise StorageError(f"Invalid installer file name: {raw!r}")
    return name


class GitHubReleaseStorage(InstallerStorage):
    name = "github"

    def __init__(
        self,
        owner: str,
        repo: str,
        token: str | None = None,
        *,
        api_url: str | None = None,
        uploads_url: str | None = None,
        timeout: float | None = None,
        client: httpx.AsyncClient | None = None,
    ) -> None:
        if not owner or not repo:
            raise StorageError("GitHub storage requires a repository owner and name.")
        self.owner = owner
        self.repo = repo
        self.token = token if token is not None else settings.github_token
        self.api_url = (api_url or settings.github_api_url).rstrip("/")
        self.uploads_url = (uploads_url or settings.github_uploads_url).rstrip("/")
        self.timeout = timeout or settings.github_timeout_seconds
        self._client = client
        self._owns_client = client is None

    async def __aenter__(self) -> "GitHubReleaseStorage":
        await self._ensure_client()
        return self

    async def __aexit__(self, exc_type, exc, tb) -> None:
        await self.aclose()

    async def aclose(self) -> None:
        if self._owns_client and self._client is not None:
            await self._client.aclose()
        self._client = None

    async def _ensure_client(self) -> httpx.AsyncClient:
        if self._client is None:
            headers = {
                "Accept": "application/vnd.github+json",
                "X-GitHub-Api-Version": "2022-11-28",
                "User-Agent": "FreeVault-Mirror/1.0",
            }
            if self.token:
                headers["Authorization"] = f"Bearer {self.token}"
            self._client = httpx.AsyncClient(
                headers=headers,
                timeout=httpx.Timeout(self.timeout, connect=min(10.0, self.timeout)),
                follow_redirects=True,
            )
            self._owns_client = True
        return self._client

    def _repo_api(self) -> str:
        return f"{self.api_url}/repos/{self.owner}/{self.repo}"

    async def _request(self, method: str, url: str, **kwargs: Any) -> httpx.Response:
        client = await self._ensure_client()
        last_error: Exception | None = None
        for attempt in range(3):
            try:
                response = await client.request(method, url, **kwargs)
            except httpx.HTTPError as exc:
                last_error = exc
                if attempt < 2:
                    await asyncio.sleep(1.5 * (attempt + 1))
                    continue
                raise StorageError(f"GitHub storage could not be reached: {exc}") from exc

            if response.status_code == 429 or (
                response.status_code == 403
                and response.headers.get("X-RateLimit-Remaining") == "0"
            ):
                if attempt < 2:
                    await asyncio.sleep(2.0 * (attempt + 1))
                    continue
                raise StorageError("GitHub storage rate limit reached; retry later.")
            if response.status_code >= 500:
                last_error = StorageError(f"GitHub storage returned {response.status_code}.")
                if attempt < 2:
                    await asyncio.sleep(1.5 * (attempt + 1))
                    continue
                raise last_error
            return response
        raise StorageError(str(last_error or "Unknown GitHub storage error"))

    @staticmethod
    def _error_detail(response: httpx.Response) -> str:
        try:
            payload = response.json()
        except ValueError:
            return response.text[:300]
        if isinstance(payload, dict):
            return str(
                payload.get("message")
                or payload.get("errors")
                or payload.get("documentation_url")
                or payload
            )[:300]
        return str(payload)[:300]

    async def _get_release(self, tag: str) -> dict[str, Any] | None:
        response = await self._request("GET", f"{self._repo_api()}/releases/tags/{tag}")
        if response.status_code == 404:
            return None
        if response.status_code >= 400:
            raise StorageError(
                f"Could not look up release {tag}: {self._error_detail(response)}"
            )
        return response.json()

    async def _create_release(self, bundle: MirrorBundle) -> dict[str, Any]:
        payload = {
            "tag_name": bundle.tag,
            "name": bundle.release_name or bundle.tag,
            "body": bundle.release_body
            or f"FreeVault mirror of {bundle.slug or 'an application'} {bundle.version}.",
            "draft": False,
            "prerelease": False,
            "generate_release_notes": False,
        }
        response = await self._request(
            "POST", f"{self._repo_api()}/releases", json=payload
        )
        if response.status_code == 422:
            # A concurrent workflow may have created it between GET and POST.
            existing = await self._get_release(bundle.tag)
            if existing is not None:
                return existing
            raise StorageError(
                f"GitHub rejected the release tag {bundle.tag}: {self._error_detail(response)}"
            )
        if response.status_code >= 400:
            raise StorageError(
                f"Could not create release {bundle.tag}: {self._error_detail(response)}"
            )
        return response.json()

    async def _ensure_release(self, bundle: MirrorBundle) -> dict[str, Any]:
        release = await self._get_release(bundle.tag)
        if release is None:
            release = await self._create_release(bundle)
        return release

    async def _delete_asset(self, asset: dict[str, Any]) -> None:
        asset_id = asset.get("id")
        if not asset_id:
            return
        response = await self._request(
            "DELETE", f"{self._repo_api()}/releases/assets/{asset_id}"
        )
        if response.status_code >= 400 and response.status_code != 404:
            raise StorageError(
                f"Could not replace existing asset: {self._error_detail(response)}"
            )

    async def upload(self, bundle: MirrorBundle) -> StoredInstaller:
        if not TAG_RE.match(bundle.tag):
            raise StorageError(
                "Release tags may only contain letters, digits, dots, dashes, and underscores."
            )
        if len(bundle.data) > MAX_ASSET_BYTES:
            raise StorageError("Installer exceeds GitHub's 2 GiB per-file release limit.")

        file_name = sanitize_file_name(bundle.file_name)
        digest = sha256_bytes(bundle.data)
        release = await self._ensure_release(bundle)
        release_id = release.get("id")
        if not release_id:
            raise StorageError("GitHub returned a release without an id.")

        for asset in release.get("assets") or []:
            if asset.get("name") == file_name:
                await self._delete_asset(asset)
                break

        response = await self._request(
            "POST",
            f"{self.uploads_url}/repos/{self.owner}/{self.repo}/releases/{release_id}/assets",
            params={"name": file_name},
            content=bundle.data,
            headers={
                "Content-Type": bundle.content_type,
                "Accept": "application/vnd.github+json",
            },
        )
        if response.status_code >= 400:
            detail = self._error_detail(response)
            if response.status_code in {409, 422}:
                raise StorageConflictError(f"GitHub refused the upload: {detail}")
            raise StorageError(f"GitHub upload failed: {detail}")

        asset = response.json()
        download_url = asset.get("browser_download_url") or (
            f"https://github.com/{self.owner}/{self.repo}/releases/download/"
            f"{bundle.tag}/{file_name}"
        )
        return StoredInstaller(
            backend=self.name,
            download_url=download_url,
            storage_path=f"{bundle.tag}/{file_name}",
            size_bytes=len(bundle.data),
            sha256=digest,
            release_tag=bundle.tag,
        )

    async def upload_mirror(self, bundle: MirrorBundle) -> StoredInstaller:
        """Upload the installer together with its checksum and metadata files."""

        stored = await self.upload(bundle)
        sums = build_sha256sums(
            sanitize_file_name(bundle.file_name), stored.sha256
        )
        await self.upload(
            replace(
                bundle,
                file_name="SHA256SUMS",
                data=sums,
                content_type="text/plain; charset=utf-8",
            )
        )
        metadata = build_metadata(bundle, stored.sha256)
        await self.upload(
            replace(
                bundle,
                file_name="metadata.json",
                data=metadata,
                content_type="application/json",
            )
        )
        return stored

    async def delete(self, storage_path: str) -> bool:
        if "/" not in storage_path:
            raise StorageError("storage_path must look like '<tag>/<file name>'.")
        tag, file_name = storage_path.split("/", 1)
        release = await self._get_release(tag)
        if release is None:
            return False
        for asset in release.get("assets") or []:
            if asset.get("name") == file_name:
                await self._delete_asset(asset)
                return True
        return False

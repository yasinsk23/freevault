"""Thin, retry-aware GitHub REST client used by background discovery."""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from typing import Any

import httpx

from ..config import settings


class GitHubError(RuntimeError):
    pass


class GitHubRateLimitError(GitHubError):
    pass


def _parse_date(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(timezone.utc)
    except ValueError:
        return None


class GitHubClient:
    def __init__(self, token: str | None = None, timeout: float | None = None):
        self.token = token if token is not None else settings.github_token
        self.timeout = timeout or settings.github_timeout_seconds
        self._client: httpx.AsyncClient | None = None

    async def __aenter__(self) -> "GitHubClient":
        headers = {
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "FreeVault-Discovery/1.0",
        }
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        self._client = httpx.AsyncClient(
            base_url=settings.github_api_url,
            headers=headers,
            timeout=self.timeout,
            follow_redirects=True,
        )
        return self

    async def __aexit__(self, exc_type, exc, tb) -> None:
        if self._client:
            await self._client.aclose()
            self._client = None

    async def _get(self, path: str, params: dict[str, Any] | None = None) -> Any:
        if self._client is None:
            raise RuntimeError("GitHubClient must be used as an async context manager")

        last_error: Exception | None = None
        for attempt in range(3):
            try:
                response = await self._client.get(path, params=params)
            except httpx.HTTPError as exc:
                last_error = exc
                if attempt < 2:
                    await asyncio.sleep(1.5 * (attempt + 1))
                    continue
                raise GitHubError(f"GitHub could not be reached: {exc}") from exc

            if response.status_code == 404:
                return None
            if response.status_code in {403, 429}:
                remaining = response.headers.get("X-RateLimit-Remaining")
                reset = response.headers.get("X-RateLimit-Reset")
                message = "GitHub API rate limit reached"
                if remaining == "0" or response.status_code == 429:
                    if reset:
                        message += f" (resets at epoch {reset})"
                    raise GitHubRateLimitError(message)
                raise GitHubError(f"GitHub denied the request ({response.status_code}).")
            if response.status_code >= 500:
                last_error = GitHubError(f"GitHub returned {response.status_code}.")
                if attempt < 2:
                    await asyncio.sleep(1.5 * (attempt + 1))
                    continue
                raise last_error
            if response.status_code >= 400:
                raise GitHubError(f"GitHub request failed ({response.status_code}).")
            return response.json()

        raise GitHubError(str(last_error or "Unknown GitHub error"))

    async def search_repositories(
        self, query: str, *, per_page: int = 10, sort: str = "stars"
    ) -> list[dict[str, Any]]:
        payload = await self._get(
            "/search/repositories",
            params={"q": query, "per_page": max(1, min(per_page, 30)), "sort": sort, "order": "desc"},
        )
        if not payload:
            return []
        return payload.get("items", [])

    async def get_latest_release(self, owner: str, name: str) -> dict[str, Any] | None:
        payload = await self._get(f"/repos/{owner}/{name}/releases/latest")
        if not payload:
            return None
        return self._normalize_release(payload)

    @staticmethod
    def _normalize_release(payload: dict[str, Any]) -> dict[str, Any]:
        return {
            "version": payload.get("tag_name") or payload.get("name"),
            "name": payload.get("name"),
            "url": payload.get("html_url"),
            "published_at": _parse_date(payload.get("published_at")),
            "notes": (payload.get("body") or "")[:4000] or None,
            "draft": bool(payload.get("draft")),
            "prerelease": bool(payload.get("prerelease")),
            "assets": [
                {
                    "name": asset.get("name"),
                    "size": asset.get("size"),
                    "content_type": asset.get("content_type"),
                    "digest": asset.get("digest"),
                    "download_url": asset.get("browser_download_url"),
                }
                for asset in (payload.get("assets") or [])
                if asset.get("name")
            ],
        }

    async def get_releases(
        self, owner: str, name: str, *, per_page: int = 15
    ) -> list[dict[str, Any]]:
        payload = await self._get(
            f"/repos/{owner}/{name}/releases",
            params={"per_page": max(1, min(per_page, 30))},
        )
        if not payload:
            return []
        return [self._normalize_release(item) for item in payload]

    async def get_repository(self, owner: str, name: str) -> dict[str, Any] | None:
        return await self._get(f"/repos/{owner}/{name}")

    async def get_readme_text(self, owner: str, name: str) -> str | None:
        """Return the repository README as plain text, when available."""
        payload = await self._get(f"/repos/{owner}/{name}/readme")
        if not payload:
            return None
        content = payload.get("content")
        if not content:
            return None
        try:
            import base64

            raw = base64.b64decode(content).decode("utf-8", "ignore")
        except (ValueError, TypeError):
            return None
        return raw[:20000]

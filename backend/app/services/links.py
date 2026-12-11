from __future__ import annotations

import asyncio
from dataclasses import dataclass
from urllib.parse import urlparse

import httpx


@dataclass
class LinkCheckResult:
    url: str
    ok: bool
    status_code: int | None
    error: str | None = None


async def check_link(client: httpx.AsyncClient, url: str) -> LinkCheckResult:
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"}:
        return LinkCheckResult(url, False, None, "Unsupported URL scheme")
    try:
        response = await client.get(url, headers={"User-Agent": "FreeVault-LinkMonitor/1.0"})
        return LinkCheckResult(
            url,
            response.status_code < 400,
            response.status_code,
            None if response.status_code < 400 else f"HTTP {response.status_code}",
        )
    except httpx.HTTPError as exc:
        return LinkCheckResult(url, False, None, str(exc)[:300])


async def check_links(
    urls: list[str], *, timeout: float = 8.0, concurrency: int = 6
) -> dict[str, LinkCheckResult]:
    if not urls:
        return {}
    semaphore = asyncio.Semaphore(concurrency)
    unique_urls = list(dict.fromkeys(url for url in urls if url))
    results: dict[str, LinkCheckResult] = {}

    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:

        async def limited(url: str) -> None:
            async with semaphore:
                results[url] = await check_link(client, url)

        await asyncio.gather(*(limited(url) for url in unique_urls))
    return results

from __future__ import annotations

import json
from pathlib import Path

from app import direct_downloads


def test_catalog_loader_validates_urls_and_extensions(tmp_path, monkeypatch):
    catalog_file = tmp_path / "direct_downloads.json"
    catalog_file.write_text(
        json.dumps(
            {
                "rufus": [
                    {
                        "platform": "windows",
                        "architecture": "x64",
                        "version": "v4.17",
                        "file_name": "rufus-4.17.exe",
                        "size_bytes": 2000000,
                        "sha256": "a" * 64,
                        "url": "https://github.com/pbatard/rufus/releases/download/v4.17/rufus-4.17.exe",
                        "release_url": "https://github.com/pbatard/rufus/releases/tag/v4.17",
                        "source": "GitHub",
                    },
                    {
                        "platform": "linux",
                        "architecture": "x64",
                        "version": "v4.17",
                        "file_name": "rufus-4.17-linux-x64.tar.xz",
                        "size_bytes": 3000000,
                        "url": "https://example.com/rufus-4.17-linux-x64.tar.xz",
                    },
                    {
                        "platform": "windows",
                        "architecture": "x64",
                        "version": "v4.17",
                        "file_name": "notes.txt",
                        "url": "https://github.com/pbatard/rufus/releases/download/v4.17/notes.txt",
                    },
                    {
                        "platform": "windows",
                        "architecture": "x64",
                        "version": "v4.17",
                        "file_name": "rufus-4.17.exe",
                        "url": "http://example.com/rufus-4.17.exe",
                    },
                    {
                        "platform": "source",
                        "architecture": "universal",
                        "version": "v4.17",
                        "file_name": "rufus-v4.17.zip",
                        "url": "https://github.com/pbatard/rufus/archive/refs/tags/v4.17.zip",
                        "source": "GitHub source archive",
                        "artifact": "source",
                    },
                    {
                        "platform": "ios",
                        "architecture": "universal",
                        "version": "1.0",
                        "file_name": "app.ipa",
                        "url": "https://example.com/app.ipa",
                    },
                ]
            }
        ),
        encoding="utf-8",
    )
    monkeypatch.setattr(direct_downloads, "CATALOG_FILE", catalog_file)
    direct_downloads._catalog.cache_clear()
    try:
        catalog = direct_downloads._catalog()
    finally:
        direct_downloads._catalog.cache_clear()

    assert list(catalog) == ["rufus"]
    assert len(catalog["rufus"]) == 3
    assert catalog["rufus"][0]["file_name"] == "rufus-4.17.exe"
    assert catalog["rufus"][0]["source"] == "GitHub"
    assert catalog["rufus"][1]["file_name"] == "rufus-4.17-linux-x64.tar.xz"
    assert catalog["rufus"][2]["artifact"] == "source"
    assert catalog["rufus"][2]["platform"] == "source"


def test_catalog_loader_preserves_optional_variant(tmp_path, monkeypatch):
    catalog_file = tmp_path / "direct_downloads.json"
    catalog_file.write_text(
        json.dumps(
            {
                "bitchord": [
                    {
                        "platform": "android",
                        "architecture": "arm64",
                        "variant": "Android TV",
                        "version": "v1.11.1",
                        "file_name": "BitChordTV-v1.11.1_arm64-v8a.apk",
                        "url": "https://github.com/kushagrasinghx/BitChord/releases/download/v1.11.1/BitChordTV-v1.11.1_arm64-v8a.apk",
                    }
                ]
            }
        ),
        encoding="utf-8",
    )
    monkeypatch.setattr(direct_downloads, "CATALOG_FILE", catalog_file)
    direct_downloads._catalog.cache_clear()
    try:
        catalog = direct_downloads._catalog()
    finally:
        direct_downloads._catalog.cache_clear()

    assert catalog["bitchord"][0]["variant"] == "Android TV"


def test_prune_downloads_prefers_universal_and_drops_extra_arm64_splits():
    items = [
        {"platform": "android", "architecture": "arm64", "file_name": "app-arm64.apk"},
        {"platform": "android", "architecture": "armv7", "file_name": "app-armv7.apk"},
        {"platform": "android", "architecture": "universal", "file_name": "app.apk"},
        {"platform": "android", "architecture": "arm64", "variant": "TV", "file_name": "tv-arm64.apk"},
        {"platform": "android", "architecture": "universal", "variant": "TV", "file_name": "tv.apk"},
        {"platform": "android", "architecture": "arm64", "variant": "Split", "file_name": "split-arm64.apk"},
        {"platform": "android", "architecture": "armv7", "variant": "Split", "file_name": "split-armv7.apk"},
        {"platform": "macos", "architecture": "arm64", "file_name": "app-arm64.dmg"},
        {"platform": "macos", "architecture": "universal", "file_name": "app.dmg"},
    ]

    pruned = direct_downloads.prune_downloads(items)
    names = {(item.get("variant"), item["file_name"]) for item in pruned}

    assert names == {
        (None, "app.apk"),
        ("TV", "tv.apk"),
        ("Split", "split-arm64.apk"),
        (None, "app.dmg"),
    }
    assert all(
        not (item["platform"] == "android" and item["architecture"] == "arm64" and item.get("variant") is None)
        for item in pruned
    )


def test_catalog_covers_the_whole_seeded_catalog():
    from app.seed_curated import CURATED_APPS
    from app.seed_data import APPS
    from app.seed_extra import EXTRA_APPS

    direct_downloads._catalog.cache_clear()
    try:
        catalog = direct_downloads._catalog()
    finally:
        direct_downloads._catalog.cache_clear()

    slugs = {item["slug"] for item in [*APPS, *EXTRA_APPS, *CURATED_APPS]}
    assert len(slugs) == 395
    assert slugs <= set(catalog)
    assert all(catalog.values())


def test_curated_android_downloads_match_catalog():
    root = Path(__file__).resolve().parents[2]
    curated = json.loads(
        (root / "scripts" / "curated_android_downloads.json").read_text(
            encoding="utf-8"
        )
    )
    direct_downloads._catalog.cache_clear()
    try:
        catalog = direct_downloads._catalog()
    finally:
        direct_downloads._catalog.cache_clear()

    for slug, items in curated.items():
        android = [
            item for item in catalog[slug] if item["platform"] == "android"
        ]
        assert len(android) == len(items)
        for actual, expected in zip(android, items):
            assert {key: actual.get(key) for key in expected} == expected


def test_application_detail_includes_direct_publisher_links(client, monkeypatch):
    entry = {
        "platform": "macos",
        "architecture": "universal",
        "version": "v4.17",
        "file_name": "rufus-4.17.dmg",
        "size_bytes": 3000000,
        "sha256": "b" * 64,
        "url": "https://github.com/pbatard/rufus/releases/download/v4.17/rufus-4.17.dmg",
        "release_url": "https://github.com/pbatard/rufus/releases/tag/v4.17",
        "source": None,
        "artifact": None,
    }
    monkeypatch.setattr(
        direct_downloads, "_catalog", lambda: {"rufus": [entry]}
    )

    payload = client.get("/api/apps/rufus").json()

    assert payload["direct_downloads"] == [entry]

    source_entry = {
        **entry,
        "platform": "source",
        "architecture": "universal",
        "file_name": "rufus-v4.17.zip",
        "url": "https://github.com/pbatard/rufus/archive/refs/tags/v4.17.zip",
        "source": "GitHub source archive",
        "artifact": "source",
    }
    monkeypatch.setattr(
        direct_downloads, "_catalog", lambda: {"rufus": [source_entry]}
    )

    source_payload = client.get("/api/apps/rufus").json()

    assert source_payload["direct_downloads"] == [source_entry]

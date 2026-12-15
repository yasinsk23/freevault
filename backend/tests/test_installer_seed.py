from __future__ import annotations

import pytest

from app.database import SessionLocal
from app.installer_seed import CURATED_INSTALLERS, seed_installers
from app.models import InstallerAsset


@pytest.fixture(autouse=True)
def clean_installers(client):
    with SessionLocal() as db:
        db.query(InstallerAsset).delete()
        db.commit()
    yield
    with SessionLocal() as db:
        db.query(InstallerAsset).delete()
        db.commit()


def test_curated_installers_are_well_formed():
    assert len(CURATED_INSTALLERS) >= 7
    assert any(item["slug"] == "rufus" for item in CURATED_INSTALLERS)
    tags = {item["release_tag"] for item in CURATED_INSTALLERS}
    assert len(tags) == len(CURATED_INSTALLERS)
    for item in CURATED_INSTALLERS:
        assert len(item["sha256"]) == 64
        assert item["size_bytes"] > 0
        assert item["platform"] in {"windows", "macos", "linux", "android"}
        assert item["mirror_url"].startswith("https://")
        assert item["release_tag"] in item["mirror_url"]
        assert item["file_name"] in item["mirror_url"]


def test_seed_installers_creates_approved_records_once():
    with SessionLocal() as db:
        first = seed_installers(db)
        second = seed_installers(db)

        assert first["created"] == len(CURATED_INSTALLERS)
        assert first["skipped"] == 0
        assert second["created"] == 0
        assert second["existing"] == len(CURATED_INSTALLERS)

        rows = db.query(InstallerAsset).all()
        assert len(rows) == len(CURATED_INSTALLERS)
        assert all(row.status == "available" for row in rows)
        assert all(row.redistribution_approved for row in rows)
        assert all(row.verified_at is not None for row in rows)
        assert all(row.license_policy == "mirror-allowed" for row in rows)


def test_seeded_installers_are_public_and_redirect(client, monkeypatch):
    monkeypatch.setattr("app.routers.installers.needs_verification", lambda asset: False)
    rufus = next(item for item in CURATED_INSTALLERS if item["slug"] == "rufus")
    with SessionLocal() as db:
        seed_installers(db)

    listing = client.get("/api/apps/rufus/installers").json()
    assert listing["total"] == 1
    item = listing["items"][0]
    assert item["sha256"] == rufus["sha256"]
    assert item["size_bytes"] == rufus["size_bytes"]
    assert item["download_url"] == f"/api/installers/{item['id']}/download"

    redirect = client.get(item["download_url"], follow_redirects=False)
    assert redirect.status_code == 302
    assert redirect.headers["location"] == rufus["mirror_url"]

    detail = client.get("/api/apps/rufus").json()
    assert len(detail["installers"]) == 1

    unknown = client.get("/api/installers/999999/download")
    assert unknown.status_code == 404


def test_seed_skips_missing_applications(monkeypatch):
    from app import installer_seed

    monkeypatch.setattr(
        installer_seed,
        "CURATED_INSTALLERS",
        [{**CURATED_INSTALLERS[0], "slug": "not-in-catalog"}],
    )
    with SessionLocal() as db:
        result = seed_installers(db)
    assert result == {"created": 0, "existing": 0, "skipped": 1}

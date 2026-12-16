from datetime import datetime, timedelta, timezone

from app.services.trust import _build


def test_trust_evidence_is_attached_to_cards_and_detail(client):
    card = client.get("/api/apps", params={"page_size": 1}).json()["items"][0]
    trust = card["trust"]
    assert trust["status"] in {"verified", "partial", "pending", "outdated", "failed"}
    assert trust["label"]
    assert [item["key"] for item in trust["dimensions"]] == [
        "metadata",
        "license",
        "source",
        "integrity",
    ]
    for dimension in trust["dimensions"]:
        assert dimension["name"]
        assert dimension["status"]
        assert dimension["status_label"]
        assert dimension["details"]

    disclaimer = trust["disclaimer"].lower()
    assert "not a malware scan" in disclaimer
    assert "security certification" in disclaimer
    for forbidden in ("malware-free", "virus-free", "100% safe", "security certified"):
        assert forbidden not in disclaimer

    detail = client.get(f"/api/apps/{card['slug']}").json()
    assert detail["trust"]["status"] == trust["status"]
    assert detail["trust"]["dimensions"] == trust["dimensions"]


def test_trust_marks_old_evidence_as_outdated(client):
    from app.database import SessionLocal
    from app.models import Application

    with SessionLocal() as db:
        app = db.query(Application).filter(Application.slug == "rufus").one()
        now = datetime.now(timezone.utc)
        current = _build(app, now)
        later = _build(app, now + timedelta(days=400))
        assert current["status"] in {"verified", "partial"}
        if current["status"] == "verified":
            assert later["status"] == "outdated"
        assert later["checked_at"] == current["checked_at"]


def test_release_radar_feed_paginates_and_filters(client):
    first = client.get("/api/releases", params={"page_size": 5})
    assert first.status_code == 200
    payload = first.json()
    assert payload["total"] >= 200
    assert len(payload["items"]) == 5
    assert payload["total_pages"] >= 2
    assert payload["generated_at"]
    for item in payload["items"]:
        assert item["version"]
        assert item["application"]["slug"]
        assert item["fetched_at"]
        assert item["application"]["trust"]["status"]

    second = client.get("/api/releases", params={"page_size": 5, "page": 2}).json()
    assert {item["id"] for item in second["items"]}.isdisjoint(
        {item["id"] for item in payload["items"]}
    )

    filtered = client.get(
        "/api/releases", params={"q": "rufus", "page_size": 30}
    ).json()
    assert filtered["total"] >= 1
    assert all("rufus" in item["application"]["name"].lower() for item in filtered["items"])

    recent = client.get("/api/releases", params={"since_days": 30, "page_size": 60}).json()
    cutoff = datetime.now(timezone.utc) - timedelta(days=30)

    def parse(value):
        parsed = datetime.fromisoformat(value)
        return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)

    for item in recent["items"]:
        published = item["published_at"]
        fetched = item["fetched_at"]
        assert (published and parse(published) >= cutoff) or (
            published is None and parse(fetched) >= cutoff
        )

    assert client.get("/api/releases", params={"page": 0}).status_code == 422
    assert client.get("/api/releases", params={"page_size": 500}).status_code == 422


def test_alternatives_cover_curated_groups_with_published_apps(client):
    response = client.get("/api/alternatives")
    assert response.status_code == 200
    groups = response.json()
    assert len(groups) >= 10
    assert {group["product"] for group in groups} >= {
        "Adobe Photoshop",
        "Microsoft Office",
        "ChatGPT Plus",
    }
    matched = [group for group in groups if group["apps"]]
    assert matched
    for group in groups:
        assert group["summary"]
        assert len(group["apps"]) <= 6
        for app in group["apps"]:
            assert app["verification_status"] == "published"
            assert app["trust"]["status"]


def test_compare_endpoint_validates_and_returns_shared_facts(client):
    apps = client.get("/api/apps", params={"page_size": 2}).json()["items"]
    slugs = ",".join(app["slug"] for app in apps)
    response = client.get("/api/compare", params={"slugs": slugs})
    assert response.status_code == 200
    payload = response.json()
    assert [item["slug"] for item in payload["items"]] == [app["slug"] for app in apps]
    for item in payload["items"]:
        assert "description" in item
        assert isinstance(item["features"], list)
        assert isinstance(item["limitations"], list)
        assert isinstance(item["mirror_count"], int)
        assert isinstance(item["direct_download_count"], int)
        assert isinstance(item["checksum_count"], int)
    assert isinstance(payload["shared_platforms"], list)
    assert isinstance(payload["shared_software_types"], list)
    assert isinstance(payload["shared_tags"], list)

    assert client.get("/api/compare", params={"slugs": apps[0]["slug"]}).status_code == 422
    assert (
        client.get(
            "/api/compare",
            params={"slugs": "a,b,c,d,e"},
        ).status_code
        == 422
    )
    assert (
        client.get(
            "/api/compare", params={"slugs": "rufus,does-not-exist"}
        ).status_code
        == 404
    )


def test_suggestion_receipt_and_admin_suggestions(client, admin_headers):
    from sqlalchemy import delete, select

    from app.database import SessionLocal
    from app.models import Application, Suggestion

    with SessionLocal() as db:
        existing = db.scalar(select(Application).where(Application.slug == "rufus"))
        repository_url = existing.repository_url

    try:
        response = client.post("/api/suggestions", json={"repository": "pbatard/rufus"})
        assert response.status_code == 200
        payload = response.json()
        assert payload["status"] == "duplicate"
        assert payload["id"]
        assert payload["created_at"]

        receipt = client.get(f"/api/suggestions/{payload['id']}")
        assert receipt.status_code == 200
        receipt_payload = receipt.json()
        assert receipt_payload["id"] == payload["id"]
        assert receipt_payload["status"] == "duplicate"
        assert receipt_payload["slug"] == "rufus"
        assert receipt_payload["url"] == "/apps/rufus"

        assert client.get("/api/suggestions/999999").status_code == 404

        assert client.get("/api/admin/suggestions").status_code == 401
        admin_list = client.get("/api/admin/suggestions", headers=admin_headers)
        assert admin_list.status_code == 200
        assert any(
            entry["id"] == payload["id"] and entry["repository_full_name"] == "pbatard/rufus"
            for entry in admin_list.json()
        )
    finally:
        with SessionLocal() as db:
            db.execute(delete(Suggestion).where(Suggestion.repository_url == repository_url))
            db.commit()

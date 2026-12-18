from sqlalchemy import delete

from app.database import SessionLocal
from app.models import Rating


def _clear() -> None:
    with SessionLocal() as db:
        db.execute(delete(Rating).where(Rating.client_id.like("test-rating-%")))


def test_rating_lifecycle_and_update(client):
    slug = "rufus"
    client_id = "test-rating-client-1"
    _clear()
    try:
        initial = client.get(f"/api/apps/{slug}/ratings", params={"client_id": client_id})
        assert initial.status_code == 200
        assert initial.json()["user_rating"] is None

        created = client.post(
            f"/api/apps/{slug}/ratings",
            json={
                "score": 4,
                "feedback": "Test rating:  works well.",
                "client_id": client_id,
                "source": "app_page",
            },
        )
        assert created.status_code == 200
        payload = created.json()
        assert payload["count"] == 1
        assert payload["average"] == 4.0
        assert payload["user_rating"] == 4
        assert payload["distribution"]["4"] == 1
        assert payload["message"]

        fetched = client.get(f"/api/apps/{slug}/ratings", params={"client_id": client_id})
        assert fetched.status_code == 200
        assert fetched.json()["user_rating"] == 4
        assert fetched.json()["count"] == 1

        updated = client.post(
            f"/api/apps/{slug}/ratings",
            json={
                "score": 5,
                "feedback": "Updated note",
                "client_id": client_id,
                "source": "download_prompt",
            },
        )
        assert updated.status_code == 200
        assert updated.json()["count"] == 1
        assert updated.json()["average"] == 5.0
        assert updated.json()["user_rating"] == 5

        app_detail = client.get(f"/api/apps/{slug}").json()
        assert app_detail["rating_count"] == 1
        assert app_detail["rating_average"] == 5.0
    finally:
        _clear()


def test_rating_validation_and_unknown_app(client):
    assert client.get("/api/apps/does-not-exist/ratings").status_code == 404
    assert (
        client.post("/api/apps/rufus/ratings", json={"score": 0}).status_code == 422
    )
    assert (
        client.post("/api/apps/rufus/ratings", json={"score": 6}).status_code == 422
    )
    assert (
        client.post(
            "/api/apps/rufus/ratings",
            json={"score": 3, "client_id": "short"},
        ).status_code
        == 422
    )
    bad_feedback = client.post(
        "/api/apps/does-not-exist/ratings",
        json={"score": 3, "feedback": "hello"},
    )
    assert bad_feedback.status_code == 404


def test_categories_include_real_top_apps(client):
    categories = client.get("/api/categories").json()
    assert categories
    for category in categories:
        top_apps = category["top_apps"]
        assert 0 < len(top_apps) <= 5
        assert len(top_apps) <= category["application_count"]
        for item in top_apps:
            assert item["name"]
            assert item["slug"]
            assert item["repository_url"].startswith("http")

from sqlalchemy import delete

from app.database import SessionLocal
from app.models import Comment


def _clear(slug: str) -> None:
    with SessionLocal() as db:
        db.execute(delete(Comment).where(Comment.body.like("Test comment%")))


def test_comment_lifecycle_and_moderation(client, admin_headers):
    slug = "rufus"
    _clear(slug)
    try:
        created = client.post(
            f"/api/apps/{slug}/comments",
            json={"author": "  Ada  ", "body": "Test comment: this tool saved my USB drive."},
        )
        assert created.status_code == 201
        payload = created.json()
        assert payload["author"] == "Ada"
        assert payload["body"].startswith("Test comment")

        listing = client.get(f"/api/apps/{slug}/comments")
        assert listing.status_code == 200
        assert any(item["id"] == payload["id"] for item in listing.json())

        hidden = client.post(
            f"/api/admin/comments/{payload['id']}/moderate",
            json={"hidden": True},
            headers=admin_headers,
        )
        assert hidden.status_code == 200
        assert hidden.json()["is_hidden"] is True

        visible = client.get(f"/api/apps/{slug}/comments").json()
        assert all(item["id"] != payload["id"] for item in visible)

        admin_view = client.get(
            "/api/admin/comments", params={"visibility": "hidden"}, headers=admin_headers
        )
        assert admin_view.status_code == 200
        assert any(item["id"] == payload["id"] for item in admin_view.json())

        restored = client.post(
            f"/api/admin/comments/{payload['id']}/moderate",
            json={"hidden": False},
            headers=admin_headers,
        )
        assert restored.json()["is_hidden"] is False
    finally:
        _clear(slug)


def test_comment_validation_and_unknown_app(client):
    missing = client.get("/api/apps/does-not-exist/comments")
    assert missing.status_code == 404

    too_short = client.post("/api/apps/rufus/comments", json={"body": " "})
    assert too_short.status_code == 422

    too_many_links = client.post(
        "/api/apps/rufus/comments",
        json={"body": "Test comment http://a.test http://b.test http://c.test"},
    )
    assert too_many_links.status_code == 400

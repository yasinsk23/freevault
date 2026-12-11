from datetime import datetime, timezone

from sqlalchemy import delete, select

from app.database import SessionLocal
from app.models import Application, Suggestion
from app.services.suggestions import parse_repository_input


def test_parse_repository_input_accepts_common_forms():
    assert parse_repository_input("obsproject/obs-studio") == ("obsproject", "obs-studio")
    assert parse_repository_input("https://github.com/obsproject/obs-studio") == (
        "obsproject",
        "obs-studio",
    )
    assert parse_repository_input("https://github.com/obsproject/obs-studio.git/") == (
        "obsproject",
        "obs-studio",
    )
    assert parse_repository_input("git@github.com:obsproject/obs-studio.git") == (
        "obsproject",
        "obs-studio",
    )


def test_suggestion_rejects_invalid_repository(client):
    response = client.post("/api/suggestions", json={"repository": "not a repository"})
    assert response.status_code == 400
    assert "GitHub repository" in response.json()["detail"]


def _cleanup_suggestions(repository_url: str) -> None:
    with SessionLocal() as db:
        db.execute(delete(Suggestion).where(Suggestion.repository_url == repository_url))
        db.commit()


def _cleanup(repository_url: str) -> None:
    with SessionLocal() as db:
        db.execute(delete(Suggestion).where(Suggestion.repository_url == repository_url))
        app = db.scalar(select(Application).where(Application.repository_url == repository_url))
        if app is not None:
            db.delete(app)
        db.commit()


def test_suggestion_detects_duplicate_listing(client):
    with SessionLocal() as db:
        existing = db.scalar(select(Application).where(Application.slug == "rufus"))
        repository_url = existing.repository_url

    try:
        response = client.post(
            "/api/suggestions", json={"repository": "pbatard/rufus"}
        )
        assert response.status_code == 200
        payload = response.json()
        assert payload["status"] == "duplicate"
        assert payload["slug"] == "rufus"
        assert payload["url"] == "/apps/rufus"
    finally:
        _cleanup_suggestions(repository_url)


class FakeGitHubClient:
    def __init__(self, repo):
        self.repo = repo

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return None

    async def get_repository(self, owner, name):
        return self.repo

    async def get_latest_release(self, owner, name):
        return None

    async def get_readme_text(self, owner, name):
        return None


def test_suggestion_publishes_eligible_repository(client, monkeypatch):
    repo = {
        "name": "desktop",
        "full_name": "example-org/desktop",
        "html_url": "https://github.com/example-org/desktop",
        "description": "A cross-platform utility for tidying files on Windows and Linux.",
        "stargazers_count": 512,
        "forks_count": 20,
        "open_issues_count": 3,
        "pushed_at": datetime.now(timezone.utc).isoformat(),
        "license": {"spdx_id": "MIT", "name": "MIT License"},
        "topics": ["windows", "linux", "utility"],
        "homepage": "https://example.org/test-tool",
        "archived": False,
        "fork": False,
        "private": False,
    }
    monkeypatch.setattr(
        "app.services.suggestions.GitHubClient", lambda: FakeGitHubClient(repo)
    )
    repository_url = "https://github.com/example-org/desktop"

    try:
        response = client.post(
            "/api/suggestions", json={"repository": "example-org/desktop"}
        )
        assert response.status_code == 200
        payload = response.json()
        assert payload["status"] == "published"
        assert payload["name"] == "Example Org"
        assert payload["slug"] == "example-org-desktop"
        assert payload["url"] == "/apps/example-org-desktop"
        assert payload["stars"] == 512
        assert payload["license"] == "MIT"

        listing = client.get("/api/apps/example-org-desktop")
        assert listing.status_code == 200
        assert listing.json()["name"] == "Example Org"
    finally:
        _cleanup(repository_url)

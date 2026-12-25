from math import ceil

from app.seed_curated import CURATED_APPS, CURATED_CATEGORIES, QUARANTINED_APPS
from app.seed_data import APPS as SEED_APPS
from app.seed_extra import EXTRA_APPS, EXTRA_CATEGORIES

EXPECTED_APPS = len(SEED_APPS) + len(EXTRA_APPS) + len(CURATED_APPS)
EXPECTED_CATEGORIES = 8 + len(EXTRA_CATEGORIES) + len(CURATED_CATEGORIES)
EXPECTED_TOTAL = EXPECTED_APPS + len(QUARANTINED_APPS)


def test_health_endpoint_reports_seeded_catalog(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["database"] == "ok"
    assert payload["catalog"]["published"] == EXPECTED_APPS
    assert payload["catalog"]["categories"] == EXPECTED_CATEGORIES


def test_catalog_listing_and_pagination(client):
    response = client.get("/api/apps", params={"page_size": 5})
    assert response.status_code == 200
    payload = response.json()
    assert payload["total"] == EXPECTED_APPS
    assert payload["total_pages"] == ceil(EXPECTED_APPS / 5)
    assert len(payload["items"]) == 5
    assert payload["items"][0]["name"] == "Ollama"

    page_two = client.get("/api/apps", params={"page_size": 5, "page": 2}).json()
    assert page_two["page"] == 2
    assert {item["slug"] for item in page_two["items"]}.isdisjoint(
        {item["slug"] for item in payload["items"]}
    )


def test_search_combines_query_and_platform_filter(client):
    response = client.get(
        "/api/apps/search",
        params={"q": "photoshop alternative", "platform": "windows"},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["total"] >= 2
    names = {item["name"] for item in payload["results"]}
    assert {"GIMP", "Krita"}.issubset(names)
    for item in payload["results"]:
        assert "Windows" in item["platforms"]


def test_license_filter_returns_only_that_license(client):
    payload = client.get("/api/apps", params={"license": "MIT", "page_size": 60}).json()
    assert payload["total"] > 0
    for item in payload["items"]:
        assert item["license"]["spdx_id"] == "MIT"


def test_search_is_case_insensitive(client):
    response = client.get("/api/apps/search", params={"q": "GIMP"})
    lowercase = client.get("/api/apps/search", params={"q": "gimp"})
    assert response.json()["total"] == lowercase.json()["total"]
    assert response.json()["total"] >= 1


def test_categories_have_apps_each(client):
    categories = client.get("/api/categories").json()
    assert len(categories) == EXPECTED_CATEGORIES
    assert {"games-play", "creative-experiments"}.issubset(
        {category["slug"] for category in categories}
    )
    assert all(category["application_count"] > 0 for category in categories)
    assert sum(category["application_count"] for category in categories) == EXPECTED_APPS


def test_filters_expose_frontend_options(client):
    filters = client.get("/api/filters").json()
    assert len(filters["categories"]) == EXPECTED_CATEGORIES
    assert len(filters["platforms"]) == 6
    assert "desktop" in filters["software_types"]
    assert {"active", "low_activity"}.issubset({item["slug"] for item in filters["health"]})
    assert any(license_item["spdx_id"] == "MIT" for license_item in filters["licenses"])


def test_application_detail_includes_release_and_alternatives(client):
    response = client.get("/api/apps/ollama")
    assert response.status_code == 200
    payload = response.json()
    assert payload["name"] == "Ollama"
    assert payload["license"]["spdx_id"] == "MIT"
    assert payload["releases"]
    assert payload["releases"][0]["version"] == "0.40.22"
    assert payload["similar_apps"]
    assert payload["install_instructions"]
    assert payload["features"]
    assert payload["limitations"]


def test_quarantined_or_missing_applications_are_not_public(client):
    assert client.get("/api/apps/does-not-exist").status_code == 404
    assert client.get("/api/apps/lights").status_code == 404


def test_featured_and_recent_endpoints_return_published_apps(client):
    featured = client.get("/api/apps/featured").json()
    assert 1 <= len(featured) <= 6
    assert all(app["is_featured"] for app in featured)

    recent = client.get("/api/apps/recent", params={"limit": 3}).json()
    assert len(recent) == 3
    dates = [item["discovered_at"] for item in recent]
    assert dates == sorted(dates, reverse=True)


def test_admin_endpoints_require_bearer_token(client):
    assert client.get("/api/admin/stats").status_code == 401
    assert (
        client.get(
            "/api/admin/stats", headers={"Authorization": "Bearer wrong-token"}
        ).status_code
        == 401
    )
    assert client.get("/api/admin/stats", headers={"Authorization": "test-admin-token"}).status_code == 401


def test_admin_stats_with_valid_token(client, admin_headers):
    response = client.get("/api/admin/stats", headers=admin_headers)
    assert response.status_code == 200
    payload = response.json()
    assert payload["published"] == EXPECTED_APPS
    assert payload["quarantined"] == len(QUARANTINED_APPS)
    assert payload["categories"] == EXPECTED_CATEGORIES
    assert payload["total_catalog"] == EXPECTED_TOTAL


def test_admin_quarantine_and_audit_logs(client, admin_headers):
    quarantine = client.get("/api/admin/quarantine", headers=admin_headers).json()
    assert {item["slug"] for item in quarantine} == {
        item["slug"] for item in QUARANTINED_APPS
    }
    assert all(item["verification_status"] == "quarantined" for item in quarantine)

    logs = client.get(
        "/api/admin/audit-logs", params={"limit": 200}, headers=admin_headers
    ).json()
    assert len(logs) > 0
    assert {log["check_type"] for log in logs} >= {"initial_review", "license_check"}

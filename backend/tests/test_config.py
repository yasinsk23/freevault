from app.config import Settings


def test_desktop_shell_origins_are_allowed():
    settings = Settings(allowed_origins="https://freevault-api.yasinshaiksk23.workers.dev")

    origins = settings.cors_origins

    assert "https://freevault-api.yasinshaiksk23.workers.dev" in origins
    assert "http://tauri.localhost" in origins
    assert "https://tauri.localhost" in origins
    assert "tauri://localhost" in origins


def test_desktop_shell_origins_cannot_be_removed_by_configuration():
    settings = Settings(allowed_origins="https://example.com", frontend_origin="")

    assert "http://tauri.localhost" in settings.cors_origins
    assert "https://example.com" in settings.cors_origins


def test_cloudflare_pages_origins_match_regex():
    import re

    settings = Settings()
    pattern = re.compile(settings.allowed_origin_regex)

    assert pattern.match("https://freevault.pages.dev")
    assert pattern.match("https://feature-cloudflare-deployment.freevault.pages.dev")
    assert not pattern.match("https://freevault.pages.dev.evil.example")
    assert not pattern.match("https://evilfreevault.pages.dev")
    assert not pattern.match("http://freevault.pages.dev")

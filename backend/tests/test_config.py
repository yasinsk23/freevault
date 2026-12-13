from app.config import Settings


def test_desktop_shell_origins_are_allowed():
    settings = Settings(allowed_origins="https://freevault-y5wl.onrender.com")

    origins = settings.cors_origins

    assert "https://freevault-y5wl.onrender.com" in origins
    assert "http://tauri.localhost" in origins
    assert "https://tauri.localhost" in origins
    assert "tauri://localhost" in origins


def test_desktop_shell_origins_cannot_be_removed_by_configuration():
    settings = Settings(allowed_origins="https://example.com", frontend_origin="")

    assert "http://tauri.localhost" in settings.cors_origins
    assert "https://example.com" in settings.cors_origins

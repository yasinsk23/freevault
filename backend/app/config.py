from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_DIR = BASE_DIR.parent

# Origins used by the bundled desktop shell (Windows/Linux use localhost,
# macOS uses the tauri:// scheme).
TAURI_ORIGINS = frozenset(
    {
        "http://tauri.localhost",
        "https://tauri.localhost",
        "tauri://localhost",
    }
)


class Settings(BaseSettings):
    """Runtime configuration. Secrets must come from environment variables."""

    app_name: str = "FreeVault API"
    app_version: str = "1.0.0"
    environment: str = "development"
    debug: bool = False

    database_url: str = f"sqlite:///{(BASE_DIR / 'freevault.db').as_posix()}"
    frontend_origin: str = "http://localhost:5173"
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    # Cloudflare Pages production and preview deployments for the `freevault`
    # project (for example https://freevault.pages.dev and
    # https://feature-x.freevault.pages.dev). Configure ALLOWED_ORIGINS for any
    # custom domain added later.
    allowed_origin_regex: str = r"^https://([a-z0-9-]+\.)*freevault\.pages\.dev$"

    admin_api_token: str = "freevault-local-admin"
    github_token: str | None = None
    github_api_url: str = "https://api.github.com"
    github_uploads_url: str = "https://uploads.github.com"
    github_timeout_seconds: float = 300.0

    # Installer mirroring (Stage 2): GitHub Releases is the default backend.
    installer_storage_backend: str = "github"
    installer_mirror_repo: str | None = None
    installer_max_download_bytes: int = 300 * 1024 * 1024
    installer_download_timeout_seconds: float = 300.0
    installer_verification_ttl_hours: float = 168.0

    enable_scheduler: bool = True
    seed_demo_data: bool = True
    seed_installer_assets: bool = True
    rate_limit_enabled: bool = True

    model_config = SettingsConfigDict(
        env_file=(PROJECT_DIR / ".env", BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @property
    def cors_origins(self) -> list[str]:
        origins = {origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()}
        if self.frontend_origin:
            origins.add(self.frontend_origin)
        # The FreeVault desktop app (Tauri) loads the bundled UI from a custom
        # scheme, so its origin must be allowed to call the public API.
        origins.update(TAURI_ORIGINS)
        return sorted(origins)

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

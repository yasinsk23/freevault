import os
from pathlib import Path

import pytest

TEST_DB = Path(__file__).resolve().parent / "test_freevault.db"
if TEST_DB.exists():
    TEST_DB.unlink()

# Configuration is read at import time, so these must be set before importing
# any application module.
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.as_posix()}"
os.environ["ENABLE_SCHEDULER"] = "false"
os.environ["SEED_DEMO_DATA"] = "true"
os.environ["SEED_INSTALLER_ASSETS"] = "false"
os.environ["RATE_LIMIT_ENABLED"] = "false"
os.environ["ADMIN_API_TOKEN"] = "test-admin-token"
os.environ["ENVIRONMENT"] = "test"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="session")
def admin_headers():
    return {"Authorization": "Bearer test-admin-token"}

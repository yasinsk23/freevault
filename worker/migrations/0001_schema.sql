-- FreeVault D1 schema. Mirrors backend/app/models.py (SQLAlchemy) with explicit
-- constraints and indexes, plus a D1-backed rate-limit counter table.

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(80) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  icon VARCHAR(50) NOT NULL DEFAULT 'box',
  accent VARCHAR(20) NOT NULL DEFAULT '#34d399',
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_categories_slug ON categories (slug);

CREATE TABLE IF NOT EXISTS licenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  spdx_id VARCHAR(80) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  osi_approved BOOLEAN NOT NULL DEFAULT 0,
  url VARCHAR(500),
  policy_notes TEXT,
  allowed BOOLEAN NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_licenses_spdx_id ON licenses (spdx_id);

CREATE TABLE IF NOT EXISTS platforms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name VARCHAR(40) NOT NULL UNIQUE,
  slug VARCHAR(40) NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tag_name VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(80) NOT NULL UNIQUE
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_tags_slug ON tags (slug);

CREATE TABLE IF NOT EXISTS discovery_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  query TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'running',
  started_at DATETIME NOT NULL,
  finished_at DATETIME,
  repositories_found INTEGER NOT NULL DEFAULT 0,
  projects_published INTEGER NOT NULL DEFAULT 0,
  projects_quarantined INTEGER NOT NULL DEFAULT 0,
  projects_rejected INTEGER NOT NULL DEFAULT 0,
  error_details TEXT
);
CREATE INDEX IF NOT EXISTS ix_discovery_jobs_status ON discovery_jobs (status);

CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(180) NOT NULL UNIQUE,
  short_description VARCHAR(300) NOT NULL,
  description TEXT NOT NULL,
  repository_url VARCHAR(500) NOT NULL UNIQUE,
  repository_owner VARCHAR(120) NOT NULL,
  repository_name VARCHAR(160) NOT NULL,
  website_url VARCHAR(500),
  download_url VARCHAR(500),
  docs_url VARCHAR(500),
  category_id INTEGER NOT NULL REFERENCES categories (id) ON DELETE CASCADE,
  license_id INTEGER REFERENCES licenses (id) ON DELETE SET NULL,
  latest_version VARCHAR(100),
  release_date DATETIME,
  last_activity DATETIME,
  health_status VARCHAR(30) NOT NULL DEFAULT 'unknown',
  verification_status VARCHAR(30) NOT NULL DEFAULT 'quarantined',
  verification_note TEXT,
  license_evidence TEXT,
  software_types TEXT NOT NULL DEFAULT '[]',
  features TEXT NOT NULL DEFAULT '[]',
  limitations TEXT NOT NULL DEFAULT '[]',
  install_instructions TEXT,
  stars INTEGER NOT NULL DEFAULT 0,
  forks INTEGER NOT NULL DEFAULT 0,
  open_issues INTEGER NOT NULL DEFAULT 0,
  is_featured BOOLEAN NOT NULL DEFAULT 0,
  is_archived BOOLEAN NOT NULL DEFAULT 0,
  website_ok BOOLEAN,
  source VARCHAR(40) NOT NULL DEFAULT 'github',
  discovered_at DATETIME NOT NULL,
  last_checked DATETIME,
  last_link_check DATETIME,
  license_checked_at DATETIME,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_applications_slug ON applications (slug);
CREATE INDEX IF NOT EXISTS ix_applications_name ON applications (name);
CREATE INDEX IF NOT EXISTS ix_applications_category_id ON applications (category_id);
CREATE INDEX IF NOT EXISTS ix_applications_license_id ON applications (license_id);
CREATE INDEX IF NOT EXISTS ix_applications_health_status ON applications (health_status);
CREATE INDEX IF NOT EXISTS ix_applications_is_featured ON applications (is_featured);
CREATE INDEX IF NOT EXISTS ix_applications_verification_status ON applications (verification_status);
CREATE INDEX IF NOT EXISTS ix_applications_status_health ON applications (verification_status, health_status);
CREATE INDEX IF NOT EXISTS ix_applications_category_status ON applications (category_id, verification_status);

CREATE TABLE IF NOT EXISTS application_platforms (
  application_id INTEGER NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  platform_id INTEGER NOT NULL REFERENCES platforms (id) ON DELETE CASCADE,
  evidence_source VARCHAR(255),
  PRIMARY KEY (application_id, platform_id)
);

CREATE TABLE IF NOT EXISTS application_tags (
  application_id INTEGER NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
  PRIMARY KEY (application_id, tag_id)
);

CREATE TABLE IF NOT EXISTS releases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  version VARCHAR(100) NOT NULL,
  release_url VARCHAR(500),
  published_at DATETIME,
  fetched_at DATETIME NOT NULL,
  notes TEXT,
  CONSTRAINT uq_release_app_version UNIQUE (application_id, version)
);
CREATE INDEX IF NOT EXISTS ix_releases_application_id ON releases (application_id);

CREATE TABLE IF NOT EXISTS installer_assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  platform VARCHAR(20) NOT NULL,
  architecture VARCHAR(20) NOT NULL DEFAULT 'x64',
  version VARCHAR(100) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  official_url VARCHAR(1000),
  mirror_url VARCHAR(1000),
  storage VARCHAR(20) NOT NULL DEFAULT 'official',
  release_tag VARCHAR(120),
  size_bytes INTEGER,
  sha256 VARCHAR(64),
  content_type VARCHAR(120),
  license_policy VARCHAR(30) NOT NULL DEFAULT 'official-only',
  redistribution_approved BOOLEAN NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  verified_at DATETIME,
  notes TEXT,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  CONSTRAINT uq_installer_asset_build UNIQUE (application_id, platform, architecture, version)
);
CREATE INDEX IF NOT EXISTS ix_installer_assets_application_id ON installer_assets (application_id);
CREATE INDEX IF NOT EXISTS ix_installer_assets_platform ON installer_assets (platform);
CREATE INDEX IF NOT EXISTS ix_installer_assets_status ON installer_assets (status);
CREATE INDEX IF NOT EXISTS ix_installer_assets_app_status ON installer_assets (application_id, status);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER REFERENCES applications (id) ON DELETE SET NULL,
  job_id INTEGER REFERENCES discovery_jobs (id) ON DELETE SET NULL,
  check_type VARCHAR(60) NOT NULL,
  result VARCHAR(40) NOT NULL,
  details TEXT,
  checked_at DATETIME NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_audit_logs_application_id ON audit_logs (application_id);
CREATE INDEX IF NOT EXISTS ix_audit_logs_job_id ON audit_logs (job_id);
CREATE INDEX IF NOT EXISTS ix_audit_logs_check_type ON audit_logs (check_type);
CREATE INDEX IF NOT EXISTS ix_audit_logs_result ON audit_logs (result);
CREATE INDEX IF NOT EXISTS ix_audit_logs_checked_at ON audit_logs (checked_at);

CREATE TABLE IF NOT EXISTS suggestions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  repository_url VARCHAR(500) NOT NULL,
  repository_full_name VARCHAR(300),
  note TEXT,
  status VARCHAR(30) NOT NULL,
  reason TEXT,
  application_id INTEGER REFERENCES applications (id) ON DELETE SET NULL,
  created_at DATETIME NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_suggestions_repository_url ON suggestions (repository_url);
CREATE INDEX IF NOT EXISTS ix_suggestions_status ON suggestions (status);
CREATE INDEX IF NOT EXISTS ix_suggestions_application_id ON suggestions (application_id);
CREATE INDEX IF NOT EXISTS ix_suggestions_created_at ON suggestions (created_at);

CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  author_name VARCHAR(60) NOT NULL DEFAULT 'Anonymous',
  body TEXT NOT NULL,
  is_hidden BOOLEAN NOT NULL DEFAULT 0,
  ip_hash VARCHAR(64),
  created_at DATETIME NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_comments_application_id ON comments (application_id);
CREATE INDEX IF NOT EXISTS ix_comments_is_hidden ON comments (is_hidden);
CREATE INDEX IF NOT EXISTS ix_comments_created_at ON comments (created_at);

CREATE TABLE IF NOT EXISTS ratings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  feedback TEXT,
  client_id VARCHAR(64),
  source VARCHAR(30) NOT NULL DEFAULT 'app_page',
  ip_hash VARCHAR(64),
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  CONSTRAINT uq_rating_app_client UNIQUE (application_id, client_id)
);
CREATE INDEX IF NOT EXISTS ix_ratings_application_id ON ratings (application_id);
CREATE INDEX IF NOT EXISTS ix_ratings_client_id ON ratings (client_id);
CREATE INDEX IF NOT EXISTS ix_ratings_created_at ON ratings (created_at);
CREATE INDEX IF NOT EXISTS ix_ratings_app_created ON ratings (application_id, created_at);

-- Shared sliding/fixed-window counters used by the Worker rate limiter.
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);

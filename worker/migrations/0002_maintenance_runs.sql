-- Weekly catalog verification runs. A run snapshots the published catalog and
-- records progress through safe per-invocation batches (release refresh and
-- health/link audits) so each Worker invocation stays inside Cloudflare's
-- free-plan subrequest budget.

CREATE TABLE IF NOT EXISTS maintenance_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind VARCHAR(40) NOT NULL DEFAULT 'weekly_verification',
  status VARCHAR(20) NOT NULL DEFAULT 'running',
  phase VARCHAR(20) NOT NULL DEFAULT 'refresh',
  triggered_by VARCHAR(60) NOT NULL DEFAULT 'manual',
  total_apps INTEGER NOT NULL DEFAULT 0,
  refresh_done INTEGER NOT NULL DEFAULT 0,
  refresh_checked INTEGER NOT NULL DEFAULT 0,
  refresh_updated INTEGER NOT NULL DEFAULT 0,
  refresh_new_releases INTEGER NOT NULL DEFAULT 0,
  refresh_errors INTEGER NOT NULL DEFAULT 0,
  health_done INTEGER NOT NULL DEFAULT 0,
  health_checked INTEGER NOT NULL DEFAULT 0,
  health_archived INTEGER NOT NULL DEFAULT 0,
  health_quarantined INTEGER NOT NULL DEFAULT 0,
  health_license_changes INTEGER NOT NULL DEFAULT 0,
  health_link_failures INTEGER NOT NULL DEFAULT 0,
  warnings_count INTEGER NOT NULL DEFAULT 0,
  last_warning TEXT,
  error_details TEXT,
  started_at DATETIME NOT NULL,
  completed_at DATETIME,
  updated_at DATETIME NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_maintenance_runs_status ON maintenance_runs (status);
CREATE INDEX IF NOT EXISTS ix_maintenance_runs_started_at ON maintenance_runs (started_at);
CREATE UNIQUE INDEX IF NOT EXISTS ix_maintenance_runs_single_active
  ON maintenance_runs (status) WHERE status = 'running';

CREATE TABLE IF NOT EXISTS maintenance_run_apps (
  run_id INTEGER NOT NULL REFERENCES maintenance_runs (id) ON DELETE CASCADE,
  application_id INTEGER NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  refresh_done BOOLEAN NOT NULL DEFAULT 0,
  health_done BOOLEAN NOT NULL DEFAULT 0,
  PRIMARY KEY (run_id, application_id)
);
CREATE INDEX IF NOT EXISTS ix_maintenance_run_apps_pending_refresh
  ON maintenance_run_apps (run_id, refresh_done, application_id);
CREATE INDEX IF NOT EXISTS ix_maintenance_run_apps_pending_health
  ON maintenance_run_apps (run_id, health_done, application_id);

-- Rotation state for GitHub discovery searches. Persisting the next result
-- page per query lets each run find new repositories instead of repeatedly
-- reading the same highest-starred page, and lets the automated job resume
-- safely after the free-plan per-invocation request budget is reached.

CREATE TABLE IF NOT EXISTS discovery_query_state (
  query TEXT PRIMARY KEY,
  category_slug VARCHAR(80) NOT NULL DEFAULT '',
  next_page INTEGER NOT NULL DEFAULT 1,
  last_run_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_discovery_query_state_category
  ON discovery_query_state (category_slug);

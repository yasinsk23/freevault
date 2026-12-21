/** Weekly catalog verification orchestrator.
 *
 * A run snapshots all published applications, then advances one safe batch per
 * invocation. Cloudflare's free plan permits 50 subrequests per invocation, so
 * a batch is either a release refresh for up to 40 apps or a health/link audit
 * for up to 20 apps. The 5-minute cron advances the active run until complete.
 */

import type { Env } from "../env";
import { numberEnv } from "../env";
import { all, first, isUniqueConstraintError, run } from "../lib/db";
import { naiveIso, nowSql, parseDateMs } from "../lib/time";
import type { GitHubClient } from "../lib/github";
import {
  auditHealth,
  HEALTH_AUDIT_MAX_LIMIT_WITH_LINKS,
} from "./health-audit";
import {
  refreshReleases,
  RELEASE_REFRESH_MAX_LIMIT,
} from "./releases";

export interface MaintenanceRunRow {
  id: number;
  kind: string;
  status: string;
  phase: string;
  triggered_by: string;
  total_apps: number;
  refresh_done: number;
  refresh_checked: number;
  refresh_updated: number;
  refresh_new_releases: number;
  refresh_errors: number;
  health_done: number;
  health_checked: number;
  health_archived: number;
  health_quarantined: number;
  health_license_changes: number;
  health_link_failures: number;
  warnings_count: number;
  last_warning: string | null;
  error_details: string | null;
  started_at: string;
  completed_at: string | null;
  updated_at: string;
}

export interface AdvanceOptions {
  client?: GitHubClient;
}

export interface StartOptions {
  triggeredBy?: string;
}

function runOut(row: MaintenanceRunRow): Record<string, unknown> {
  return {
    id: row.id,
    kind: row.kind,
    status: row.status,
    phase: row.phase,
    triggered_by: row.triggered_by,
    total_apps: row.total_apps,
    refresh: {
      done: row.refresh_done,
      total: row.total_apps,
      checked: row.refresh_checked,
      updated: row.refresh_updated,
      new_releases: row.refresh_new_releases,
      errors: row.refresh_errors,
    },
    health: {
      done: row.health_done,
      total: row.total_apps,
      checked: row.health_checked,
      archived: row.health_archived,
      quarantined: row.health_quarantined,
      license_changes: row.health_license_changes,
      link_failures: row.health_link_failures,
    },
    warnings_count: row.warnings_count,
    last_warning: row.last_warning,
    error_details: row.error_details,
    started_at: naiveIso(row.started_at),
    completed_at: naiveIso(row.completed_at),
    updated_at: naiveIso(row.updated_at),
  };
}

function arrayResult(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is number => Number.isInteger(item));
}

function warningText(warnings: unknown): string | null {
  if (!Array.isArray(warnings) || warnings.length === 0) return null;
  return warnings
    .slice(0, 5)
    .map((item) => String(item))
    .join(" | ")
    .slice(0, 1000);
}

async function activeRun(db: D1Database): Promise<MaintenanceRunRow | null> {
  return first<MaintenanceRunRow>(
    db,
    "SELECT * FROM maintenance_runs WHERE status = 'running' ORDER BY id DESC LIMIT 1",
  );
}

export async function latestMaintenanceRun(
  db: D1Database,
): Promise<MaintenanceRunRow | null> {
  return first<MaintenanceRunRow>(
    db,
    "SELECT * FROM maintenance_runs ORDER BY id DESC LIMIT 1",
  );
}

export async function getMaintenanceRun(
  db: D1Database,
  id: number,
): Promise<MaintenanceRunRow | null> {
  return first<MaintenanceRunRow>(
    db,
    "SELECT * FROM maintenance_runs WHERE id = ?",
    id,
  );
}

export function serializeMaintenanceRun(row: MaintenanceRunRow): Record<string, unknown> {
  return runOut(row);
}

/** Start a full-catalog verification run, or return the already-running one. */
export async function startMaintenanceRun(
  db: D1Database,
  _env: Env,
  options: StartOptions = {},
): Promise<{ run: MaintenanceRunRow; created: boolean }> {
  const existing = await activeRun(db);
  if (existing) return { run: existing, created: false };

  const now = nowSql();
  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO maintenance_runs
             (kind, status, phase, triggered_by, started_at, updated_at)
           VALUES ('weekly_verification', 'running', 'refresh', ?, ?, ?)`,
        )
        .bind(options.triggeredBy || "manual", now, now),
      db.prepare(
        `INSERT INTO maintenance_run_apps (run_id, application_id)
         SELECT
           (SELECT id FROM maintenance_runs WHERE status = 'running' ORDER BY id DESC LIMIT 1),
           id
         FROM applications WHERE verification_status = 'published'`,
      ),
      db
        .prepare(
          `UPDATE maintenance_runs SET
             total_apps = (
               SELECT COUNT(*) FROM maintenance_run_apps
               WHERE run_id = maintenance_runs.id
             ),
             updated_at = ?
           WHERE status = 'running'`,
        )
        .bind(now),
    ]);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const raced = await activeRun(db);
      if (raced) return { run: raced, created: false };
    }
    throw error;
  }

  const created = await activeRun(db);
  if (!created) throw new Error("Maintenance run could not be created.");
  return { run: created, created: true };
}

async function markRunApps(
  db: D1Database,
  runId: number,
  column: "refresh_done" | "health_done",
  ids: number[],
): Promise<void> {
  const unique = [...new Set(ids)].slice(0, 90);
  if (!unique.length) return;
  const placeholders = unique.map(() => "?").join(",");
  await run(
    db,
    `UPDATE maintenance_run_apps SET ${column} = 1
     WHERE run_id = ? AND application_id IN (${placeholders})`,
    runId,
    ...unique,
  );
}

async function skipUnpublished(
  db: D1Database,
  runId: number,
  column: "refresh_done" | "health_done",
): Promise<void> {
  await run(
    db,
    `UPDATE maintenance_run_apps SET ${column} = 1
     WHERE run_id = ? AND ${column} = 0
       AND application_id IN (
         SELECT id FROM applications WHERE verification_status != 'published'
       )`,
    runId,
  );
}

async function pendingAppIds(
  db: D1Database,
  runId: number,
  column: "refresh_done" | "health_done",
  limit: number,
): Promise<number[]> {
  const rows = await all<{ application_id: number }>(
    db,
    `SELECT application_id FROM maintenance_run_apps
     WHERE run_id = ? AND ${column} = 0
     ORDER BY application_id ASC LIMIT ?`,
    runId,
    limit,
  );
  return rows.map((row) => Number(row.application_id));
}

async function refreshRunRow(db: D1Database, runId: number): Promise<MaintenanceRunRow> {
  const row = await getMaintenanceRun(db, runId);
  if (!row) throw new Error("Maintenance run not found.");
  return row;
}

const WEEKLY_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Scheduled 5-minute tick: advance an active run, or start a catch-up run if
 * no run has been started in the last seven days (for example after a deploy
 * that landed just after the weekly trigger). This keeps verification running
 * automatically without manual intervention.
 */
export async function runWeeklyMaintenanceTick(
  db: D1Database,
  env: Env,
  options: AdvanceOptions = {},
): Promise<{
  action: "idle" | "refresh" | "health" | "completed";
  run: MaintenanceRunRow | null;
  summary?: Record<string, unknown>;
  started: boolean;
}> {
  const current = await advanceMaintenanceRun(db, env, options);
  if (current.action !== "idle") return { ...current, started: false };

  const latest = await latestMaintenanceRun(db);
  const lastStarted = latest ? parseDateMs(latest.started_at) : null;
  if (lastStarted !== null && Date.now() - lastStarted < WEEKLY_INTERVAL_MS) {
    return { action: "idle", run: null, started: false };
  }

  const startedRun = await startMaintenanceRun(db, env, {
    triggeredBy: "weekly_catchup",
  });
  if (startedRun.created) {
    const advanced = await advanceMaintenanceRun(db, env, options);
    return { ...advanced, started: true };
  }
  const advanced = await advanceMaintenanceRun(db, env, options);
  return { ...advanced, started: false };
}

/** Advance the active weekly run by exactly one safe batch. */
export async function advanceMaintenanceRun(
  db: D1Database,
  env: Env,
  options: AdvanceOptions = {},
): Promise<{
  action: "idle" | "refresh" | "health" | "completed";
  run: MaintenanceRunRow | null;
  summary?: Record<string, unknown>;
}> {
  const active = await activeRun(db);
  if (!active) return { action: "idle", run: null };

  await skipUnpublished(db, active.id, "refresh_done");
  await skipUnpublished(db, active.id, "health_done");

  const releaseLimit = Math.max(
    1,
    Math.min(
      numberEnv(env.SCHEDULER_RELEASE_LIMIT, RELEASE_REFRESH_MAX_LIMIT),
      RELEASE_REFRESH_MAX_LIMIT,
    ),
  );
  const healthLimit = Math.max(
    1,
    Math.min(
      numberEnv(env.SCHEDULER_HEALTH_LIMIT, HEALTH_AUDIT_MAX_LIMIT_WITH_LINKS),
      HEALTH_AUDIT_MAX_LIMIT_WITH_LINKS,
    ),
  );

  const releaseIds = await pendingAppIds(db, active.id, "refresh_done", releaseLimit);
  if (releaseIds.length) {
    const result = await refreshReleases(db, env, {
      applicationIds: releaseIds,
      limit: releaseLimit,
      client: options.client,
    });
    const processed = arrayResult(result.processed_ids);
    await markRunApps(db, active.id, "refresh_done", processed);
    await run(
      db,
      `UPDATE maintenance_runs SET
         phase = 'refresh',
         refresh_checked = refresh_checked + ?,
         refresh_updated = refresh_updated + ?,
         refresh_new_releases = refresh_new_releases + ?,
         refresh_errors = refresh_errors + ?,
         warnings_count = warnings_count + ?,
         last_warning = COALESCE(?, last_warning),
         refresh_done = (SELECT COUNT(*) FROM maintenance_run_apps WHERE run_id = maintenance_runs.id AND refresh_done = 1),
         health_done = (SELECT COUNT(*) FROM maintenance_run_apps WHERE run_id = maintenance_runs.id AND health_done = 1),
         updated_at = ?
       WHERE id = ?`,
      Number(result.checked || 0),
      Number(result.updated || 0),
      Number(result.new_releases || 0),
      Number(result.errors || 0),
      Array.isArray(result.warnings) ? result.warnings.length : 0,
      warningText(result.warnings),
      nowSql(),
      active.id,
    );
    return {
      action: "refresh",
      run: await refreshRunRow(db, active.id),
      summary: result,
    };
  }

  const healthIds = await pendingAppIds(db, active.id, "health_done", healthLimit);
  if (healthIds.length) {
    const result = await auditHealth(db, env, {
      applicationIds: healthIds,
      checkOfficialLinks: true,
      limit: healthLimit,
      client: options.client,
    });
    const skipped = new Set(arrayResult(result.link_skipped_ids));
    const processed = arrayResult(result.processed_ids).filter((id) => !skipped.has(id));
    await markRunApps(db, active.id, "health_done", processed);
    await run(
      db,
      `UPDATE maintenance_runs SET
         phase = 'health',
         health_checked = health_checked + ?,
         health_archived = health_archived + ?,
         health_quarantined = health_quarantined + ?,
         health_license_changes = health_license_changes + ?,
         health_link_failures = health_link_failures + ?,
         warnings_count = warnings_count + ?,
         last_warning = COALESCE(?, last_warning),
         refresh_done = (SELECT COUNT(*) FROM maintenance_run_apps WHERE run_id = maintenance_runs.id AND refresh_done = 1),
         health_done = (SELECT COUNT(*) FROM maintenance_run_apps WHERE run_id = maintenance_runs.id AND health_done = 1),
         updated_at = ?
       WHERE id = ?`,
      Number(result.checked || 0),
      Number(result.archived || 0),
      Number(result.quarantined || 0),
      Number(result.license_changes || 0),
      Number(result.link_failures || 0),
      Array.isArray(result.warnings) ? result.warnings.length : 0,
      warningText(result.warnings),
      nowSql(),
      active.id,
    );
    return {
      action: "health",
      run: await refreshRunRow(db, active.id),
      summary: result,
    };
  }

  const now = nowSql();
  await run(
    db,
    `UPDATE maintenance_runs SET
       status = 'completed',
       phase = 'done',
       completed_at = ?,
       updated_at = ?,
       refresh_done = (SELECT COUNT(*) FROM maintenance_run_apps WHERE run_id = maintenance_runs.id AND refresh_done = 1),
       health_done = (SELECT COUNT(*) FROM maintenance_run_apps WHERE run_id = maintenance_runs.id AND health_done = 1)
     WHERE id = ?`,
    now,
    now,
    active.id,
  );
  return { action: "completed", run: await refreshRunRow(db, active.id) };
}

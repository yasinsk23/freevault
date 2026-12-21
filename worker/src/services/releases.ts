/** Release metadata refresh (ported from services/releases.py). */

import type { Env } from "../env";
import { all, first, run } from "../lib/db";
import { GitHubClient, GitHubError, GitHubRateLimitError } from "../lib/github";
import { nowSql, toSqlDate } from "../lib/time";
import type { ApplicationRow } from "../lib/types";
import { parseGithubUrl } from "../lib/utils";

/**
 * Cloudflare's free plan allows 50 subrequests per invocation. Each release
 * check uses one GitHub request, so keep batches comfortably below the ceiling.
 */
export const RELEASE_REFRESH_MAX_LIMIT = 40;

export interface RefreshReleasesOptions {
  slugs?: string[] | null;
  /** Internal batch selector used by the weekly verification orchestrator. */
  applicationIds?: number[] | null;
  limit?: number;
  client?: GitHubClient;
}

function placeholders(count: number): string {
  return Array.from({ length: count }, () => "?").join(",");
}

function isSubrequestLimitError(message: string): boolean {
  return /too many subrequests/i.test(message);
}

export async function refreshReleases(
  db: D1Database,
  env: Env,
  options: RefreshReleasesOptions = {},
): Promise<Record<string, unknown>> {
  const limit = Math.max(
    1,
    Math.min(options.limit ?? RELEASE_REFRESH_MAX_LIMIT, RELEASE_REFRESH_MAX_LIMIT),
  );
  const requested = options.slugs?.length ?? 0;
  let applications: ApplicationRow[];
  if (options.applicationIds && options.applicationIds.length) {
    const ids = [...new Set(options.applicationIds)].slice(0, 90);
    applications = await all<ApplicationRow>(
      db,
      `SELECT * FROM applications WHERE verification_status = 'published'
       AND id IN (${placeholders(ids.length)})
       ORDER BY last_checked ASC NULLS FIRST, id ASC LIMIT ?`,
      ...ids,
      limit,
    );
  } else if (options.slugs && options.slugs.length) {
    applications = await all<ApplicationRow>(
      db,
      `SELECT * FROM applications WHERE verification_status = 'published'
       AND slug IN (${placeholders(options.slugs.length)})
       ORDER BY last_checked ASC NULLS FIRST, id ASC LIMIT ?`,
      ...options.slugs,
      limit,
    );
  } else {
    applications = await all<ApplicationRow>(
      db,
      `SELECT * FROM applications WHERE verification_status = 'published'
       ORDER BY last_checked ASC NULLS FIRST, id ASC LIMIT ?`,
      limit,
    );
  }

  let checked = 0;
  let updated = 0;
  let newReleases = 0;
  let errors = 0;
  const warnings: string[] = [];
  const processedIds: number[] = [];

  async function audit(
    applicationId: number,
    checkType: string,
    result: string,
    details: string | null,
    checkedAt: string,
  ): Promise<void> {
    await run(
      db,
      `INSERT INTO audit_logs (application_id, check_type, result, details, checked_at)
       VALUES (?, ?, ?, ?, ?)`,
      applicationId,
      checkType,
      result,
      details,
      checkedAt,
    );
  }

  async function process(gh: GitHubClient): Promise<void> {
    for (const app of applications) {
      const parsed = parseGithubUrl(app.repository_url);
      if (!parsed) {
        const skippedAt = nowSql();
        warnings.push(`${app.name}: repository is not a supported GitHub URL.`);
        await run(
          db,
          "UPDATE applications SET last_checked = ? WHERE id = ?",
          skippedAt,
          app.id,
        );
        await audit(
          app.id,
          "release_check",
          "unsupported_repository",
          "Release discovery is limited to GitHub repositories; existing data was preserved.",
          skippedAt,
        );
        processedIds.push(app.id);
        continue;
      }
      checked += 1;
      const [owner, name] = parsed;
      let release: Record<string, unknown> | null;
      try {
        release = await gh.getLatestRelease(owner, name);
      } catch (error) {
        if (error instanceof GitHubRateLimitError) {
          errors += 1;
          warnings.push(error.message);
          await audit(app.id, "release_check", "rate_limited", error.message, nowSql());
          break;
        }
        if (error instanceof GitHubError) {
          errors += 1;
          warnings.push(`${app.name}: ${error.message}`);
          if (isSubrequestLimitError(error.message)) {
            await audit(app.id, "release_check", "skipped", error.message, nowSql());
            break;
          }
          await audit(app.id, "release_check", "error", error.message, nowSql());
          processedIds.push(app.id);
          continue;
        }
        throw error;
      }

      const now = new Date();
      const nowText = nowSql(now);
      if (release === null) {
        await run(db, "UPDATE applications SET last_checked = ? WHERE id = ?", nowText, app.id);
        await audit(
          app.id,
          "release_check",
          "no_release",
          "No published GitHub release was found. Existing data was preserved.",
          nowText,
        );
        processedIds.push(app.id);
        continue;
      }

      const version = String(release.version || "").trim();
      if (!version) {
        errors += 1;
        warnings.push(`${app.name}: GitHub returned a release without a version.`);
        processedIds.push(app.id);
        continue;
      }

      const changed = version !== app.latest_version;
      const truncatedVersion = version.slice(0, 100);
      if (changed) {
        const publishedAt = toSqlDate(release.published_at as Date | string | null);
        await run(
          db,
          `UPDATE applications SET latest_version = ?, release_date = ?,
             download_url = CASE WHEN ? IS NOT NULL AND ? != '' THEN ? ELSE download_url END,
             updated_at = ?
           WHERE id = ?`,
          truncatedVersion,
          publishedAt,
          release.url ?? null,
          release.url ?? "",
          release.url ?? null,
          nowText,
          app.id,
        );
        updated += 1;
      }

      await run(
        db,
        "UPDATE applications SET last_checked = ? WHERE id = ?",
        nowText,
        app.id,
      );
      const existingRelease = await first<{ id: number }>(
        db,
        "SELECT id FROM releases WHERE application_id = ? AND version = ?",
        app.id,
        truncatedVersion,
      );
      if (!existingRelease) {
        await run(
          db,
          `INSERT INTO releases (application_id, version, release_url, published_at, notes, fetched_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          app.id,
          truncatedVersion,
          release.url == null ? null : String(release.url),
          toSqlDate(release.published_at as Date | string | null),
          release.notes == null ? null : String(release.notes),
          nowText,
        );
        newReleases += 1;
      }

      await audit(
        app.id,
        "release_check",
        changed ? "updated" : "current",
        JSON.stringify({
          version,
          release_date: release.published_at
            ? toSqlDate(release.published_at as Date | string | null) || ""
            : "",
        }),
        nowText,
      );
      processedIds.push(app.id);
    }
  }

  await process(options.client ?? GitHubClient.fromEnv(env));

  return {
    checked,
    requested,
    processed: processedIds.length,
    processed_ids: processedIds,
    updated,
    new_releases: newReleases,
    errors,
    warnings,
  };
}

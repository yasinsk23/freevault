/** Release metadata refresh (ported from services/releases.py). */

import type { Env } from "../env";
import { all, first, run } from "../lib/db";
import { GitHubClient, GitHubError, GitHubRateLimitError } from "../lib/github";
import { nowSql, toSqlDate } from "../lib/time";
import type { ApplicationRow } from "../lib/types";
import { parseGithubUrl } from "../lib/utils";

export interface RefreshReleasesOptions {
  slugs?: string[] | null;
  limit?: number;
  client?: GitHubClient;
}

function placeholders(count: number): string {
  return Array.from({ length: count }, () => "?").join(",");
}

export async function refreshReleases(
  db: D1Database,
  env: Env,
  options: RefreshReleasesOptions = {},
): Promise<Record<string, unknown>> {
  const limit = Math.max(1, Math.min(options.limit ?? 50, 100));
  let applications: ApplicationRow[];
  if (options.slugs && options.slugs.length) {
    applications = await all<ApplicationRow>(
      db,
      `SELECT * FROM applications WHERE verification_status = 'published'
       AND slug IN (${placeholders(options.slugs.length)})`,
      ...options.slugs,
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
        warnings.push(`${app.name}: repository is not a supported GitHub URL.`);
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
          await audit(app.id, "release_check", "error", error.message, nowSql());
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
        continue;
      }

      const version = String(release.version || "").trim();
      if (!version) {
        errors += 1;
        warnings.push(`${app.name}: GitHub returned a release without a version.`);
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
    }
  }

  await process(options.client ?? GitHubClient.fromEnv(env));

  return {
    checked,
    updated,
    new_releases: newReleases,
    errors,
    warnings,
  };
}

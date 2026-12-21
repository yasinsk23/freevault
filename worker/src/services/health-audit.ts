/** Health and license audit job (ported from services/health_audit.py). */

import type { Env } from "../env";
import { all, run } from "../lib/db";
import { GitHubClient, GitHubError, GitHubRateLimitError } from "../lib/github";
import { classifyHealth } from "../lib/health";
import { checkLinks, isSubrequestLimitError } from "../lib/links";
import { nowSql, parseGithubDate, toSqlDate } from "../lib/time";
import type { ApplicationRow } from "../lib/types";
import { parseGithubUrl } from "../lib/utils";
import { normalizeLicense } from "../lib/verification";

export interface AuditOptions {
  checkOfficialLinks?: boolean;
  /** Internal batch selector used by the weekly verification orchestrator. */
  applicationIds?: number[] | null;
  limit?: number;
  client?: GitHubClient;
}

interface AppWithLicense extends ApplicationRow {
  license_spdx: string | null;
}

/**
 * Cloudflare's free plan allows 50 subrequests per invocation. An audit with
 * link checks performs one GitHub request and one website request per app, so
 * cap the batch well below that ceiling. Without link checks, only the GitHub
 * requests count.
 */
export const HEALTH_AUDIT_MAX_LIMIT_WITH_LINKS = 20;
export const HEALTH_AUDIT_MAX_LIMIT_WITHOUT_LINKS = 40;

export async function auditHealth(
  db: D1Database,
  env: Env,
  options: AuditOptions = {},
): Promise<Record<string, unknown>> {
  const checkOfficialLinks = options.checkOfficialLinks ?? true;
  const maxLimit = checkOfficialLinks
    ? HEALTH_AUDIT_MAX_LIMIT_WITH_LINKS
    : HEALTH_AUDIT_MAX_LIMIT_WITHOUT_LINKS;
  const limit = Math.max(1, Math.min(options.limit ?? maxLimit, maxLimit));
  let applications: AppWithLicense[];
  if (options.applicationIds && options.applicationIds.length) {
    const ids = [...new Set(options.applicationIds)].slice(0, 90);
    const placeholders = ids.map(() => "?").join(",");
    applications = await all<AppWithLicense>(
      db,
      `SELECT a.*, l.spdx_id AS license_spdx
       FROM applications a LEFT JOIN licenses l ON l.id = a.license_id
       WHERE a.verification_status = 'published' AND a.id IN (${placeholders})
       ORDER BY a.last_checked ASC NULLS FIRST, a.id ASC
       LIMIT ?`,
      ...ids,
      limit,
    );
  } else {
    applications = await all<AppWithLicense>(
      db,
      `SELECT a.*, l.spdx_id AS license_spdx
       FROM applications a LEFT JOIN licenses l ON l.id = a.license_id
       WHERE a.verification_status = 'published'
       ORDER BY a.last_checked ASC NULLS FIRST, a.id ASC
       LIMIT ?`,
      limit,
    );
  }

  let checked = 0;
  let archived = 0;
  let quarantined = 0;
  let licenseChanges = 0;
  let linkFailures = 0;
  const warnings: string[] = [];
  const processedIds: number[] = [];
  const linkSkippedIds: number[] = [];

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
        warnings.push(`${app.name}: unsupported repository URL.`);
        await run(
          db,
          "UPDATE applications SET last_checked = ? WHERE id = ?",
          skippedAt,
          app.id,
        );
        await audit(
          app.id,
          "repository_health",
          "unsupported_repository",
          "This project is not hosted on GitHub, so the GitHub health check was skipped.",
          skippedAt,
        );
        processedIds.push(app.id);
        continue;
      }
      const [owner, name] = parsed;
      checked += 1;
      let repoValue: unknown;
      try {
        repoValue = await gh.getRepository(owner, name);
      } catch (error) {
        if (error instanceof GitHubRateLimitError) {
          warnings.push(error.message);
          await audit(app.id, "repository_health", "rate_limited", error.message, nowSql());
          break;
        }
        if (error instanceof GitHubError) {
          warnings.push(`${app.name}: ${error.message}`);
          if (isSubrequestLimitError(error.message)) {
            await audit(app.id, "repository_health", "skipped", error.message, nowSql());
            break;
          }
          await audit(app.id, "repository_health", "error", error.message, nowSql());
          processedIds.push(app.id);
          continue;
        }
        throw error;
      }

      const now = new Date();
      const nowText = nowSql(now);
      if (repoValue === null || repoValue === undefined) {
        await run(
          db,
          `UPDATE applications SET health_status = 'unknown', verification_status = 'quarantined',
             verification_note = ?, last_checked = ?, updated_at = ? WHERE id = ?`,
          "Repository is no longer publicly accessible. Manual review is required " +
            "before this listing can be published again.",
          nowText,
          nowText,
          app.id,
        );
        quarantined += 1;
        await audit(
          app.id,
          "repository_health",
          "unavailable",
          "GitHub returned 404 for the repository.",
          nowText,
        );
        processedIds.push(app.id);
        continue;
      }

      const repo = repoValue as Record<string, unknown>;
      const archivedFlag = Boolean(repo.archived);
      const lastActivity = toSqlDate(parseGithubDate(repo.pushed_at));
      const stars = Math.trunc(Number(repo.stargazers_count) || app.stars || 0);
      const forks = Math.trunc(Number(repo.forks_count) || app.forks || 0);
      const openIssues = Math.trunc(Number(repo.open_issues_count) || app.open_issues || 0);
      const health = classifyHealth({
        isArchived: archivedFlag,
        lastActivity,
        latestRelease: app.release_date,
        now,
      });
      app.is_archived = archivedFlag;
      app.stars = stars;
      app.forks = forks;
      app.open_issues = openIssues;
      app.last_activity = lastActivity;
      app.health_status = health;
      app.last_checked = nowText;
      app.license_checked_at = nowText;

      const details: Record<string, unknown> = {
        archived: archivedFlag,
        health,
        stars,
      };

      await run(
        db,
        `UPDATE applications SET is_archived = ?, stars = ?, forks = ?, open_issues = ?,
           last_activity = ?, health_status = ?, last_checked = ?, license_checked_at = ?,
           updated_at = ? WHERE id = ?`,
        archivedFlag ? 1 : 0,
        stars,
        forks,
        openIssues,
        lastActivity,
        health,
        nowText,
        nowText,
        nowText,
        app.id,
      );

      if (archivedFlag) {
        await run(
          db,
          `UPDATE applications SET verification_status = 'rejected', verification_note = ?,
             updated_at = ? WHERE id = ?`,
          "The project was archived by its maintainers and was removed from " +
            "public discovery. Its historical metadata is retained for audit.",
          nowText,
          app.id,
        );
        archived += 1;
        await audit(
          app.id,
          "repository_health",
          "archived",
          JSON.stringify(details),
          nowText,
        );
        processedIds.push(app.id);
        continue;
      }

      const licenseMeta =
        repo.license && typeof repo.license === "object"
          ? (repo.license as Record<string, unknown>)
          : {};
      const newLicense = normalizeLicense(
        typeof licenseMeta.spdx_id === "string" ? licenseMeta.spdx_id : null,
      );
      const oldLicense = app.license_spdx || null;
      if (newLicense && oldLicense && newLicense !== oldLicense) {
        licenseChanges += 1;
        quarantined += 1;
        details.license_change = { from: oldLicense, to: newLicense };
        await run(
          db,
          `UPDATE applications SET verification_status = 'quarantined', verification_note = ?,
             updated_at = ? WHERE id = ?`,
          `License evidence changed from ${oldLicense} to ${newLicense}. ` +
            "The listing was quarantined for manual revalidation.",
          nowText,
          app.id,
        );
        await audit(
          app.id,
          "license_revalidation",
          "quarantined",
          JSON.stringify(details),
          nowText,
        );
        processedIds.push(app.id);
        continue;
      }
      if (!newLicense && oldLicense) {
        warnings.push(`${app.name}: GitHub did not return license metadata this run.`);
        await audit(
          app.id,
          "license_revalidation",
          "inconclusive",
          "GitHub omitted license metadata; previous evidence preserved.",
          nowText,
        );
      }

      await run(db, "UPDATE applications SET last_checked = ? WHERE id = ?", nowText, app.id);
      await audit(
        app.id,
        "repository_health",
        health,
        JSON.stringify(details),
        nowText,
      );
      processedIds.push(app.id);
    }
  }

  await process(options.client ?? GitHubClient.fromEnv(env));

  if (checkOfficialLinks) {
    const urls = applications
      .map((app) => app.website_url)
      .filter((url): url is string => Boolean(url));
    const results = await checkLinks(urls);
    const linkNow = new Date();
    const linkNowText = nowSql(linkNow);
    for (const app of applications) {
      if (!app.website_url) continue;
      const result = results.get(app.website_url);
      if (!result) continue;
      if (result.retryable) {
        // The request never reached the site. Do not overwrite the last known
        // link status with a failure caused by the Worker's request budget.
        warnings.push(`${app.name}: official link check skipped (${result.error}).`);
        linkSkippedIds.push(app.id);
        await audit(
          app.id,
          "official_link",
          "skipped",
          JSON.stringify({
            url: result.url,
            error: result.error,
          }),
          linkNowText,
        );
        continue;
      }
      await run(
        db,
        `UPDATE applications SET website_ok = ?, last_link_check = ?, updated_at = ? WHERE id = ?`,
        result.ok ? 1 : 0,
        linkNowText,
        linkNowText,
        app.id,
      );
      if (!result.ok) linkFailures += 1;
      await audit(
        app.id,
        "official_link",
        result.ok ? "ok" : "unreachable",
        JSON.stringify({
          url: result.url,
          status: result.status_code,
          error: result.error,
        }),
        linkNowText,
      );
    }
  }

  return {
    checked,
    processed: processedIds.length,
    processed_ids: processedIds,
    link_skipped_ids: linkSkippedIds,
    archived,
    quarantined,
    license_changes: licenseChanges,
    link_failures: linkFailures,
    warnings,
  };
}

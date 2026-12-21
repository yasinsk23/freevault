/** Shared catalog and operations statistics for the admin API and MCP server. */

import { first } from "../lib/db";
import { naiveIso, toSqlDate } from "../lib/time";

export interface CatalogStats {
  published: number;
  quarantined: number;
  rejected: number;
  categories: number;
  releases_tracked: number;
  audit_events: number;
  last_discovery: string | null;
  last_successful_check: string | null;
  stale_applications: number;
  total_catalog: number;
}

export async function getCatalogStats(db: D1Database): Promise<CatalogStats> {
  const countApps = async (status?: string): Promise<number> => {
    const row = status
      ? await first<{ count: number }>(
          db,
          "SELECT COUNT(*) AS count FROM applications WHERE verification_status = ?",
          status,
        )
      : await first<{ count: number }>(db, "SELECT COUNT(*) AS count FROM applications");
    return Number(row?.count || 0);
  };
  const scalar = async (sql: string, ...values: unknown[]): Promise<number> => {
    const row = await first<{ value: number }>(db, sql, ...values);
    return Number(row?.value || 0);
  };
  const staleCutoff = toSqlDate(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000));
  const [
    published,
    quarantined,
    rejected,
    totalCatalog,
    categoriesCount,
    releasesTracked,
    auditEvents,
    latestDiscovery,
    latestCheck,
    stale,
  ] = await Promise.all([
    countApps("published"),
    countApps("quarantined"),
    countApps("rejected"),
    countApps(),
    scalar("SELECT COUNT(*) AS value FROM categories"),
    scalar("SELECT COUNT(*) AS value FROM releases"),
    scalar("SELECT COUNT(*) AS value FROM audit_logs"),
    first<{ value: string | null }>(
      db,
      "SELECT MAX(finished_at) AS value FROM discovery_jobs",
    ),
    first<{ value: string | null }>(
      db,
      "SELECT MAX(last_checked) AS value FROM applications WHERE verification_status = 'published'",
    ),
    (async () => {
      const row = await first<{ count: number }>(
        db,
        `SELECT COUNT(*) AS count FROM applications
         WHERE verification_status = 'published'
         AND (last_checked IS NULL OR last_checked < ?)`,
        staleCutoff,
      );
      return Number(row?.count || 0);
    })(),
  ]);
  return {
    published,
    quarantined,
    rejected,
    categories: categoriesCount,
    releases_tracked: releasesTracked,
    audit_events: auditEvents,
    last_discovery: naiveIso(latestDiscovery?.value ?? null),
    last_successful_check: naiveIso(latestCheck?.value ?? null),
    stale_applications: stale,
    total_catalog: totalCatalog,
  };
}

/** D1 query and hydration helpers. */

import type {
  ApplicationRow,
  CategoryRow,
  HydratedApp,
  InstallerRow,
  LicenseRow,
  PlatformRow,
  RatingRow,
  ReleaseRow,
  TagRow,
} from "./types";

function placeholders(count: number): string {
  return Array.from({ length: count }, () => "?").join(",");
}

/** D1 caps bound parameters at 100 per statement, so large IN lists must be chunked. */
const MAX_BOUND_PARAMS = 90;

function chunk<T>(items: T[], size = MAX_BOUND_PARAMS): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

/** Run a query whose single bind slot is an expanding IN list, chunking as needed. */
async function allIn<T>(
  db: D1Database,
  buildSql: (list: string) => string,
  ids: number[],
): Promise<T[]> {
  const results: T[] = [];
  for (const part of chunk(ids)) {
    const rows = await all<T>(db, buildSql(placeholders(part.length)), ...part);
    results.push(...rows);
  }
  return results;
}

export async function all<T>(db: D1Database, sql: string, ...values: unknown[]): Promise<T[]> {
  const result = await db
    .prepare(sql)
    .bind(...values)
    .all<T>();
  return (result.results || []) as T[];
}

export async function first<T>(
  db: D1Database,
  sql: string,
  ...values: unknown[]
): Promise<T | null> {
  const result = await db
    .prepare(sql)
    .bind(...values)
    .first<T>();
  return (result as T | null) ?? null;
}

export function isUniqueConstraintError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /UNIQUE constraint failed/i.test(message);
}

export async function run(
  db: D1Database,
  sql: string,
  ...values: unknown[]
): Promise<D1Result> {
  return db
    .prepare(sql)
    .bind(...values)
    .run();
}

export async function insertId(
  db: D1Database,
  sql: string,
  ...values: unknown[]
): Promise<number> {
  const row = await db
    .prepare(`${sql} RETURNING id`)
    .bind(...values)
    .first<{ id: number }>();
  return Number(row?.id ?? 0);
}

/** Load the joined category/license/platform/tag/rating data for app rows. */
export async function hydrateApps(
  db: D1Database,
  apps: ApplicationRow[],
): Promise<HydratedApp[]> {
  if (apps.length === 0) return [];
  const ids = apps.map((app) => app.id);

  const [categories, licenses, platformLinks, tagLinks, ratings, installers] = await Promise.all([
    all<CategoryRow>(db, "SELECT * FROM categories"),
    all<LicenseRow>(db, "SELECT * FROM licenses"),
    allIn<{ application_id: number; id: number; name: string; slug: string; sort_order: number }>(
      db,
      (list) => `SELECT ap.application_id, p.id, p.name, p.slug, p.sort_order
       FROM application_platforms ap JOIN platforms p ON p.id = ap.platform_id
       WHERE ap.application_id IN (${list})
       ORDER BY p.sort_order, p.id`,
      ids,
    ),
    allIn<{ application_id: number; id: number; tag_name: string; slug: string }>(
      db,
      (list) => `SELECT at.application_id, t.id, t.tag_name, t.slug
       FROM application_tags at JOIN tags t ON t.id = at.tag_id
       WHERE at.application_id IN (${list})
       ORDER BY t.tag_name`,
      ids,
    ),
    allIn<RatingRow>(
      db,
      (list) => `SELECT * FROM ratings WHERE application_id IN (${list}) ORDER BY id`,
      ids,
    ),
    allIn<InstallerRow>(
      db,
      (list) => `SELECT * FROM installer_assets WHERE application_id IN (${list}) ORDER BY id`,
      ids,
    ),
  ]);

  const categoryById = new Map(categories.map((row) => [row.id, row]));
  const licenseById = new Map(licenses.map((row) => [row.id, row]));
  const platformsByApp = new Map<number, PlatformRow[]>();
  for (const row of platformLinks) {
    const list = platformsByApp.get(row.application_id) ?? [];
    list.push({
      id: row.id,
      name: row.name,
      slug: row.slug,
      sort_order: row.sort_order,
    });
    platformsByApp.set(row.application_id, list);
  }
  const tagsByApp = new Map<number, TagRow[]>();
  for (const row of tagLinks) {
    const list = tagsByApp.get(row.application_id) ?? [];
    list.push({ id: row.id, tag_name: row.tag_name, slug: row.slug });
    tagsByApp.set(row.application_id, list);
  }
  const ratingsByApp = new Map<number, RatingRow[]>();
  for (const row of ratings) {
    const list = ratingsByApp.get(row.application_id) ?? [];
    list.push(row);
    ratingsByApp.set(row.application_id, list);
  }
  const installersByApp = new Map<number, InstallerRow[]>();
  for (const row of installers) {
    const list = installersByApp.get(row.application_id) ?? [];
    list.push(row);
    installersByApp.set(row.application_id, list);
  }

  return apps.map((app) => ({
    app,
    category:
      categoryById.get(app.category_id) ??
      ({ id: app.category_id, name: "Uncategorised", slug: "uncategorised", description: "", icon: "box", accent: "#34d399", sort_order: 0 } as CategoryRow),
    license: app.license_id != null ? licenseById.get(app.license_id) ?? null : null,
    platforms: platformsByApp.get(app.id) ?? [],
    tags: tagsByApp.get(app.id) ?? [],
    ratings: ratingsByApp.get(app.id) ?? [],
    installers: installersByApp.get(app.id) ?? [],
  }));
}

export async function hydrateApp(db: D1Database, app: ApplicationRow): Promise<HydratedApp> {
  const [hydrated] = await hydrateApps(db, [app]);
  return hydrated;
}

export async function getPublishedApp(
  db: D1Database,
  slug: string,
): Promise<ApplicationRow | null> {
  return first<ApplicationRow>(
    db,
    "SELECT * FROM applications WHERE slug = ? AND verification_status = 'published'",
    slug,
  );
}

export async function getApplication(
  db: D1Database,
  slug: string,
): Promise<ApplicationRow | null> {
  return first<ApplicationRow>(db, "SELECT * FROM applications WHERE slug = ?", slug);
}

export async function getReleases(
  db: D1Database,
  applicationId: number,
): Promise<ReleaseRow[]> {
  return all<ReleaseRow>(
    db,
    `SELECT * FROM releases WHERE application_id = ?
     ORDER BY (published_at IS NULL) ASC, published_at DESC, fetched_at DESC, id DESC`,
    applicationId,
  );
}

export async function getInstallers(
  db: D1Database,
  applicationId: number,
): Promise<InstallerRow[]> {
  return all<InstallerRow>(
    db,
    "SELECT * FROM installer_assets WHERE application_id = ? ORDER BY id",
    applicationId,
  );
}

export async function getAllRatings(
  db: D1Database,
  applicationId: number,
): Promise<RatingRow[]> {
  return all<RatingRow>(
    db,
    "SELECT * FROM ratings WHERE application_id = ? ORDER BY id",
    applicationId,
  );
}

export async function getInstaller(
  db: D1Database,
  assetId: number,
): Promise<InstallerRow | null> {
  return first<InstallerRow>(db, "SELECT * FROM installer_assets WHERE id = ?", assetId);
}

/** Resolve ratings stats without loading full rows when only scores are needed. */
export function ratingStats(ratings: Array<{ score: number }>): [number | null, number] {
  let total = 0;
  let count = 0;
  for (const rating of ratings) {
    const score = Number(rating.score);
    if (!Number.isFinite(score) || score < 1 || score > 5) continue;
    total += score;
    count += 1;
  }
  if (!count) return [null, 0];
  return [Math.round((total / count) * 100) / 100, count];
}

export function summarizeRatings(
  ratings: Array<{ score: number }>,
  userRating: number | null = null,
): {
  average: number | null;
  count: number;
  distribution: Record<string, number>;
  user_rating: number | null;
} {
  const distribution: Record<string, number> = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
  let total = 0;
  let count = 0;
  for (const rating of ratings) {
    const score = Number(rating.score);
    if (!Number.isFinite(score) || score < 1 || score > 5) continue;
    distribution[String(score)] += 1;
    total += score;
    count += 1;
  }
  return {
    average: count ? Math.round((total / count) * 100) / 100 : null,
    count,
    distribution,
    user_rating: userRating,
  };
}

/** Catalog search, filtering and similarity (ported from services/search.py). */

import { all, hydrateApps, ratingStats } from "./db";
import type { ApplicationRow, HydratedApp } from "./types";

export const SOFTWARE_TYPES: Record<string, string> = {
  desktop: "Desktop application",
  web: "Browser-based application",
  mobile: "Mobile application",
  cli: "Command-line tool",
  library: "Library or framework",
  "self-hosted": "Self-hosted application",
};

export const SORT_OPTIONS = new Set([
  "featured",
  "popular",
  "relevance",
  "newest",
  "updated",
  "name",
]);

export interface SearchParams {
  q?: string;
  category?: string | null;
  platform?: string | null;
  license?: string | null;
  software_type?: string | null;
  health?: string | null;
  sort?: string;
  page?: number;
  page_size?: number;
}

function tokenCondition(token: string): { sql: string; values: unknown[] } {
  const like = `%${token.trim()}%`;
  return {
    sql: `(
      a.name LIKE ? OR a.short_description LIKE ? OR a.description LIKE ?
      OR EXISTS (SELECT 1 FROM categories c WHERE c.id = a.category_id AND (c.name LIKE ? OR c.slug LIKE ? OR c.description LIKE ?))
      OR EXISTS (SELECT 1 FROM licenses l WHERE l.id = a.license_id AND (l.spdx_id LIKE ? OR l.name LIKE ?))
      OR EXISTS (SELECT 1 FROM application_tags at JOIN tags t ON t.id = at.tag_id WHERE at.application_id = a.id AND t.tag_name LIKE ?)
      OR EXISTS (SELECT 1 FROM application_platforms ap JOIN platforms p ON p.id = ap.platform_id WHERE ap.application_id = a.id AND p.name LIKE ?)
      OR CAST(a.software_types AS TEXT) LIKE ?
    )`,
    values: [like, like, like, like, like, like, like, like, like, like, like],
  };
}

interface Filtered {
  where: string;
  values: unknown[];
}

export function buildFilters(params: SearchParams): Filtered {
  const conditions = ["a.verification_status = 'published'"];
  const values: unknown[] = [];
  const normalized = (params.q || "").trim();
  if (normalized) {
    for (const token of normalized.split(/\s+/)) {
      if (!token) continue;
      const condition = tokenCondition(token);
      conditions.push(condition.sql);
      values.push(...condition.values);
    }
  }
  if (params.category) {
    conditions.push(
      "EXISTS (SELECT 1 FROM categories fc WHERE fc.id = a.category_id AND fc.slug = ?)",
    );
    values.push(params.category);
  }
  if (params.platform) {
    conditions.push(
      "EXISTS (SELECT 1 FROM application_platforms fap JOIN platforms fp ON fp.id = fap.platform_id WHERE fap.application_id = a.id AND fp.slug = ?)",
    );
    values.push(params.platform);
  }
  if (params.license) {
    conditions.push(
      "EXISTS (SELECT 1 FROM licenses fl WHERE fl.id = a.license_id AND fl.spdx_id = ?)",
    );
    values.push(params.license);
  }
  if (params.health) {
    conditions.push("a.health_status = ?");
    values.push(params.health);
  }
  if (params.software_type) {
    const label = SOFTWARE_TYPES[params.software_type] || params.software_type;
    conditions.push("CAST(a.software_types AS TEXT) LIKE ?");
    values.push(`%"${label}"%`);
  }
  return { where: conditions.join(" AND "), values };
}

export function buildSort(sort: string, query: string): { sql: string; values: unknown[] } {
  const resolved = SORT_OPTIONS.has(sort) ? sort : "featured";
  if (resolved === "relevance") {
    const term = query.trim();
    if (term) {
      const like = `%${term}%`;
      return {
        sql: `CASE
          WHEN a.name LIKE ? THEN 0
          WHEN EXISTS (SELECT 1 FROM application_tags rsat JOIN tags rst ON rst.id = rsat.tag_id WHERE rsat.application_id = a.id AND rst.tag_name LIKE ?) THEN 1
          WHEN EXISTS (SELECT 1 FROM categories rsc WHERE rsc.id = a.category_id AND rsc.name LIKE ?) THEN 2
          ELSE 3 END ASC,
          a.is_featured DESC, a.stars DESC, a.name ASC`,
        values: [like, like, like],
      };
    }
  }
  if (resolved === "popular") {
    return { sql: "a.stars DESC, a.name ASC", values: [] };
  }
  if (resolved === "newest") {
    return { sql: "a.discovered_at DESC, a.name ASC", values: [] };
  }
  if (resolved === "updated") {
    return {
      sql: "(a.release_date IS NULL) ASC, a.release_date DESC, a.updated_at DESC, a.name ASC",
      values: [],
    };
  }
  if (resolved === "name") {
    return { sql: "a.name ASC", values: [] };
  }
  return { sql: "a.is_featured DESC, a.stars DESC, a.name ASC", values: [] };
}

export function totalPages(total: number, pageSize: number): number {
  if (total <= 0) return 0;
  return Math.ceil(total / pageSize);
}

export async function searchApplications(
  db: D1Database,
  params: SearchParams,
): Promise<{ items: HydratedApp[]; total: number; page: number; pageSize: number }> {
  const page = Math.max(1, Math.trunc(params.page ?? 1) || 1);
  const pageSize = Math.max(1, Math.min(Math.trunc(params.page_size ?? 12) || 12, 60));
  const filters = buildFilters(params);
  const sort = buildSort(params.sort || "featured", params.q || "");

  const count = await db
    .prepare(`SELECT COUNT(a.id) AS count FROM applications a WHERE ${filters.where}`)
    .bind(...filters.values)
    .first<{ count: number }>();
  const total = Number(count?.count || 0);

  const rows = await all<ApplicationRow>(
    db,
    `SELECT a.* FROM applications a WHERE ${filters.where}
     ORDER BY ${sort.sql} LIMIT ? OFFSET ?`,
    ...filters.values,
    ...sort.values,
    pageSize,
    (page - 1) * pageSize,
  );
  return { items: await hydrateApps(db, rows), total, page, pageSize };
}

export async function getSimilarApplications(
  db: D1Database,
  app: HydratedApp,
  limit = 4,
): Promise<HydratedApp[]> {
  const rows = await all<ApplicationRow>(
    db,
    `SELECT * FROM applications
     WHERE verification_status = 'published' AND id != ?
     ORDER BY stars DESC LIMIT 40`,
    app.app.id,
  );
  const candidates = await hydrateApps(db, rows);
  const appTags = new Set(app.tags.map((tag) => tag.slug));
  const appPlatforms = new Set(app.platforms.map((platform) => platform.slug));
  const appTypes = new Set(
    Array.isArray(app.app.software_types)
      ? app.app.software_types
      : JSON.parse(app.app.software_types || "[]"),
  );

  const scored = candidates.map((candidate) => {
    const sharedTags = [...appTags].filter((tag) =>
      candidate.tags.some((item) => item.slug === tag),
    ).length;
    const sharedPlatforms = [...appPlatforms].filter((platform) =>
      candidate.platforms.some((item) => item.slug === platform),
    ).length;
    const sameCategory = candidate.app.category_id === app.app.category_id ? 1 : 0;
    const candidateTypes = new Set(
      Array.isArray(candidate.app.software_types)
        ? candidate.app.software_types
        : JSON.parse(candidate.app.software_types || "[]"),
    );
    const sameType = [...appTypes].filter((type) => candidateTypes.has(type)).length;
    const total = sameCategory * 5 + sharedTags * 2 + sharedPlatforms + sameType;
    return { candidate, total, stars: candidate.app.stars, id: candidate.app.id };
  });

  scored.sort((left, right) => {
    if (right.total !== left.total) return right.total - left.total;
    if (right.stars !== left.stars) return right.stars - left.stars;
    return right.id - left.id;
  });
  return scored
    .filter((item) => item.total > 0)
    .slice(0, limit)
    .map((item) => item.candidate);
}

export async function categoryCounts(db: D1Database): Promise<Map<number, number>> {
  const rows = await all<{ category_id: number; count: number }>(
    db,
    `SELECT category_id, COUNT(id) AS count FROM applications
     WHERE verification_status = 'published' GROUP BY category_id`,
  );
  return new Map(rows.map((row) => [row.category_id, Number(row.count)]));
}

export async function categoryTopApps(
  db: D1Database,
  limit = 5,
): Promise<Map<number, Array<Record<string, unknown>>>> {
  const rows = await all<ApplicationRow>(
    db,
    `SELECT * FROM applications WHERE verification_status = 'published'
     ORDER BY is_featured DESC, stars DESC, name ASC`,
  );
  const hydrated = await hydrateApps(db, rows);
  const grouped = new Map<number, Array<{ rank: [number, number, number, number, string]; app: HydratedApp; average: number | null; count: number }>>();
  for (const item of hydrated) {
    const [average, count] = ratingStats(item.ratings);
    const rank: [number, number, number, number, string] = [
      count ? 0 : 1,
      -(average || 0),
      -count,
      -(item.app.stars ?? 0),
      item.app.name.toLowerCase(),
    ];
    const list = grouped.get(item.app.category_id) ?? [];
    list.push({ rank, app: item, average, count });
    grouped.set(item.app.category_id, list);
  }
  const result = new Map<number, Array<Record<string, unknown>>>();
  for (const [categoryId, items] of grouped) {
    items.sort((left, right) => {
      for (let index = 0; index < 4; index += 1) {
        const a = left.rank[index];
        const b = right.rank[index];
        if (a < b) return -1;
        if (a > b) return 1;
      }
      const leftName = left.rank[4];
      const rightName = right.rank[4];
      if (leftName < rightName) return -1;
      if (leftName > rightName) return 1;
      return 0;
    });
    result.set(
      categoryId,
      items.slice(0, limit).map(({ app, average, count }) => ({
        id: app.app.id,
        name: app.app.name,
        slug: app.app.slug,
        repository_url: app.app.repository_url,
        website_url: app.app.website_url,
        logo_url: null,
        rating_average: average,
        rating_count: count,
      })),
    );
  }
  return result;
}

export function softwareTypeOptions(): Array<{ slug: string; name: string }> {
  return Object.entries(SOFTWARE_TYPES).map(([slug, name]) => ({ slug, name }));
}

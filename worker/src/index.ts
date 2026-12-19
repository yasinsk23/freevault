/** FreeVault Cloudflare Worker API (port of the FastAPI backend). */

import { Hono, type Context } from "hono";

import type { Env } from "./env";
import { numberEnv } from "./env";
import { buildAlternativeGroups } from "./lib/alternatives";
import {
  all,
  first,
  getReleases,
  getInstaller,
  getAllRatings,
  getPublishedApp,
  hydrateApp,
  hydrateApps,
  insertId,
  isUniqueConstraintError,
  run,
  summarizeRatings,
} from "./lib/db";
import { ApiError, errorResponse, jsonResponse } from "./lib/errors";
import { HEALTH_LABELS, HEALTH_RULES } from "./lib/health";
import {
  bodyObject,
  clientIp,
  enforceRateLimit,
  isAllowedOrigin,
  optionalBodyObject,
  queryInt,
  queryOptional,
  queryString,
  readBool,
  readInt,
  readString,
  readStringArray,
  requireAdmin,
} from "./lib/http";
import {
  applyVerification,
  needsVerification,
  verifyInstaller,
} from "./lib/installer-verification";
import {
  InstallerValidationError,
  ensureSafeToPublish,
  isPublic,
  normalizeArchitecture,
  normalizePlatform,
  normalizeSha256,
  normalizeStatus,
  normalizeStorage,
  publicInstallers,
  resolveLicensePolicy,
  validateInstallerUrl,
} from "./lib/installers";
import {
  SOFTWARE_TYPES,
  categoryCounts,
  categoryTopApps,
  getSimilarApplications,
  searchApplications,
  totalPages,
} from "./lib/search";
import {
  appCard,
  appDetail,
  categorySummary,
  comparedApp,
  installerAdminOut,
  installerOut,
  releaseFeedItem,
  releaseOut,
} from "./lib/serializers";
import { naiveIso, nowSql, toSqlDate } from "./lib/time";
import type {
  ApplicationRow,
  AuditLogRow,
  CategoryRow,
  CommentRow,
  DiscoveryJobRow,
  HydratedApp,
  InstallerRow,
  LicenseRow,
  PlatformRow,
  ReleaseRow,
  SuggestionRow,
} from "./lib/types";
import { sha256Hex } from "./lib/utils";
import { runDiscovery, DiscoveryInputError } from "./services/discovery";
import { auditHealth, HEALTH_AUDIT_MAX_LIMIT_WITH_LINKS } from "./services/health-audit";
import { mirrorApplications } from "./services/mirroring";
import { refreshReleases, RELEASE_REFRESH_MAX_LIMIT } from "./services/releases";
import { getInstallerStorage, StorageError } from "./services/storage/github";
import {
  SuggestionError,
  SuggestionInputError,
  submitSuggestion,
  suggestionReceipt,
} from "./services/suggestions";

type AppEnv = { Bindings: Env };

const app = new Hono<AppEnv>();

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "geolocation=(), microphone=(), camera=()",
};

function corsHeaders(env: Env, origin: string | null): Record<string, string> {
  if (!origin || !isAllowedOrigin(env, origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Expose-Headers": "X-Request-ID",
    Vary: "Origin",
  };
}

function errorResponseFor(error: unknown): Response {
  if (error instanceof ApiError) return errorResponse(error);
  console.error("Unhandled error", error);
  return jsonResponse(
    { detail: "An unexpected server error occurred. Please try again later." },
    500,
  );
}

// Hono converts thrown errors into responses at the innermost dispatch, so
// without this hook ApiError statuses would surface as generic 500s.
app.onError((error) => errorResponseFor(error));

// Request ID, CORS, security headers, and the global API rate limit all live in
// one outer middleware so every response (including errors) receives headers.
app.use("*", async (c, next) => {
  const request = c.req.raw;
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  const requestId =
    request.headers.get("x-request-id") ||
    crypto.randomUUID().replace(/-/g, "").slice(0, 16);

  if (
    request.method === "OPTIONS" &&
    origin &&
    request.headers.get("access-control-request-method")
  ) {
    if (!isAllowedOrigin(c.env, origin)) {
      return new Response("Disallowed CORS origin", { status: 400 });
    }
    const headers: Record<string, string> = {
      ...SECURITY_HEADERS,
      ...corsHeaders(c.env, origin),
      "X-Request-ID": requestId,
      "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers":
        request.headers.get("access-control-request-headers") ||
        "Authorization, Content-Type",
      "Access-Control-Max-Age": "600",
    };
    return new Response(null, { status: 200, headers });
  }

  try {
    if (url.pathname.startsWith("/api")) {
      const isAdmin = url.pathname.startsWith("/api/admin");
      await enforceRateLimit(
        request,
        c.env,
        {
          bucket: isAdmin ? "admin" : "public",
          limit: isAdmin ? 12 : 180,
          windowSeconds: 60,
          message: "Too many requests. Please slow down and try again shortly.",
        },
        { withRetryPayload: true },
      );
    }
    await next();
  } catch (error) {
    c.res = errorResponseFor(error);
  }

  const headers = new Headers(c.res.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(key)) headers.set(key, value);
  }
  headers.set("X-Request-ID", requestId);
  for (const [key, value] of Object.entries(corsHeaders(c.env, origin))) {
    headers.set(key, value);
  }
  c.res = new Response(c.res.body, {
    status: c.res.status,
    statusText: c.res.statusText,
    headers,
  });
});

// Admin authentication for every /api/admin route.
app.use("/api/admin/*", async (c, next) => {
  await requireAdmin(c.env, c.req.raw);
  await next();
});
app.use("/api/admin", async (c, next) => {
  await requireAdmin(c.env, c.req.raw);
  await next();
});

function parseId(raw: string, detail = "Invalid identifier."): number {
  if (!/^\d+$/.test(raw)) throw new ApiError(422, detail);
  const value = Number(raw);
  if (!Number.isSafeInteger(value)) throw new ApiError(422, detail);
  return value;
}

function boolValue(value: unknown): boolean {
  return Boolean(value);
}

/* --------------------------------------------------------------------------
 * System
 * ------------------------------------------------------------------------ */

app.get("/api/health", async (c) => {
  const db = c.env.DB;
  let database = "ok";
  try {
    await db.prepare("SELECT 1").first();
  } catch {
    database = "unavailable";
  }
  const count = async (status: string): Promise<number> => {
    const row = await first<{ count: number }>(
      db,
      "SELECT COUNT(*) AS count FROM applications WHERE verification_status = ?",
      status,
    );
    return Number(row?.count || 0);
  };
  const [published, quarantined, rejected, categoriesRow] = await Promise.all([
    count("published"),
    count("quarantined"),
    count("rejected"),
    first<{ count: number }>(db, "SELECT COUNT(*) AS count FROM categories"),
  ]);
  return jsonResponse({
    status: database === "ok" ? "ok" : "degraded",
    service: "FreeVault API",
    version: c.env.APP_VERSION || "1.0.0",
    database,
    catalog: {
      published,
      quarantined,
      rejected,
      categories: Number(categoriesRow?.count || 0),
    },
    timestamp: new Date().toISOString(),
  });
});

app.get("/api", (c) =>
  jsonResponse({
    name: "FreeVault API",
    version: c.env.APP_VERSION || "1.0.0",
    tagline: "Discover more. Pay less. Use open source.",
    docs: "/docs",
  }),
);

/* --------------------------------------------------------------------------
 * Applications
 * ------------------------------------------------------------------------ */

function listPayload(
  items: HydratedApp[],
  total: number,
  page: number,
  pageSize: number,
): Record<string, unknown> {
  return {
    items: items.map(appCard),
    page,
    page_size: pageSize,
    total,
    total_pages: totalPages(total, pageSize),
  };
}

function searchParamsFromQuery(c: Context<AppEnv>) {
  const page = queryInt(c, "page", { default: 1, min: 1 });
  const pageSize = queryInt(c, "page_size", { default: 12, min: 1, max: 60 });
  const q = queryString(c, "q", { default: "", maxLength: 200 });
  return {
    q,
    category: queryOptional(c, "category"),
    platform: queryOptional(c, "platform"),
    license: queryOptional(c, "license"),
    software_type: queryOptional(c, "software_type"),
    health: queryOptional(c, "health"),
    sort: queryString(c, "sort", { default: "featured" }),
    page,
    page_size: pageSize,
  };
}

app.get("/api/apps", async (c) => {
  const params = searchParamsFromQuery(c);
  const result = await searchApplications(c.env.DB, params);
  return jsonResponse(
    listPayload(result.items, result.total, result.page, result.pageSize),
  );
});

app.get("/api/apps/search", async (c) => {
  const params = searchParamsFromQuery(c);
  const result = await searchApplications(c.env.DB, params);
  return jsonResponse({
    results: result.items.map(appCard),
    page: result.page,
    page_size: result.pageSize,
    total: result.total,
    total_pages: totalPages(result.total, result.pageSize),
    query: params.q,
  });
});

async function listPublishedApps(
  db: D1Database,
  order: string,
  limit: number,
): Promise<Record<string, unknown>[]> {
  const rows = await all<ApplicationRow>(
    db,
    `SELECT * FROM applications WHERE verification_status = 'published'
     ORDER BY ${order} LIMIT ?`,
    limit,
  );
  return (await hydrateApps(db, rows)).map(appCard);
}

app.get("/api/apps/featured", async (c) => {
  const limit = queryInt(c, "limit", { default: 6, min: 1, max: 12 });
  return jsonResponse(
    await listPublishedApps(c.env.DB, "stars DESC", limit),
  );
});

app.get("/api/apps/recent", async (c) => {
  const limit = queryInt(c, "limit", { default: 8, min: 1, max: 20 });
  return jsonResponse(
    await listPublishedApps(c.env.DB, "discovered_at DESC", limit),
  );
});

app.get("/api/apps/updated", async (c) => {
  const limit = queryInt(c, "limit", { default: 8, min: 1, max: 20 });
  return jsonResponse(
    await listPublishedApps(
      c.env.DB,
      "(release_date IS NULL) ASC, release_date DESC, updated_at DESC",
      limit,
    ),
  );
});

async function publishedAppOr404(db: D1Database, slug: string): Promise<ApplicationRow> {
  const row = await getPublishedApp(db, slug);
  if (!row) throw new ApiError(404, "Application not found.");
  return row;
}

app.get("/api/apps/:slug", async (c) => {
  const db = c.env.DB;
  const row = await publishedAppOr404(db, c.req.param("slug"));
  const hydrated = await hydrateApp(db, row);
  const [releases, similar] = await Promise.all([
    getReleases(db, row.id),
    getSimilarApplications(db, hydrated),
  ]);
  return jsonResponse(appDetail(hydrated, releases, similar));
});

app.get("/api/apps/:slug/releases", async (c) => {
  const db = c.env.DB;
  const row = await publishedAppOr404(db, c.req.param("slug"));
  const releases = await getReleases(db, row.id);
  return jsonResponse(releases.map(releaseOut));
});

app.get("/api/apps/:slug/installers", async (c) => {
  const db = c.env.DB;
  const row = await publishedAppOr404(db, c.req.param("slug"));
  const hydrated = await hydrateApp(db, row);
  const items = publicInstallers(hydrated).map(installerOut);
  return jsonResponse({ items, total: items.length });
});

app.get("/api/apps/:slug/alternatives", async (c) => {
  const db = c.env.DB;
  const row = await publishedAppOr404(db, c.req.param("slug"));
  const hydrated = await hydrateApp(db, row);
  const similar = await getSimilarApplications(db, hydrated, 6);
  return jsonResponse(similar.map(appCard));
});

/* --------------------------------------------------------------------------
 * Ratings
 * ------------------------------------------------------------------------ */

app.get("/api/apps/:slug/ratings", async (c) => {
  const db = c.env.DB;
  let clientId: string | null = null;
  const rawClientId = c.req.query("client_id");
  if (rawClientId !== undefined) {
    if (
      rawClientId.length < 8 ||
      rawClientId.length > 64 ||
      !/^[A-Za-z0-9_-]+$/.test(rawClientId)
    ) {
      throw new ApiError(422, "Query parameter 'client_id' has an invalid format.");
    }
    clientId = rawClientId;
  }
  const row = await publishedAppOr404(db, c.req.param("slug"));
  const ratings = await getAllRatings(db, row.id);
  let userRating: number | null = null;
  if (clientId) {
    const found = ratings.find((rating) => rating.client_id === clientId);
    userRating = found ? Number(found.score) : null;
  }
  return jsonResponse({ ...summarizeRatings(ratings, userRating), message: null });
});

app.post("/api/apps/:slug/ratings", async (c) => {
  const db = c.env.DB;
  const body = await bodyObject(c);
  const score = readInt(body, "score", { required: true, min: 1, max: 5 }) as number;
  const feedbackRaw = readString(body, "feedback", { nullable: true, maxLength: 1000 });
  const clientIdRaw = readString(body, "client_id", {
    nullable: true,
    minLength: 8,
    maxLength: 64,
    pattern: /^[A-Za-z0-9_-]+$/,
  });
  const sourceRaw = readString(body, "source", { maxLength: 30 });
  const clientId = clientIdRaw ?? null;
  const sourceInput = sourceRaw ?? "app_page";

  await enforceRateLimit(
    c.req.raw,
    c.env,
    {
      bucket: "ratings",
      limit: 20,
      windowSeconds: 600,
      message: "Too many ratings from this address. Try again later.",
    },
  );

  const row = await publishedAppOr404(db, c.req.param("slug"));
  const feedback =
    String(feedbackRaw ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .join(" ")
      .slice(0, 1000)
      .trim() || null;
  const source = ["app_page", "download_prompt"].includes(sourceInput)
    ? sourceInput
    : "app_page";
  const ip = clientIp(c.req.raw);
  const ipHash = (
    await sha256Hex(`${ip}:${c.env.ADMIN_API_TOKEN || ""}`)
  ).slice(0, 32);
  const nowText = nowSql();

  let existingId: number | null = null;
  if (clientId) {
    const existing = await first<{ id: number }>(
      db,
      "SELECT id FROM ratings WHERE application_id = ? AND client_id = ?",
      row.id,
      clientId,
    );
    existingId = existing ? existing.id : null;
  }

  let ratingScore = score;
  let message: string;
  if (existingId !== null) {
    await run(
      db,
      `UPDATE ratings SET score = ?, feedback = ?, source = ?, ip_hash = ?,
         updated_at = ? WHERE id = ?`,
      score,
      feedback,
      source,
      ipHash,
      nowText,
      existingId,
    );
    message = "Your rating was updated. Thank you!";
  } else {
    let inserted = true;
    try {
      await insertId(
        db,
        `INSERT INTO ratings (application_id, score, feedback, client_id, source,
           ip_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        row.id,
        score,
        feedback,
        clientId,
        source,
        ipHash,
        nowText,
        nowText,
      );
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;
      inserted = false;
      await run(
        db,
        `UPDATE ratings SET score = ?, feedback = ?, source = ?, ip_hash = ?,
           updated_at = ? WHERE application_id = ? AND client_id = ?`,
        score,
        feedback,
        source,
        ipHash,
        nowText,
        row.id,
        clientId,
      );
    }
    message = inserted
      ? "Thanks for rating this app."
      : "Your rating was updated. Thank you!";
  }

  const ratings = await getAllRatings(db, row.id);
  const summary = summarizeRatings(ratings, ratingScore);
  return jsonResponse({ ...summary, message });
});

/* --------------------------------------------------------------------------
 * Comments
 * ------------------------------------------------------------------------ */

function commentOut(comment: CommentRow): Record<string, unknown> {
  return {
    id: comment.id,
    author: comment.author_name,
    body: comment.body,
    created_at: naiveIso(comment.created_at),
  };
}

app.get("/api/apps/:slug/comments", async (c) => {
  const db = c.env.DB;
  const row = await publishedAppOr404(db, c.req.param("slug"));
  const comments = await all<CommentRow>(
    db,
    `SELECT * FROM comments WHERE application_id = ? AND is_hidden = 0
     ORDER BY created_at DESC LIMIT 100`,
    row.id,
  );
  return jsonResponse(comments.map(commentOut));
});

app.post("/api/apps/:slug/comments", async (c) => {
  const db = c.env.DB;
  const body = await bodyObject(c);
  const authorRaw = readString(body, "author", { nullable: true, maxLength: 60 });
  const text = readString(body, "body", {
    required: true,
    minLength: 2,
    maxLength: 1200,
  }) as string;

  await enforceRateLimit(
    c.req.raw,
    c.env,
    {
      bucket: "comments",
      limit: 5,
      windowSeconds: 600,
      message: "Too many comments from this address. Try again later.",
    },
  );

  const row = await publishedAppOr404(db, c.req.param("slug"));
  const normalized = text.split(/\s+/).filter(Boolean).join(" ");
  if (normalized.length < 2) {
    throw new ApiError(400, "Write a few more words before posting.");
  }
  const urlMatches = normalized.match(/https?:\/\/|www\./gi);
  if (urlMatches && urlMatches.length > 2) {
    throw new ApiError(400, "Please keep links to a minimum.");
  }
  const author =
    String(authorRaw ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .join(" ")
      .slice(0, 60)
      .trim() || "Anonymous";
  const ip = clientIp(c.req.raw);
  const ipHash = (
    await sha256Hex(`${ip}:${c.env.ADMIN_API_TOKEN || ""}`)
  ).slice(0, 32);
  const nowText = nowSql();

  const id = await insertId(
    db,
    `INSERT INTO comments (application_id, author_name, body, is_hidden, ip_hash, created_at)
     VALUES (?, ?, ?, 0, ?, ?)`,
    row.id,
    author,
    normalized,
    ipHash,
    nowText,
  );
  const created = await first<CommentRow>(db, "SELECT * FROM comments WHERE id = ?", id);
  if (!created) throw new Error("Comment was not stored.");
  return jsonResponse(commentOut(created), 201);
});

/* --------------------------------------------------------------------------
 * Suggestions
 * ------------------------------------------------------------------------ */

app.post("/api/suggestions", async (c) => {
  const body = await bodyObject(c);
  const repository = readString(body, "repository", {
    required: true,
    minLength: 3,
    maxLength: 500,
  }) as string;
  const note = readString(body, "note", { nullable: true, maxLength: 500 }) ?? null;

  await enforceRateLimit(
    c.req.raw,
    c.env,
    {
      bucket: "suggestions",
      limit: 5,
      windowSeconds: 3600,
      message: "Too many suggestions from this address. Try again later.",
    },
  );

  try {
    const result = await submitSuggestion(c.env.DB, c.env, {
      repository,
      note,
    });
    return jsonResponse(result);
  } catch (error) {
    if (error instanceof SuggestionInputError) throw new ApiError(400, error.message);
    if (error instanceof SuggestionError) throw new ApiError(502, error.message);
    throw error;
  }
});

app.get("/api/suggestions/:suggestion_id", async (c) => {
  const id = parseId(c.req.param("suggestion_id"), "Invalid suggestion identifier.");
  const receipt = await suggestionReceipt(c.env.DB, id);
  if (!receipt) throw new ApiError(404, "Suggestion not found.");
  return jsonResponse(receipt);
});

/* --------------------------------------------------------------------------
 * Discovery: releases feed, alternatives, compare
 * ------------------------------------------------------------------------ */

app.get("/api/releases", async (c) => {
  const db = c.env.DB;
  const page = queryInt(c, "page", { default: 1, min: 1 });
  const pageSize = queryInt(c, "page_size", { default: 20, min: 1, max: 60 });
  const q = queryString(c, "q", { default: "", maxLength: 120 });
  const category = queryOptional(c, "category");
  const platform = queryOptional(c, "platform");
  const sinceRaw = c.req.query("since_days");
  let sinceDays: number | null = null;
  if (sinceRaw !== undefined && sinceRaw !== "") {
    sinceDays = queryInt(c, "since_days", { default: 0, min: 1, max: 3650 });
  }

  const conditions = ["a.verification_status = 'published'"];
  const values: unknown[] = [];
  const normalized = q.trim();
  if (normalized) {
    for (const token of normalized.split(/\s+/).filter(Boolean)) {
      const like = `%${token}%`;
      conditions.push(`(
        a.name LIKE ? OR a.short_description LIKE ? OR r.version LIKE ?
        OR EXISTS (
          SELECT 1 FROM application_tags at JOIN tags t ON t.id = at.tag_id
          WHERE at.application_id = a.id AND t.tag_name LIKE ?
        )
      )`);
      values.push(like, like, like, like);
    }
  }
  if (category) {
    conditions.push(
      "EXISTS (SELECT 1 FROM categories fc WHERE fc.id = a.category_id AND fc.slug = ?)",
    );
    values.push(category);
  }
  if (platform) {
    conditions.push(
      "EXISTS (SELECT 1 FROM application_platforms ap JOIN platforms p ON p.id = ap.platform_id WHERE ap.application_id = a.id AND p.slug = ?)",
    );
    values.push(platform);
  }
  if (sinceDays !== null) {
    const cutoff = toSqlDate(new Date(Date.now() - sinceDays * 24 * 60 * 60 * 1000));
    conditions.push(
      "(r.published_at >= ? OR (r.published_at IS NULL AND r.fetched_at >= ?))",
    );
    values.push(cutoff, cutoff);
  }
  const where = conditions.join(" AND ");
  const countRow = await first<{ count: number }>(
    db,
    `SELECT COUNT(r.id) AS count FROM releases r
     JOIN applications a ON a.id = r.application_id WHERE ${where}`,
    ...values,
  );
  const total = Number(countRow?.count || 0);
  const rows = await all<ReleaseRow & { __app_id: number }>(
    db,
    `SELECT r.*, r.application_id AS __app_id FROM releases r
     JOIN applications a ON a.id = r.application_id
     WHERE ${where}
     ORDER BY (r.published_at IS NULL) ASC, r.published_at DESC, r.fetched_at DESC, r.id DESC
     LIMIT ? OFFSET ?`,
    ...values,
    pageSize,
    (page - 1) * pageSize,
  );

  const appIds = [...new Set(rows.map((row) => Number(row.application_id)))];
  let appMap = new Map<number, HydratedApp>();
  if (appIds.length > 0) {
    const placeholders = appIds.map(() => "?").join(",");
    const appRows = await all<ApplicationRow>(
      db,
      `SELECT * FROM applications WHERE id IN (${placeholders})`,
      ...appIds,
    );
    const hydrated = await hydrateApps(db, appRows);
    appMap = new Map(hydrated.map((item) => [item.app.id, item]));
  }
  const items = rows
    .map((row) => {
      const application = appMap.get(Number(row.application_id));
      return application ? releaseFeedItem(row, application) : null;
    })
    .filter((item): item is Record<string, unknown> => item !== null);

  return jsonResponse({
    items,
    page,
    page_size: pageSize,
    total,
    total_pages: totalPages(total, pageSize),
    generated_at: new Date().toISOString(),
  });
});

app.get("/api/alternatives", async (c) =>
  jsonResponse(await buildAlternativeGroups(c.env.DB)),
);

app.get("/api/compare", async (c) => {
  const rawSlugs = c.req.query("slugs");
  if (rawSlugs === undefined) {
    throw new ApiError(422, "Query parameter 'slugs' is required.");
  }
  if (rawSlugs.length > 400) {
    throw new ApiError(422, "Query parameter 'slugs' is too long.");
  }
  const requested: string[] = [];
  for (const part of rawSlugs.split(",")) {
    const slug = part.trim();
    if (slug && !requested.includes(slug)) requested.push(slug);
  }
  if (requested.length < 2) {
    throw new ApiError(422, "Choose at least two applications to compare.");
  }
  if (requested.length > 4) {
    throw new ApiError(422, "You can compare up to four applications at a time.");
  }
  const db = c.env.DB;
  const placeholders = requested.map(() => "?").join(",");
  const rows = await all<ApplicationRow>(
    db,
    `SELECT * FROM applications WHERE verification_status = 'published'
     AND slug IN (${placeholders})`,
    ...requested,
  );
  const bySlug = new Map(rows.map((row) => [row.slug, row]));
  const orderedRows = requested
    .map((slug) => bySlug.get(slug))
    .filter((row): row is ApplicationRow => Boolean(row));
  if (orderedRows.length < 2) {
    throw new ApiError(
      404,
      "At least two of those applications could not be found in the published catalog.",
    );
  }
  const ordered = await hydrateApps(db, orderedRows);

  const sharedPlatforms = (() => {
    const sets = ordered.map(
      (item) => new Set(item.platforms.map((platform) => platform.name)),
    );
    if (!sets.length) return [];
    return [...sets.reduce((acc, set) => new Set([...acc].filter((v) => set.has(v))))].sort();
  })();
  const sharedTypes = (() => {
    const sets = ordered.map(
      (item) => new Set(
        Array.isArray(item.app.software_types)
          ? item.app.software_types
          : JSON.parse((item.app.software_types as string) || "[]") as string[],
      ),
    );
    if (!sets.length) return [];
    return [...sets.reduce((acc, set) => new Set([...acc].filter((v) => set.has(v))))].sort();
  })();
  const tagLookup = new Map<string, string>();
  for (const item of ordered) {
    for (const tag of item.tags) {
      if (!tagLookup.has(tag.tag_name.toLowerCase())) {
        tagLookup.set(tag.tag_name.toLowerCase(), tag.tag_name);
      }
    }
  }
  const tagSets = ordered.map(
    (item) => new Set(item.tags.map((tag) => tag.tag_name.toLowerCase())),
  );
  const sharedTagKeys = [...tagSets.reduce((acc, set) => new Set([...acc].filter((v) => set.has(v))))];
  const sharedTags = sharedTagKeys
    .map((key) => tagLookup.get(key))
    .filter((value): value is string => Boolean(value))
    .sort();

  return jsonResponse({
    items: ordered.map(comparedApp),
    shared_platforms: sharedPlatforms,
    shared_software_types: sharedTypes,
    shared_tags: sharedTags,
  });
});

/* --------------------------------------------------------------------------
 * Categories, licenses, platforms, filters
 * ------------------------------------------------------------------------ */

app.get("/api/categories", async (c) => {
  const db = c.env.DB;
  const [counts, topApps, categories] = await Promise.all([
    categoryCounts(db),
    categoryTopApps(db, 5),
    all<CategoryRow>(db, "SELECT * FROM categories ORDER BY sort_order, name"),
  ]);
  return jsonResponse(
    categories.map((category) => ({
      ...categorySummary(category),
      description: category.description,
      application_count: counts.get(category.id) ?? 0,
      top_apps: topApps.get(category.id) ?? [],
    })),
  );
});

app.get("/api/categories/:slug", async (c) => {
  const db = c.env.DB;
  const category = await first<CategoryRow>(
    db,
    "SELECT * FROM categories WHERE slug = ?",
    c.req.param("slug"),
  );
  if (!category) throw new ApiError(404, "Category not found.");
  const countRow = await first<{ count: number }>(
    db,
    `SELECT COUNT(*) AS count FROM applications
     WHERE category_id = ? AND verification_status = 'published'`,
    category.id,
  );
  return jsonResponse({
    ...categorySummary(category),
    description: category.description,
    application_count: Number(countRow?.count || 0),
  });
});

async function publishedLicenses(db: D1Database): Promise<LicenseRow[]> {
  return all<LicenseRow>(
    db,
    `SELECT l.* FROM licenses l WHERE EXISTS (
       SELECT 1 FROM applications a WHERE a.license_id = l.id
       AND a.verification_status = 'published'
     ) ORDER BY l.spdx_id`,
  );
}

async function publishedPlatforms(db: D1Database): Promise<PlatformRow[]> {
  return all<PlatformRow>(
    db,
    `SELECT p.* FROM platforms p WHERE EXISTS (
       SELECT 1 FROM application_platforms ap JOIN applications a ON a.id = ap.application_id
       WHERE ap.platform_id = p.id AND a.verification_status = 'published'
     ) ORDER BY p.sort_order`,
  );
}

app.get("/api/licenses", async (c) => {
  const licenses = await publishedLicenses(c.env.DB);
  return jsonResponse(
    licenses.map((license) => ({
      id: license.id,
      spdx_id: license.spdx_id,
      name: license.name,
      osi_approved: Boolean(license.osi_approved),
      url: license.url,
      policy_notes: license.policy_notes,
    })),
  );
});

app.get("/api/platforms", async (c) => {
  const platforms = await publishedPlatforms(c.env.DB);
  return jsonResponse(
    platforms.map((platform) => ({
      id: platform.id,
      name: platform.name,
      slug: platform.slug,
    })),
  );
});

app.get("/api/filters", async (c) => {
  const db = c.env.DB;
  const [counts, categories, licenses, platforms] = await Promise.all([
    categoryCounts(db),
    all<CategoryRow>(db, "SELECT * FROM categories ORDER BY sort_order"),
    publishedLicenses(db),
    publishedPlatforms(db),
  ]);
  const health = Object.entries(HEALTH_LABELS).map(([key, label]) => ({
    slug: key,
    name: label,
    description: HEALTH_RULES[key],
  }));
  return jsonResponse({
    categories: categories.map((category) => ({
      ...categorySummary(category),
      description: category.description,
      count: counts.get(category.id) ?? 0,
    })),
    platforms: platforms.map((platform) => ({
      name: platform.name,
      slug: platform.slug,
    })),
    licenses: licenses.map((license) => ({
      spdx_id: license.spdx_id,
      name: license.name,
      osi_approved: Boolean(license.osi_approved),
    })),
    software_types: SOFTWARE_TYPES,
    health,
  });
});

/* --------------------------------------------------------------------------
 * Installers (public download)
 * ------------------------------------------------------------------------ */

async function persistVerification(
  db: D1Database,
  asset: InstallerRow,
): Promise<void> {
  await run(
    db,
    "UPDATE installer_assets SET status = ?, verified_at = ?, updated_at = ? WHERE id = ?",
    asset.status,
    asset.verified_at,
    nowSql(),
    asset.id,
  );
}

app.get("/api/installers/:asset_id/download", async (c) => {
  const db = c.env.DB;
  const assetId = parseId(c.req.param("asset_id"), "Invalid installer identifier.");
  const asset = await getInstaller(db, assetId);
  if (!asset || !isPublic(asset)) {
    throw new ApiError(404, "Installer not found.");
  }
  if (needsVerification(asset, c.env)) {
    const result = await verifyInstaller(asset, c.env);
    applyVerification(asset, result);
    await persistVerification(db, asset);
    if (!result.ok) {
      if (result.integrity) {
        throw new ApiError(
          409,
          "This installer failed integrity verification and is no longer available. Please try again later.",
        );
      }
      throw new ApiError(
        503,
        "The installer mirror could not be checked. Please retry.",
        { "Retry-After": "60" },
      );
    }
  }
  return new Response(null, {
    status: 302,
    headers: {
      Location: asset.mirror_url as string,
      "Cache-Control": "no-store",
    },
  });
});

/* --------------------------------------------------------------------------
 * Admin: installers
 * ------------------------------------------------------------------------ */

interface AdminInstallerRow extends InstallerRow {
  application_name: string | null;
  application_slug: string | null;
}

async function loadAdminInstaller(
  db: D1Database,
  id: number,
): Promise<AdminInstallerRow | null> {
  return first<AdminInstallerRow>(
    db,
    `SELECT ia.*, a.name AS application_name, a.slug AS application_slug
     FROM installer_assets ia LEFT JOIN applications a ON a.id = ia.application_id
     WHERE ia.id = ?`,
    id,
  );
}

function adminInstallerOut(row: AdminInstallerRow): Record<string, unknown> {
  return installerAdminOut(row, row.application_name, row.application_slug);
}

app.get("/api/admin/installers", async (c) => {
  const db = c.env.DB;
  const applicationIdRaw = c.req.query("application_id");
  let applicationId: number | null = null;
  if (applicationIdRaw !== undefined && applicationIdRaw !== "") {
    if (!/^-?\d+$/.test(applicationIdRaw)) {
      throw new ApiError(422, "Query parameter 'application_id' must be an integer.");
    }
    applicationId = Number(applicationIdRaw);
  }
  const statusRaw = queryOptional(c, "status");
  let status: string | null = null;
  if (statusRaw !== null) {
    try {
      status = normalizeStatus(statusRaw);
    } catch (error) {
      if (error instanceof InstallerValidationError) {
        throw new ApiError(422, error.message);
      }
      throw error;
    }
  }
  const limit = queryInt(c, "limit", { default: 100, min: 1, max: 500 });
  const conditions: string[] = [];
  const values: unknown[] = [];
  if (applicationId !== null) {
    conditions.push("ia.application_id = ?");
    values.push(applicationId);
  }
  if (status !== null) {
    conditions.push("ia.status = ?");
    values.push(status);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = await all<AdminInstallerRow>(
    db,
    `SELECT ia.*, a.name AS application_name, a.slug AS application_slug
     FROM installer_assets ia LEFT JOIN applications a ON a.id = ia.application_id
     ${where}
     ORDER BY ia.application_id, ia.platform, ia.architecture LIMIT ?`,
    ...values,
    limit,
  );
  return jsonResponse(rows.map(adminInstallerOut));
});

interface InstallerFields {
  platform: string;
  architecture: string;
  version: string;
  file_name: string;
  official_url: string | null;
  mirror_url: string | null;
  storage: string;
  release_tag: string | null;
  size_bytes: number | null;
  sha256: string | null;
  status: string;
  redistribution_approved: boolean;
  notes: string | null;
  license_policy: string;
}

function normalizeInstallerFields(
  candidate: InstallerFields,
  spdxId: string | null,
): InstallerFields {
  const normalized: InstallerFields = {
    ...candidate,
    platform: normalizePlatform(candidate.platform),
    architecture: normalizeArchitecture(candidate.architecture),
    storage: normalizeStorage(candidate.storage),
    status: normalizeStatus(candidate.status),
    sha256: normalizeSha256(candidate.sha256),
    official_url: validateInstallerUrl(candidate.official_url, "official_url"),
    mirror_url: validateInstallerUrl(candidate.mirror_url, "mirror_url"),
    license_policy: resolveLicensePolicy(spdxId)[0],
    redistribution_approved: Boolean(candidate.redistribution_approved),
  };
  ensureSafeToPublish({
    mirror_url: normalized.mirror_url,
    sha256: normalized.sha256,
    redistribution_approved: normalized.redistribution_approved,
    license_policy: normalized.license_policy,
  });
  return normalized;
}

function applyInstallerPayload(
  target: InstallerFields,
  body: Record<string, unknown>,
  mode: "create" | "update",
): void {
  const has = (field: string) => Object.prototype.hasOwnProperty.call(body, field);
  const isCreate = mode === "create";

  if (isCreate || has("platform")) {
    const value = readString(body, "platform", {
      required: isCreate,
      nullable: !isCreate,
    });
    if (value !== undefined && value !== null) target.platform = value;
  }
  if (isCreate || has("architecture")) {
    const value = readString(body, "architecture", { nullable: !isCreate });
    if (value !== undefined && value !== null) target.architecture = value;
  }
  if (isCreate || has("version")) {
    const value = readString(body, "version", {
      required: isCreate,
      nullable: !isCreate,
      minLength: 1,
      maxLength: 100,
    });
    if (value !== undefined && value !== null) target.version = value;
  }
  if (isCreate || has("file_name")) {
    const value = readString(body, "file_name", {
      required: isCreate,
      nullable: !isCreate,
      minLength: 1,
      maxLength: 255,
    });
    if (value !== undefined && value !== null) target.file_name = value;
  }
  if (has("official_url")) {
    const value = readString(body, "official_url", { nullable: true, maxLength: 1000 });
    if (value !== undefined) target.official_url = value ?? null;
  }
  if (has("mirror_url")) {
    const value = readString(body, "mirror_url", { nullable: true, maxLength: 1000 });
    if (value !== undefined) target.mirror_url = value ?? null;
  }
  if (has("release_tag")) {
    const value = readString(body, "release_tag", { nullable: true, maxLength: 120 });
    if (value !== undefined) target.release_tag = value ?? null;
  }
  if (isCreate || has("storage")) {
    const value = readString(body, "storage", { nullable: !isCreate });
    if (value !== undefined && value !== null) target.storage = value;
  }
  if (has("size_bytes")) {
    const value = readInt(body, "size_bytes", { nullable: true, min: 0 });
    if (value !== undefined) target.size_bytes = value ?? null;
  }
  if (has("sha256")) {
    const value = readString(body, "sha256", { nullable: true, maxLength: 64 });
    if (value !== undefined) target.sha256 = value ?? null;
  }
  if (isCreate || has("status")) {
    const value = readString(body, "status", { nullable: !isCreate });
    if (value !== undefined && value !== null) target.status = value;
  }
  if (has("redistribution_approved")) {
    const raw = body.redistribution_approved;
    if (raw === null && !isCreate) {
      // explicit null leaves the stored value unchanged
    } else {
      const value = readBool(body, "redistribution_approved", {});
      if (value !== undefined) target.redistribution_approved = value;
    }
  }
  if (has("notes")) {
    const value = readString(body, "notes", { nullable: true, maxLength: 2000 });
    if (value !== undefined) target.notes = value ?? null;
  }
}

async function licenseForApplication(
  db: D1Database,
  app: ApplicationRow,
): Promise<LicenseRow | null> {
  if (app.license_id === null || app.license_id === undefined) return null;
  return first<LicenseRow>(db, "SELECT * FROM licenses WHERE id = ?", app.license_id);
}

app.post("/api/admin/installers", async (c) => {
  const db = c.env.DB;
  const body = await bodyObject(c);
  const slug = readString(body, "slug", {
    required: true,
    minLength: 1,
    maxLength: 180,
  }) as string;

  const candidate: InstallerFields = {
    platform: "windows",
    architecture: "x64",
    version: "0",
    file_name: "installer",
    official_url: null,
    mirror_url: null,
    storage: "official",
    release_tag: null,
    size_bytes: null,
    sha256: null,
    status: "pending",
    redistribution_approved: false,
    notes: null,
    license_policy: "official-only",
  };
  applyInstallerPayload(candidate, body, "create");

  const application = await first<ApplicationRow>(
    db,
    "SELECT * FROM applications WHERE slug = ?",
    slug.trim(),
  );
  if (!application) throw new ApiError(404, "Application not found.");
  const license = await licenseForApplication(db, application);

  let normalized: InstallerFields;
  try {
    normalized = normalizeInstallerFields(candidate, license ? license.spdx_id : null);
  } catch (error) {
    if (error instanceof InstallerValidationError) {
      throw new ApiError(422, error.message);
    }
    throw error;
  }

  const existing = await first<InstallerRow>(
    db,
    `SELECT * FROM installer_assets WHERE application_id = ? AND platform = ?
     AND architecture = ? AND version = ?`,
    application.id,
    normalized.platform,
    normalized.architecture,
    normalized.version,
  );

  const nowText = nowSql();
  if (existing) {
    const updated: InstallerFields = {
      platform: existing.platform,
      architecture: existing.architecture,
      version: existing.version,
      file_name: existing.file_name,
      official_url: existing.official_url,
      mirror_url: existing.mirror_url,
      storage: existing.storage,
      release_tag: existing.release_tag,
      size_bytes: existing.size_bytes,
      sha256: existing.sha256,
      status: existing.status,
      redistribution_approved: Boolean(existing.redistribution_approved),
      notes: existing.notes,
      license_policy: existing.license_policy,
    };
    applyInstallerPayload(updated, body, "update");
    try {
      normalized = normalizeInstallerFields(updated, license ? license.spdx_id : null);
    } catch (error) {
      if (error instanceof InstallerValidationError) {
        throw new ApiError(422, error.message);
      }
      throw error;
    }
    await run(
      db,
      `UPDATE installer_assets SET platform = ?, architecture = ?, version = ?,
         file_name = ?, official_url = ?, mirror_url = ?, storage = ?, release_tag = ?,
         size_bytes = ?, sha256 = ?, status = ?, redistribution_approved = ?,
         license_policy = ?, notes = ?, updated_at = ? WHERE id = ?`,
      normalized.platform,
      normalized.architecture,
      normalized.version,
      normalized.file_name,
      normalized.official_url,
      normalized.mirror_url,
      normalized.storage,
      normalized.release_tag,
      normalized.size_bytes,
      normalized.sha256,
      normalized.status,
      normalized.redistribution_approved ? 1 : 0,
      normalized.license_policy,
      normalized.notes,
      nowText,
      existing.id,
    );
    const fresh = await loadAdminInstaller(db, existing.id);
    if (!fresh) throw new Error("Installer was not stored.");
    return jsonResponse(adminInstallerOut(fresh), 200);
  }

  let id: number;
  try {
    id = await insertId(
      db,
      `INSERT INTO installer_assets (
         application_id, platform, architecture, version, file_name, official_url,
         mirror_url, storage, release_tag, size_bytes, sha256, status,
         redistribution_approved, license_policy, notes, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      application.id,
      normalized.platform,
      normalized.architecture,
      normalized.version,
      normalized.file_name,
      normalized.official_url,
      normalized.mirror_url,
      normalized.storage,
      normalized.release_tag,
      normalized.size_bytes,
      normalized.sha256,
      normalized.status,
      normalized.redistribution_approved ? 1 : 0,
      normalized.license_policy,
      normalized.notes,
      nowText,
      nowText,
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError(409, "An installer for this build already exists.");
    }
    throw error;
  }
  const fresh = await loadAdminInstaller(db, id);
  if (!fresh) throw new Error("Installer was not stored.");
  return jsonResponse(adminInstallerOut(fresh), 201);
});

app.patch("/api/admin/installers/:asset_id", async (c) => {
  const db = c.env.DB;
  const assetId = parseId(c.req.param("asset_id"), "Invalid installer identifier.");
  const asset = await first<InstallerRow>(
    db,
    "SELECT * FROM installer_assets WHERE id = ?",
    assetId,
  );
  if (!asset) throw new ApiError(404, "Installer not found.");
  const body = await bodyObject(c);
  const application = await first<ApplicationRow>(
    db,
    "SELECT * FROM applications WHERE id = ?",
    asset.application_id,
  );
  const license = application ? await licenseForApplication(db, application) : null;

  const candidate: InstallerFields = {
    platform: asset.platform,
    architecture: asset.architecture,
    version: asset.version,
    file_name: asset.file_name,
    official_url: asset.official_url,
    mirror_url: asset.mirror_url,
    storage: asset.storage,
    release_tag: asset.release_tag,
    size_bytes: asset.size_bytes,
    sha256: asset.sha256,
    status: asset.status,
    redistribution_approved: Boolean(asset.redistribution_approved),
    notes: asset.notes,
    license_policy: asset.license_policy,
  };
  applyInstallerPayload(candidate, body, "update");

  let normalized: InstallerFields;
  try {
    normalized = normalizeInstallerFields(candidate, license ? license.spdx_id : null);
  } catch (error) {
    if (error instanceof InstallerValidationError) {
      throw new ApiError(422, error.message);
    }
    throw error;
  }

  const candidateRow: InstallerRow = {
    ...asset,
    ...normalized,
    redistribution_approved: normalized.redistribution_approved ? 1 : 0,
  };
  let verifiedAt = asset.verified_at;
  if (candidateRow.status === "available" && isPublic(candidateRow) && verifiedAt === null) {
    verifiedAt = nowSql();
  }
  try {
    await run(
      db,
      `UPDATE installer_assets SET platform = ?, architecture = ?, version = ?,
         file_name = ?, official_url = ?, mirror_url = ?, storage = ?, release_tag = ?,
         size_bytes = ?, sha256 = ?, status = ?, redistribution_approved = ?,
         license_policy = ?, notes = ?, verified_at = ?, updated_at = ? WHERE id = ?`,
      normalized.platform,
      normalized.architecture,
      normalized.version,
      normalized.file_name,
      normalized.official_url,
      normalized.mirror_url,
      normalized.storage,
      normalized.release_tag,
      normalized.size_bytes,
      normalized.sha256,
      normalized.status,
      normalized.redistribution_approved ? 1 : 0,
      normalized.license_policy,
      normalized.notes,
      verifiedAt,
      nowSql(),
      asset.id,
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError(
        409,
        "Another installer already uses this platform, architecture, and version.",
      );
    }
    throw error;
  }
  const fresh = await loadAdminInstaller(db, asset.id);
  if (!fresh) throw new Error("Installer was not stored.");
  return jsonResponse(adminInstallerOut(fresh));
});

app.post("/api/admin/installers/:asset_id/verify", async (c) => {
  const db = c.env.DB;
  const assetId = parseId(c.req.param("asset_id"), "Invalid installer identifier.");
  const asset = await first<InstallerRow>(
    db,
    "SELECT * FROM installer_assets WHERE id = ?",
    assetId,
  );
  if (!asset) throw new ApiError(404, "Installer not found.");
  if (!asset.mirror_url || !asset.sha256) {
    throw new ApiError(
      422,
      "A mirror URL and SHA-256 digest are required for verification.",
    );
  }
  const result = await verifyInstaller(asset, c.env);
  applyVerification(asset, result);
  await persistVerification(db, asset);
  return jsonResponse({
    id: asset.id,
    ok: result.ok,
    sha256: result.sha256,
    size_bytes: result.size_bytes,
    message: result.message,
    status: asset.status,
    verified_at: naiveIso(asset.verified_at),
  });
});

app.delete("/api/admin/installers/:asset_id", async (c) => {
  const db = c.env.DB;
  const assetId = parseId(c.req.param("asset_id"), "Invalid installer identifier.");
  const asset = await first<{ id: number }>(
    db,
    "SELECT id FROM installer_assets WHERE id = ?",
    assetId,
  );
  if (!asset) throw new ApiError(404, "Installer not found.");
  await run(db, "DELETE FROM installer_assets WHERE id = ?", assetId);
  return new Response(null, { status: 204 });
});

/* --------------------------------------------------------------------------
 * Admin: discovery, releases, audit, jobs, quarantine, stats, logs, moderation
 * ------------------------------------------------------------------------ */

function jobOut(job: DiscoveryJobRow): Record<string, unknown> {
  return {
    id: job.id,
    query: job.query,
    status: job.status,
    started_at: naiveIso(job.started_at),
    finished_at: naiveIso(job.finished_at),
    repositories_found: job.repositories_found,
    projects_published: job.projects_published,
    projects_quarantined: job.projects_quarantined,
    projects_rejected: job.projects_rejected,
    error_details: job.error_details,
  };
}

app.post("/api/admin/discover", async (c) => {
  const db = c.env.DB;
  const body = await optionalBodyObject(c);
  let queries: string[] | null = null;
  let perQuery = 5;
  if (body) {
    const parsedQueries = readStringArray(body, "queries", {
      nullable: true,
      maxItems: 12,
    });
    queries = parsedQueries ?? null;
    perQuery = readInt(body, "per_query", { min: 1, max: 15 }) ?? 5;
  }
  let result;
  try {
    result = await runDiscovery(db, c.env, { queries, perQuery });
  } catch (error) {
    if (error instanceof DiscoveryInputError) {
      throw new ApiError(422, error.message);
    }
    throw error;
  }
  const job = await first<DiscoveryJobRow>(
    db,
    "SELECT * FROM discovery_jobs WHERE id = ?",
    result.jobId,
  );
  return jsonResponse({
    job: job ? jobOut(job) : null,
    summary: {
      repositories_found: result.repositoriesFound,
      published: result.published,
      quarantined: result.quarantined,
      rejected: result.rejected,
    },
    warnings: result.warnings,
  });
});

app.post("/api/admin/refresh-releases", async (c) => {
  const body = await optionalBodyObject(c);
  let slugs: string[] | null = null;
  let limit = RELEASE_REFRESH_MAX_LIMIT;
  if (body) {
    const parsedSlugs = readStringArray(body, "slugs", {
      nullable: true,
      maxItems: 100,
    });
    slugs = parsedSlugs ?? null;
    limit = readInt(body, "limit", { min: 1, max: 100 }) ?? RELEASE_REFRESH_MAX_LIMIT;
  }
  const result = await refreshReleases(c.env.DB, c.env, { slugs, limit });
  return jsonResponse({ summary: result });
});

app.post("/api/admin/installers/discover", async (c) => {
  const body = await bodyObject(c);
  const slugs = readStringArray(body, "slugs", {
    required: true,
    minItems: 1,
    maxItems: 30,
  }) as string[];
  const platformRaw = readString(body, "platform", {}) ?? "windows";
  const architectureRaw = readString(body, "architecture", { nullable: true }) ?? null;
  const force = readBool(body, "force", { default: false }) ?? false;
  const dryRun = readBool(body, "dry_run", { default: false }) ?? false;

  let platform: string;
  let architecture: string | null = null;
  try {
    platform = normalizePlatform(platformRaw);
    if (architectureRaw) architecture = normalizeArchitecture(architectureRaw);
  } catch (error) {
    if (error instanceof InstallerValidationError) {
      throw new ApiError(422, error.message);
    }
    throw error;
  }

  let storage;
  try {
    storage = getInstallerStorage(c.env);
  } catch (error) {
    if (error instanceof StorageError) {
      throw new ApiError(503, error.message);
    }
    throw error;
  }

  const result = await mirrorApplications(c.env.DB, c.env, slugs, {
    platform,
    architecture,
    force,
    dryRun,
    storage,
  });
  return jsonResponse(result);
});

app.post("/api/admin/audit", async (c) => {
  const body = await optionalBodyObject(c);
  let checkLinks = true;
  let limit: number | undefined;
  if (body) {
    checkLinks = readBool(body, "check_links", { default: true }) ?? true;
    limit = readInt(body, "limit", { min: 1, max: 500 }) ?? undefined;
  }
  const result = await auditHealth(c.env.DB, c.env, {
    checkOfficialLinks: checkLinks,
    limit,
  });
  return jsonResponse({ summary: result });
});

app.get("/api/admin/jobs", async (c) => {
  const limit = queryInt(c, "limit", { default: 25, min: 1, max: 100 });
  const jobs = await all<DiscoveryJobRow>(
    c.env.DB,
    "SELECT * FROM discovery_jobs ORDER BY started_at DESC LIMIT ?",
    limit,
  );
  return jsonResponse(jobs.map(jobOut));
});

app.get("/api/admin/quarantine", async (c) => {
  const reviewStatus = queryString(c, "review_status", { default: "quarantined" });
  if (!/^(quarantined|rejected|all)$/.test(reviewStatus)) {
    throw new ApiError(422, "Query parameter 'review_status' has an invalid format.");
  }
  const limit = queryInt(c, "limit", { default: 100, min: 1, max: 500 });
  const rows =
    reviewStatus === "all"
      ? await all<ApplicationRow>(
          c.env.DB,
          `SELECT * FROM applications WHERE verification_status IN ('quarantined', 'rejected')
           ORDER BY discovered_at DESC LIMIT ?`,
          limit,
        )
      : await all<ApplicationRow>(
          c.env.DB,
          `SELECT * FROM applications WHERE verification_status = ?
           ORDER BY discovered_at DESC LIMIT ?`,
          reviewStatus,
          limit,
        );
  return jsonResponse(
    rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      repository_url: row.repository_url,
      verification_status: row.verification_status,
      verification_note: row.verification_note,
      discovered_at: naiveIso(row.discovered_at),
    })),
  );
});

app.get("/api/admin/stats", async (c) => {
  const db = c.env.DB;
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
  return jsonResponse({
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
  });
});

app.get("/api/admin/audit-logs", async (c) => {
  const limit = queryInt(c, "limit", { default: 50, min: 1, max: 200 });
  const rows = await all<AuditLogRow & { application_name: string | null }>(
    c.env.DB,
    `SELECT al.*, a.name AS application_name FROM audit_logs al
     LEFT JOIN applications a ON a.id = al.application_id
     ORDER BY al.checked_at DESC LIMIT ?`,
    limit,
  );
  return jsonResponse(
    rows.map((log) => ({
      id: log.id,
      application_id: log.application_id,
      application_name: log.application_name,
      job_id: log.job_id,
      check_type: log.check_type,
      result: log.result,
      details: log.details,
      checked_at: naiveIso(log.checked_at),
    })),
  );
});

app.get("/api/admin/suggestions", async (c) => {
  const limit = queryInt(c, "limit", { default: 50, min: 1, max: 200 });
  const suggestions = await all<SuggestionRow>(
    c.env.DB,
    "SELECT * FROM suggestions ORDER BY created_at DESC LIMIT ?",
    limit,
  );
  return jsonResponse(
    suggestions.map((suggestion) => ({
      id: suggestion.id,
      repository_url: suggestion.repository_url,
      repository_full_name: suggestion.repository_full_name,
      note: suggestion.note,
      status: suggestion.status,
      reason: suggestion.reason,
      application_id: suggestion.application_id,
      created_at: naiveIso(suggestion.created_at),
    })),
  );
});

app.get("/api/admin/comments", async (c) => {
  const visibility = queryString(c, "visibility", { default: "all" });
  if (!/^(all|visible|hidden)$/.test(visibility)) {
    throw new ApiError(422, "Query parameter 'visibility' has an invalid format.");
  }
  const limit = queryInt(c, "limit", { default: 100, min: 1, max: 200 });
  const conditions: string[] = [];
  if (visibility === "visible") conditions.push("cm.is_hidden = 0");
  else if (visibility === "hidden") conditions.push("cm.is_hidden = 1");
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = await all<
    CommentRow & { application_name: string | null; application_slug: string | null }
  >(
    c.env.DB,
    `SELECT cm.*, a.name AS application_name, a.slug AS application_slug
     FROM comments cm LEFT JOIN applications a ON a.id = cm.application_id
     ${where}
     ORDER BY cm.created_at DESC LIMIT ?`,
    limit,
  );
  return jsonResponse(
    rows.map((comment) => ({
      id: comment.id,
      application_id: comment.application_id,
      application_name: comment.application_name,
      application_slug: comment.application_slug,
      author: comment.author_name,
      body: comment.body,
      is_hidden: Boolean(comment.is_hidden),
      created_at: naiveIso(comment.created_at),
    })),
  );
});

app.post("/api/admin/comments/:comment_id/moderate", async (c) => {
  const db = c.env.DB;
  const commentId = parseId(c.req.param("comment_id"), "Invalid comment identifier.");
  const body = await bodyObject(c);
  const hidden = readBool(body, "hidden", { default: true }) ?? true;
  const comment = await first<{ id: number }>(
    db,
    "SELECT id FROM comments WHERE id = ?",
    commentId,
  );
  if (!comment) throw new ApiError(404, "Comment not found.");
  await run(db, "UPDATE comments SET is_hidden = ? WHERE id = ?", hidden ? 1 : 0, commentId);
  return jsonResponse({ id: commentId, is_hidden: hidden });
});

/* --------------------------------------------------------------------------
 * Fallbacks
 * ------------------------------------------------------------------------ */

app.notFound((c) => {
  const path = new URL(c.req.url).pathname;
  if (path.startsWith("/api")) {
    return jsonResponse({ detail: "Not Found" }, 404);
  }
  return jsonResponse(
    {
      detail:
        "This Worker serves the FreeVault API. The web frontend is hosted on Cloudflare Pages.",
    },
    404,
  );
});

/* --------------------------------------------------------------------------
 * Scheduled jobs (Cloudflare Cron Triggers)
 * ------------------------------------------------------------------------ */

async function runScheduledJob(env: Env, cron: string): Promise<void> {
  if ((env.SCHEDULER_ENABLED || "true").trim().toLowerCase() === "false") return;
  try {
    if (cron === "15 3 * * *") {
      const perQuery = numberEnv(env.SCHEDULER_DISCOVERY_PER_QUERY, 5);
      const result = await runDiscovery(env.DB, env, { perQuery });
      console.log(
        `Scheduled discovery ${result.jobId} finished: ${result.published} published, ${result.quarantined} quarantined`,
      );
    } else if (cron === "0 */6 * * *") {
      const limit = numberEnv(env.SCHEDULER_RELEASE_LIMIT, RELEASE_REFRESH_MAX_LIMIT);
      const result = await refreshReleases(env.DB, env, { limit });
      console.log(
        `Scheduled release refresh checked ${result.checked} apps and added ${result.new_releases} releases`,
      );
    } else if (cron === "30 4 * * *") {
      const limit = numberEnv(env.SCHEDULER_HEALTH_LIMIT, HEALTH_AUDIT_MAX_LIMIT_WITH_LINKS);
      const result = await auditHealth(env.DB, env, {
        checkOfficialLinks: true,
        limit,
      });
      console.log(
        `Scheduled health audit checked ${result.checked} apps (${result.link_failures} link failures)`,
      );
    } else {
      console.warn(`Unknown cron expression: ${cron}`);
    }
  } catch (error) {
    console.error(`Scheduled job failed for cron '${cron}'`, error);
  }
}

export { app };

export default {
  fetch: (request: Request, env: Env, ctx: ExecutionContext): Response | Promise<Response> =>
    app.fetch(request, env, ctx),
  async scheduled(
    controller: ScheduledController,
    env: Env,
    _ctx: ExecutionContext,
  ): Promise<void> {
    await runScheduledJob(env, controller.cron);
  },
};

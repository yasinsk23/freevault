import { env, SELF } from "cloudflare:test";
import { afterEach, describe, expect, it } from "vitest";
import type { Env } from "../src/env";
import { DEV_ADMIN_TOKEN, getAdminToken } from "../src/env";
import { requireAdmin } from "../src/lib/http";
import { ApiError } from "../src/lib/errors";

const testEnv = env as unknown as Env;
const ADMIN_TOKEN = "test-admin-token";
const ALLOWED_ORIGIN = "https://freevault.pages.dev";
const API = "https://freevault-api.test";

let ipCounter = 0;

function freshIp(): string {
  ipCounter += 1;
  return `10.${Math.floor(ipCounter / 250) % 250}.${ipCounter % 250}.${(ipCounter * 7) % 250 + 1}`;
}

async function api(
  path: string,
  init: RequestInit & { json?: unknown; ip?: string } = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("cf-connecting-ip", init.ip ?? freshIp());
  let body = init.body;
  if (init.json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(init.json);
  }
  const { json: _json, ip: _ip, ...rest } = init;
  return SELF.fetch(`${API}${path}`, { ...rest, headers, body });
}

async function jsonApi<T = unknown>(
  path: string,
  init: RequestInit & { json?: unknown; ip?: string } = {},
): Promise<{ response: Response; data: T }> {
  const response = await api(path, init);
  const data = (await response.json()) as T;
  return { response, data };
}

function adminHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return { Authorization: `Bearer ${ADMIN_TOKEN}`, ...extra };
}

async function cleanup(): Promise<void> {
  await testEnv.DB.batch([
    testEnv.DB.prepare("DELETE FROM ratings"),
    testEnv.DB.prepare("DELETE FROM comments"),
    testEnv.DB.prepare("DELETE FROM rate_limits"),
    testEnv.DB.prepare("DELETE FROM installer_assets WHERE version LIKE 'test-%'"),
    testEnv.DB.prepare("DELETE FROM suggestions WHERE id > 1"),
  ]);
}

afterEach(async () => {
  await cleanup();
});

describe("system, catalog, and trust surfaces", () => {
  it("reports health and catalog counts", async () => {
    const { response, data } = await jsonApi<{
      status: string;
      service: string;
      database: string;
      catalog: Record<string, number>;
      timestamp: string;
    }>("/api/health");
    expect(response.status).toBe(200);
    expect(data.status).toBe("ok");
    expect(data.service).toBe("FreeVault API");
    expect(data.database).toBe("ok");
    expect(data.catalog).toEqual({ published: 395, quarantined: 1, rejected: 0, categories: 11 });
    expect(Number.isNaN(Date.parse(data.timestamp))).toBe(false);
  });

  it("supports pagination, sorting, and catalog filters", async () => {
    const first = await jsonApi<{
      items: Array<Record<string, unknown>>;
      page: number;
      page_size: number;
      total: number;
      total_pages: number;
    }>("/api/apps?page=1&page_size=5&sort=popular");
    expect(first.response.status).toBe(200);
    expect(first.data.total).toBe(395);
    expect(first.data.items).toHaveLength(5);
    expect(first.data.page).toBe(1);
    expect(first.data.page_size).toBe(5);
    expect(first.data.total_pages).toBe(79);
    expect(first.data.items[0].slug).toBeTruthy();
    expect(first.data.items[0].trust).toBeTruthy();

    const second = await jsonApi<{ items: Array<{ id: number }> }>(
      "/api/apps?page=2&page_size=5&sort=popular",
    );
    expect(second.response.status).toBe(200);
    const firstIds = new Set(first.data.items.map((item) => item.id));
    expect(second.data.items.every((item) => !firstIds.has(item.id))).toBe(true);

    for (const bad of [
      "/api/apps?page=0",
      "/api/apps?page=abc",
      "/api/apps?page_size=0",
      "/api/apps?page_size=61",
    ]) {
      const { response } = await jsonApi(bad);
      expect(response.status).toBe(422);
    }

    const filtered = await jsonApi<{ items: Array<Record<string, any>> }>(
      "/api/apps?category=photo-design&platform=windows&license=GPL-3.0-or-later&q=gimp",
    );
    expect(filtered.response.status).toBe(200);
    expect(filtered.data.items.length).toBeGreaterThan(0);
    for (const item of filtered.data.items) {
      expect(item.category.slug).toBe("photo-design");
      expect(item.license.spdx_id).toBe("GPL-3.0-or-later");
      expect(item.platforms).toContain("Windows");
      expect(item.slug).toContain("gimp");
    }

    const search = await jsonApi<{
      results: Array<Record<string, unknown>>;
      query: string;
      total: number;
      page: number;
      page_size: number;
      total_pages: number;
    }>("/api/apps/search?q=photo&page=1&page_size=5");
    expect(search.response.status).toBe(200);
    expect(search.data.query).toBe("photo");
    expect(search.data.results.length).toBeGreaterThan(0);
    expect(search.data.results.length).toBeLessThanOrEqual(5);
  });

  it("exposes universal Android APKs and newly added Android apps", async () => {
    const { response, data } = await jsonApi<Record<string, any>>("/api/apps/bitchord");
    expect(response.status).toBe(200);
    expect(data.platforms).toContain("Android");
    const android = data.direct_downloads.filter(
      (item: Record<string, any>) => item.platform === "android",
    );
    expect(android).toHaveLength(2);
    expect(android.filter((item: Record<string, any>) => item.variant === "Android TV")).toHaveLength(1);
    expect(
      android.every((item: Record<string, any>) => item.architecture === "universal"),
    ).toBe(true);
    expect(android.some((item: Record<string, any>) => item.architecture === "arm64")).toBe(false);

    const notesnook = await jsonApi<Record<string, any>>("/api/apps/notesnook");
    const notesnookAndroid = notesnook.data.direct_downloads.filter(
      (item: Record<string, any>) => item.platform === "android",
    );
    // Only an architecture-specific split exists, so keep exactly one fallback.
    expect(notesnookAndroid).toHaveLength(1);

    const jellyfin = await jsonApi<Record<string, any>>("/api/apps/jellyfin");
    expect(jellyfin.response.status).toBe(200);
    expect(jellyfin.data.platforms).toContain("Android");
    expect(jellyfin.data.direct_downloads).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ platform: "android", variant: "Libre" }),
        expect.objectContaining({ platform: "android", variant: "Proprietary" }),
      ]),
    );
  });

  it("returns app detail with trust labels and source links", async () => {
    const { response, data } = await jsonApi<Record<string, any>>("/api/apps/gimp");
    expect(response.status).toBe(200);
    expect(data.slug).toBe("gimp");
    expect(data.verification_status).toBe("published");
    expect(data.license.spdx_id).toBe("GPL-3.0-or-later");
    expect(Array.isArray(data.platforms)).toBe(true);
    expect(Array.isArray(data.tags)).toBe(true);
    expect(data.direct_downloads.length).toBeGreaterThan(0);
    expect(data.direct_downloads[0]).toMatchObject({
      platform: expect.any(String),
      architecture: expect.any(String),
      version: expect.any(String),
      file_name: expect.any(String),
      url: expect.stringMatching(/^https:\/\//),
    });
    expect(data.trust).toMatchObject({
      status: "partial",
      label: "Partially verified",
      disclaimer: expect.stringContaining("not a malware scan"),
    });
    const dimensions = Object.fromEntries(
      data.trust.dimensions.map((dimension: any) => [dimension.key, dimension]),
    );
    expect(dimensions.metadata.status).toBe("verified");
    expect(dimensions.metadata.status_label).toBe("Verified");
    expect(dimensions.license.status).toBe("verified");
    expect(dimensions.source.status).toBe("verified");
    expect(dimensions.integrity.status).toBe("pending");
    expect(dimensions.integrity.status_label).toBe("Pending verification");
    expect(Array.isArray(data.releases)).toBe(true);
    expect(Array.isArray(data.similar_apps)).toBe(true);
    expect(data.installers).toEqual([]);
  });

  it("keeps all curated catalog apps published", async () => {
    for (const slug of ["vlc", "libreoffice"]) {
      const { response, data } = await jsonApi<Record<string, any>>(`/api/apps/${slug}`);
      expect(response.status).toBe(200);
      expect(data.verification_status).toBe("published");
    }
    const { data } = await jsonApi<{ total: number }>("/api/apps?page_size=1");
    expect(data.total).toBe(395);
    for (const slug of ["piskel", "tensorflow-playground", "lights"]) {
      const { response } = await jsonApi(`/api/apps/${slug}`);
      expect(response.status).toBe(slug === "lights" ? 404 : 200);
    }
  });

  it("handles missing apps and nested app resources", async () => {
    const missing = await jsonApi("/api/apps/does-not-exist");
    expect(missing.response.status).toBe(404);
    expect(missing.data).toEqual({ detail: "Application not found." });

    const releases = await jsonApi<unknown[]>("/api/apps/gimp/releases");
    expect(releases.response.status).toBe(200);
    expect(Array.isArray(releases.data)).toBe(true);

    const maybeAlternatives = await jsonApi<Record<string, any>[]>(
      "/api/apps/gimp/alternatives",
    );
    expect(maybeAlternatives.response.status).toBe(200);
    expect(Array.isArray(maybeAlternatives.data)).toBe(true);

    const installers = await jsonApi<{ items: unknown[]; total: number }>(
      "/api/apps/gimp/installers",
    );
    expect(installers.response.status).toBe(200);
    expect(installers.data).toEqual({ items: [], total: 0 });
  });
});

describe("categories, licenses, platforms, releases, and comparison", () => {
  it("exposes category metadata and top apps in the list only", async () => {
    const list = await jsonApi<Record<string, any>[]>("/api/categories");
    expect(list.response.status).toBe(200);
    expect(list.data).toHaveLength(11);
    expect(list.data.map((category) => category.slug)).toEqual(
      expect.arrayContaining(["games-play", "creative-experiments"]),
    );
    for (const category of list.data) {
      expect(category.slug).toBeTruthy();
      expect(Array.isArray(category.top_apps)).toBe(true);
      expect(category.top_apps.length).toBeGreaterThan(0);
      expect(category.top_apps.length).toBeLessThanOrEqual(5);
    }

    const detail = await jsonApi<Record<string, any>>("/api/categories/photo-design");
    expect(detail.response.status).toBe(200);
    expect(detail.data.slug).toBe("photo-design");
    expect(detail.data.application_count).toBeGreaterThan(0);
    expect(detail.data).not.toHaveProperty("top_apps");

    const missing = await jsonApi("/api/categories/nope");
    expect(missing.response.status).toBe(404);
  });

  it("lists licenses, platforms, and filter metadata", async () => {
    const licenses = await jsonApi<Record<string, any>[]>("/api/licenses");
    expect(licenses.response.status).toBe(200);
    expect(licenses.data).toHaveLength(17);
    expect(licenses.data.every((license) => typeof license.spdx_id === "string")).toBe(true);

    const platforms = await jsonApi<Record<string, any>[]>("/api/platforms");
    expect(platforms.response.status).toBe(200);
    expect(platforms.data).toHaveLength(6);

    const filters = await jsonApi<{
      categories: Array<{ count: number }>;
      platforms: unknown[];
      licenses: unknown[];
      software_types: unknown[];
      health: Array<{ slug: string; name: string }>;
    }>("/api/filters");
    expect(filters.response.status).toBe(200);
    expect(filters.data.categories.reduce((sum, item) => sum + item.count, 0)).toBe(395);
    expect(filters.data.platforms.length).toBe(6);
    expect(filters.data.licenses.length).toBe(17);
    expect(filters.data.health.length).toBeGreaterThan(0);
  });

  it("serves release feeds and filters", async () => {
    const feed = await jsonApi<{
      items: Array<Record<string, any>>;
      page: number;
      page_size: number;
      total: number;
      total_pages: number;
      generated_at: string;
    }>("/api/releases?page_size=5");
    expect(feed.response.status).toBe(200);
    expect(feed.data.items).toHaveLength(5);
    expect(feed.data.total).toBeGreaterThan(5);
    expect(feed.data.items[0]).toMatchObject({
      id: expect.any(Number),
      version: expect.any(String),
      application: expect.objectContaining({ slug: expect.any(String) }),
    });

    const filtered = await jsonApi<{ items: Array<{ application: { slug: string } }>; total: number }>(
      "/api/releases?q=gimp&page_size=10",
    );
    expect(filtered.response.status).toBe(200);
    expect(filtered.data.items.every((item) => item.application.slug.includes("gimp"))).toBe(true);

    const bad = await jsonApi("/api/releases?page_size=61");
    expect(bad.response.status).toBe(422);
  });

  it("serves alternatives and comparison results with validation", async () => {
    const groups = await jsonApi<Array<Record<string, any>>>("/api/alternatives");
    expect(groups.response.status).toBe(200);
    expect(groups.data.length).toBeGreaterThan(0);
    expect(groups.data[0]).toMatchObject({
      tag: expect.any(String),
      product: expect.any(String),
      apps: expect.any(Array),
    });

    const comparison = await jsonApi<{
      items: Array<Record<string, any>>;
      shared_platforms: string[];
      shared_software_types: string[];
      shared_tags: unknown[];
    }>("/api/compare?slugs=gimp,krita,inkscape");
    expect(comparison.response.status).toBe(200);
    expect(comparison.data.items.map((item) => item.slug)).toEqual(["gimp", "krita", "inkscape"]);
    expect(comparison.data.shared_platforms).toEqual(
      expect.arrayContaining(["Linux", "Windows", "macOS"]),
    );
    expect(Array.isArray(comparison.data.shared_tags)).toBe(true);

    expect((await jsonApi("/api/compare")).response.status).toBe(422);
    expect((await jsonApi("/api/compare?slugs=gimp")).response.status).toBe(422);
    expect((await jsonApi("/api/compare?slugs=gimp,krita,inkscape,vlc,blender")).response.status).toBe(
      422,
    );
    const unknown = await jsonApi<{ detail: string }>("/api/compare?slugs=gimp,not-real");
    expect(unknown.response.status).toBe(404);
    expect(unknown.data.detail).toContain("could not be found");
  });
});

describe("ratings", () => {
  it("validates, creates, updates, and summarizes ratings by client", async () => {
    const initial = await jsonApi<Record<string, unknown>>("/api/apps/gimp/ratings");
    expect(initial.response.status).toBe(200);
    expect(initial.data).toEqual({
      average: null,
      count: 0,
      distribution: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 },
      user_rating: null,
      message: null,
    });

    for (const payload of [
      { score: 0 },
      { score: 9 },
      { score: "five" },
      {},
      { score: 5, client_id: "short" },
      { score: 5, client_id: "bad client id!" },
      { score: 5, feedback: "x".repeat(1001) },
    ]) {
      const bad = await jsonApi("/api/apps/gimp/ratings", { method: "POST", json: payload });
      expect(bad.response.status).toBe(422);
    }

    const missingApp = await jsonApi("/api/apps/not-real/ratings", {
      method: "POST",
      json: { score: 5 },
    });
    expect(missingApp.response.status).toBe(404);

    const created = await jsonApi<Record<string, any>>("/api/apps/gimp/ratings", {
      method: "POST",
      json: {
        score: 5,
        feedback: "  great   app  ",
        client_id: "client-test-0001",
        source: "download_prompt",
      },
    });
    expect(created.response.status).toBe(200);
    expect(created.data).toMatchObject({
      average: 5,
      count: 1,
      distribution: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 1 },
      user_rating: 5,
      message: "Thanks for rating this app.",
    });

    const stored = await testEnv.DB.prepare(
      "SELECT score, feedback, source, client_id, ip_hash FROM ratings WHERE client_id = ?",
    )
      .bind("client-test-0001")
      .first<Record<string, any>>();
    expect(stored).toMatchObject({
      score: 5,
      feedback: "great app",
      source: "download_prompt",
      client_id: "client-test-0001",
    });
    expect(stored?.ip_hash).toMatch(/^[a-f0-9]{32}$/);

    const mine = await jsonApi<Record<string, unknown>>(
      "/api/apps/gimp/ratings?client_id=client-test-0001",
    );
    expect(mine.data.user_rating).toBe(5);
    const anonymous = await jsonApi<Record<string, unknown>>("/api/apps/gimp/ratings");
    expect(anonymous.data.user_rating).toBeNull();

    const updated = await jsonApi<Record<string, any>>("/api/apps/gimp/ratings", {
      method: "POST",
      json: {
        score: 4,
        feedback: "   updated  ",
        client_id: "client-test-0001",
        source: "not-allowed",
      },
    });
    expect(updated.response.status).toBe(200);
    expect(updated.data).toMatchObject({
      average: 4,
      count: 1,
      distribution: { "1": 0, "2": 0, "3": 0, "4": 1, "5": 0 },
      user_rating: 4,
      message: "Your rating was updated. Thank you!",
    });
    const afterUpdate = await testEnv.DB.prepare(
      "SELECT score, feedback, source FROM ratings WHERE client_id = ?",
    )
      .bind("client-test-0001")
      .first<Record<string, any>>();
    expect(afterUpdate).toMatchObject({ score: 4, feedback: "updated", source: "app_page" });

    const second = await jsonApi<Record<string, any>>("/api/apps/gimp/ratings", {
      method: "POST",
      json: { score: 3, client_id: "client-test-0002" },
    });
    expect(second.response.status).toBe(200);
    expect(second.data).toMatchObject({
      average: 3.5,
      count: 2,
      distribution: { "1": 0, "2": 0, "3": 1, "4": 1, "5": 0 },
      user_rating: 3,
    });
  });

  it("limits rating attempts per address", async () => {
    const ip = "203.0.113.77";
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const response = await api("/api/apps/krita/ratings", {
        method: "POST",
        ip,
        json: { score: 5, client_id: `limit-client-${String(attempt).padStart(2, "0")}` },
      });
      expect(response.status).toBe(200);
    }
    const blocked = await jsonApi<{ detail: string }>("/api/apps/krita/ratings", {
      method: "POST",
      ip,
      json: { score: 5 },
    });
    expect(blocked.response.status).toBe(429);
    expect(blocked.data.detail).toBe("Too many ratings from this address. Try again later.");
    expect(Number(blocked.response.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});

describe("comments and moderation", () => {
  it("validates and publishes comments, then hides them through admin moderation", async () => {
    const created = await jsonApi<Record<string, any>>("/api/apps/gimp/comments", {
      method: "POST",
      json: { author: "  Tester   One ", body: "  Very   nice app!  " },
    });
    expect(created.response.status).toBe(201);
    expect(created.data).toMatchObject({
      author: "Tester One",
      body: "Very nice app!",
      created_at: expect.any(String),
    });
    const commentId = created.data.id;

    const anonymous = await jsonApi<Record<string, any>>("/api/apps/gimp/comments", {
      method: "POST",
      json: { body: "Looks useful" },
    });
    expect(anonymous.response.status).toBe(201);
    expect(anonymous.data.author).toBe("Anonymous");

    const short = await jsonApi<{ detail: string }>("/api/apps/gimp/comments", {
      method: "POST",
      json: { body: "a" },
    });
    expect(short.response.status).toBe(422);

    const linkSpam = await jsonApi<{ detail: string }>("/api/apps/gimp/comments", {
      method: "POST",
      json: { body: "See https://a.example www.b.example https://c.example" },
    });
    expect(linkSpam.response.status).toBe(400);
    expect(linkSpam.data.detail).toBe("Please keep links to a minimum.");

    const missingBody = await jsonApi("/api/apps/gimp/comments", { method: "POST", json: {} });
    expect(missingBody.response.status).toBe(422);
    const missingApp = await jsonApi("/api/apps/nope/comments", {
      method: "POST",
      json: { body: "Hello there" },
    });
    expect(missingApp.response.status).toBe(404);

    const visible = await jsonApi<Array<Record<string, any>>>("/api/apps/gimp/comments");
    expect(visible.response.status).toBe(200);
    expect(visible.data.map((comment) => comment.id)).toEqual(
      expect.arrayContaining([commentId, anonymous.data.id]),
    );

    const unauthenticated = await api(`/api/admin/comments/${commentId}/moderate`, {
      method: "POST",
      json: { hidden: true },
    });
    expect(unauthenticated.status).toBe(401);

    const hidden = await jsonApi<Record<string, unknown>>(
      `/api/admin/comments/${commentId}/moderate`,
      { method: "POST", headers: adminHeaders(), json: { hidden: true } },
    );
    expect(hidden.response.status).toBe(200);
    expect(hidden.data).toEqual({ id: commentId, is_hidden: true });

    const visibleAfter = await jsonApi<Array<{ id: number }>>("/api/apps/gimp/comments");
    expect(visibleAfter.data.map((comment) => comment.id)).not.toContain(commentId);

    const adminHidden = await jsonApi<Array<Record<string, any>>>(
      "/api/admin/comments?visibility=hidden",
      { headers: adminHeaders() },
    );
    expect(adminHidden.response.status).toBe(200);
    expect(adminHidden.data.some((comment) => comment.id === commentId && comment.is_hidden)).toBe(
      true,
    );
    const badVisibility = await jsonApi("/api/admin/comments?visibility=secret", {
      headers: adminHeaders(),
    });
    expect(badVisibility.response.status).toBe(422);
    const moderateMissing = await jsonApi("/api/admin/comments/999999/moderate", {
      method: "POST",
      headers: adminHeaders(),
      json: { hidden: true },
    });
    expect(moderateMissing.response.status).toBe(404);
  });

  it("limits comment attempts per address", async () => {
    const ip = "203.0.113.88";
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await api("/api/apps/gimp/comments", {
        method: "POST",
        ip,
        json: { body: `Valid comment number ${attempt}` },
      });
      expect(response.status).toBe(201);
    }
    const blocked = await jsonApi<{ detail: string }>("/api/apps/gimp/comments", {
      method: "POST",
      ip,
      json: { body: "This one should be blocked" },
    });
    expect(blocked.response.status).toBe(429);
    expect(blocked.data.detail).toBe("Too many comments from this address. Try again later.");
  });
});

describe("suggestions", () => {
  it("returns receipts and validates submissions", async () => {
    const receipt = await jsonApi<Record<string, unknown>>("/api/suggestions/1");
    expect(receipt.response.status).toBe(200);
    expect(receipt.data).toMatchObject({
      id: 1,
      status: "duplicate",
      repository_full_name: "pbatard/rufus",
      slug: "rufus",
    });

    const missing = await jsonApi("/api/suggestions/999999");
    expect(missing.response.status).toBe(404);

    const invalidRepo = await jsonApi<{ detail: string }>("/api/suggestions", {
      method: "POST",
      json: { repository: "not a repository" },
    });
    expect(invalidRepo.response.status).toBe(400);
    expect(invalidRepo.data.detail).toContain("owner/repo");

    const missingRepo = await jsonApi("/api/suggestions", { method: "POST", json: {} });
    expect(missingRepo.response.status).toBe(422);

    const ip = "203.0.113.99";
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await api("/api/suggestions", {
        method: "POST",
        ip,
        json: { repository: "not a repository" },
      });
      expect(response.status).toBe(400);
    }
    const blocked = await jsonApi<{ detail: string }>("/api/suggestions", {
      method: "POST",
      ip,
      json: { repository: "not a repository" },
    });
    expect(blocked.response.status).toBe(429);
    expect(blocked.data.detail).toBe("Too many suggestions from this address. Try again later.");
  });
});

describe("admin authentication and endpoints", () => {
  it("requires a valid bearer token for admin routes", async () => {
    const missing = await api("/api/admin/stats");
    expect(missing.status).toBe(401);
    expect(missing.headers.get("www-authenticate")).toBe("Bearer");
    expect(await missing.json()).toEqual({ detail: "Administrator authentication is required." });

    const wrongScheme = await api("/api/admin/stats", {
      headers: { Authorization: "Basic abc" },
    });
    expect(wrongScheme.status).toBe(401);
    expect(wrongScheme.headers.get("www-authenticate")).toBe("Bearer");

    const wrongToken = await api("/api/admin/stats", {
      headers: { Authorization: "Bearer wrong-token" },
    });
    expect(wrongToken.status).toBe(401);
    expect(wrongToken.headers.get("www-authenticate")).toBe("Bearer");
    expect(await wrongToken.json()).toEqual({ detail: "Invalid administrator credentials." });
  });

  it("rejects the development token and unset secrets in production", async () => {
    const prod: Env = { ENVIRONMENT: "production" } as unknown as Env;
    expect(getAdminToken(prod)).toBe("");
    expect(getAdminToken({ ENVIRONMENT: "production", ADMIN_API_TOKEN: DEV_ADMIN_TOKEN } as Env)).toBe(
      "",
    );
    expect(getAdminToken({ ENVIRONMENT: "production", ADMIN_API_TOKEN: "prod-secret" } as Env)).toBe(
      "prod-secret",
    );
    expect(getAdminToken({ ENVIRONMENT: "development" } as Env)).toBe(DEV_ADMIN_TOKEN);

    const request = new Request("https://freevault-api.test/api/admin/stats", {
      headers: { Authorization: `Bearer ${DEV_ADMIN_TOKEN}` },
    });
    await expect(requireAdmin(prod, request)).rejects.toBeInstanceOf(ApiError);
    try {
      await requireAdmin(prod, request);
    } catch (error) {
      expect((error as ApiError).status).toBe(503);
    }

    const configured: Env = {
      ENVIRONMENT: "production",
      ADMIN_API_TOKEN: "prod-secret",
    } as unknown as Env;
    await expect(
      requireAdmin(
        configured,
        new Request("https://freevault-api.test/api/admin/stats", {
          headers: { Authorization: "Bearer prod-secret" },
        }),
      ),
    ).resolves.toBeUndefined();
  });

  it("serves admin overview, jobs, audit, and suggestion data", async () => {
    const stats = await jsonApi<Record<string, unknown>>("/api/admin/stats", {
      headers: adminHeaders(),
    });
    expect(stats.response.status).toBe(200);
    expect(stats.data).toMatchObject({
      published: 395,
      quarantined: 1,
      rejected: 0,
      categories: 11,
      total_catalog: 396,
    });
    expect(Number(stats.data.releases_tracked)).toBeGreaterThan(0);
    expect(Number(stats.data.audit_events)).toBeGreaterThan(0);

    const jobs = await jsonApi<unknown[]>("/api/admin/jobs", { headers: adminHeaders() });
    expect(jobs.response.status).toBe(200);
    expect(Array.isArray(jobs.data)).toBe(true);

    const quarantine = await jsonApi<unknown[]>("/api/admin/quarantine", {
      headers: adminHeaders(),
    });
    expect(quarantine.response.status).toBe(200);
    expect(quarantine.data).toEqual([
      expect.objectContaining({ slug: "lights", verification_status: "quarantined" }),
    ]);
    const badReview = await jsonApi("/api/admin/quarantine?review_status=nope", {
      headers: adminHeaders(),
    });
    expect(badReview.response.status).toBe(422);

    const audit = await jsonApi<Array<Record<string, unknown>>>(
      "/api/admin/audit-logs?limit=2",
      { headers: adminHeaders() },
    );
    expect(audit.response.status).toBe(200);
    expect(audit.data).toHaveLength(2);
    expect(audit.data[0]).toMatchObject({
      id: expect.any(Number),
      check_type: expect.any(String),
      result: expect.any(String),
    });
    const badLimit = await jsonApi("/api/admin/audit-logs?limit=500", { headers: adminHeaders() });
    expect(badLimit.response.status).toBe(422);

    const suggestions = await jsonApi<Array<Record<string, unknown>>>("/api/admin/suggestions", {
      headers: adminHeaders(),
    });
    expect(suggestions.response.status).toBe(200);
    expect(suggestions.data.some((item) => item.id === 1 && item.status === "duplicate")).toBe(true);

    const comments = await jsonApi<unknown[]>("/api/admin/comments", { headers: adminHeaders() });
    expect(comments.response.status).toBe(200);
    expect(Array.isArray(comments.data)).toBe(true);
  });

  it("rate limits admin requests per address", async () => {
    const ip = "203.0.113.111";
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const response = await api("/api/admin/stats", { headers: adminHeaders(), ip });
      expect(response.status).toBe(200);
    }
    const blocked = await jsonApi<{ detail: string; retry_after: number }>("/api/admin/stats", {
      headers: adminHeaders(),
      ip,
    });
    expect(blocked.response.status).toBe(429);
    expect(blocked.data.detail).toBe("Too many requests. Please slow down and try again shortly.");
    expect(blocked.data.retry_after).toBeGreaterThan(0);
  });
});

describe("installers", () => {
  it("validates admin installer payloads and controls public downloads", async () => {
    const auth = adminHeaders();
    const list = await jsonApi<Array<Record<string, any>>>("/api/admin/installers?limit=3", {
      headers: auth,
    });
    expect(list.response.status).toBe(200);
    expect(list.data).toHaveLength(3);
    expect(list.data[0]).toMatchObject({
      id: expect.any(Number),
      application_name: expect.any(String),
      application_slug: expect.any(String),
    });
    const badStatus = await jsonApi("/api/admin/installers?status=weird", { headers: auth });
    expect(badStatus.response.status).toBe(422);
    const badAppId = await jsonApi("/api/admin/installers?application_id=abc", { headers: auth });
    expect(badAppId.response.status).toBe(422);

    const missingSlug = await jsonApi("/api/admin/installers", {
      method: "POST",
      headers: auth,
      json: {},
    });
    expect(missingSlug.response.status).toBe(422);
    const unknownSlug = await jsonApi("/api/admin/installers", {
      method: "POST",
      headers: auth,
      json: { slug: "not-real", platform: "windows", version: "1", file_name: "x.exe" },
    });
    expect(unknownSlug.response.status).toBe(404);
    const badPlatform = await jsonApi<{ detail: string }>("/api/admin/installers", {
      method: "POST",
      headers: auth,
      json: { slug: "gimp", platform: "beos", version: "test-bad", file_name: "x.exe" },
    });
    expect(badPlatform.response.status).toBe(422);
    expect(badPlatform.data.detail).toContain("Unsupported platform");

    const created = await jsonApi<Record<string, any>>("/api/admin/installers", {
      method: "POST",
      headers: auth,
      json: {
        slug: "gimp",
        platform: "windows",
        architecture: "x64",
        version: "test-1.0",
        file_name: "gimp-test.exe",
        storage: "official",
        status: "pending",
        official_url: "https://example.com/gimp-test.exe",
      },
    });
    expect(created.response.status).toBe(201);
    expect(created.data).toMatchObject({
      application_slug: "gimp",
      platform: "windows",
      architecture: "x64",
      version: "test-1.0",
      file_name: "gimp-test.exe",
      status: "pending",
      license_policy: "mirror-allowed",
      redistribution_approved: false,
    });
    const id = Number(created.data.id);

    expect((await api(`/api/installers/${id}/download`)).status).toBe(404);

    const needsMirror = await jsonApi<{ detail: string }>(`/api/admin/installers/${id}`, {
      method: "PATCH",
      headers: auth,
      json: { redistribution_approved: true },
    });
    expect(needsMirror.response.status).toBe(422);
    expect(needsMirror.data.detail).toBe("Approved redistribution requires a mirror_url.");

    const insecureMirror = await jsonApi<{ detail: string }>(`/api/admin/installers/${id}`, {
      method: "PATCH",
      headers: auth,
      json: { mirror_url: "http://example.com/gimp-test.exe" },
    });
    expect(insecureMirror.response.status).toBe(422);
    expect(insecureMirror.data.detail).toBe("mirror_url must use HTTPS.");

    const badDigest = await jsonApi<{ detail: string }>(`/api/admin/installers/${id}`, {
      method: "PATCH",
      headers: auth,
      json: { sha256: "not-a-digest" },
    });
    expect(badDigest.response.status).toBe(422);
    expect(badDigest.data.detail).toBe("sha256 must be 64 hexadecimal characters.");

    const badPatchPlatform = await jsonApi(`/api/admin/installers/${id}`, {
      method: "PATCH",
      headers: auth,
      json: { platform: "beos" },
    });
    expect(badPatchPlatform.response.status).toBe(422);

    const published = await jsonApi<Record<string, any>>(`/api/admin/installers/${id}`, {
      method: "PATCH",
      headers: auth,
      json: {
        mirror_url: "https://example.com/gimp-test.exe",
        sha256: "a".repeat(64),
        redistribution_approved: true,
        status: "available",
      },
    });
    expect(published.response.status).toBe(200);
    expect(published.data).toMatchObject({
      status: "available",
      redistribution_approved: true,
      mirror_url: "https://example.com/gimp-test.exe",
      sha256: "a".repeat(64),
    });
    expect(published.data.verified_at).toBeTruthy();

    const publicList = await jsonApi<{ items: Array<Record<string, any>>; total: number }>(
      "/api/apps/gimp/installers",
    );
    expect(publicList.response.status).toBe(200);
    expect(publicList.data.total).toBe(1);
    expect(publicList.data.items[0]).toMatchObject({
      id,
      platform: "windows",
      architecture: "x64",
      version: "test-1.0",
      download_url: `/api/installers/${id}/download`,
    });

    const redirect = await api(`/api/installers/${id}/download`, { redirect: "manual" });
    expect(redirect.status).toBe(302);
    expect(redirect.headers.get("location")).toBe("https://example.com/gimp-test.exe");
    expect(redirect.headers.get("cache-control")).toBe("no-store");

    const deleted = await api(`/api/admin/installers/${id}`, {
      method: "DELETE",
      headers: auth,
    });
    expect(deleted.status).toBe(204);
    expect((await api(`/api/admin/installers/${id}`, { method: "DELETE", headers: auth })).status).toBe(
      404,
    );
    expect((await api(`/api/installers/${id}/download`)).status).toBe(404);
    expect((await api("/api/installers/abc/download")).status).toBe(422);
  });
});

describe("CORS and security headers", () => {
  it("adds CORS headers for allowed origins and rejects unknown origins", async () => {
    const allowed = await api("/api/categories", { headers: { Origin: ALLOWED_ORIGIN } });
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("access-control-allow-origin")).toBe(ALLOWED_ORIGIN);
    expect(allowed.headers.get("access-control-expose-headers")).toBe("X-Request-ID");
    expect(allowed.headers.get("vary")).toContain("Origin");
    expect(allowed.headers.get("x-content-type-options")).toBe("nosniff");
    expect(allowed.headers.get("x-frame-options")).toBe("DENY");
    expect(allowed.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(allowed.headers.get("permissions-policy")).toBe(
      "geolocation=(), microphone=(), camera=()",
    );
    expect(allowed.headers.get("x-request-id")).toMatch(/^[a-f0-9]{16}$/);

    const echoed = await api("/api/health", {
      headers: { Origin: ALLOWED_ORIGIN, "X-Request-ID": "custom-request-id" },
    });
    expect(echoed.headers.get("x-request-id")).toBe("custom-request-id");

    const preview = await api("/api/health", {
      headers: { Origin: "https://preview-123.freevault.pages.dev" },
    });
    expect(preview.headers.get("access-control-allow-origin")).toBe(
      "https://preview-123.freevault.pages.dev",
    );

    const tauri = await api("/api/health", { headers: { Origin: "tauri://localhost" } });
    expect(tauri.headers.get("access-control-allow-origin")).toBe("tauri://localhost");

    for (const origin of [
      "https://evil.example",
      "https://freevault.pages.dev.evil.example",
      "http://freevault.pages.dev",
    ]) {
      const rejected = await api("/api/health", { headers: { Origin: origin } });
      expect(rejected.status).toBe(200);
      expect(rejected.headers.get("access-control-allow-origin")).toBeNull();
    }
  });

  it("answers preflight requests for allowed origins only", async () => {
    const ok = await api("/api/apps", {
      method: "OPTIONS",
      headers: {
        Origin: ALLOWED_ORIGIN,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type, authorization",
      },
    });
    expect(ok.status).toBe(200);
    expect(ok.headers.get("access-control-allow-origin")).toBe(ALLOWED_ORIGIN);
    expect(ok.headers.get("access-control-allow-methods")).toContain("POST");
    expect(ok.headers.get("access-control-allow-headers")).toBe("content-type, authorization");
    expect(ok.headers.get("access-control-max-age")).toBe("600");
    expect(ok.headers.get("x-frame-options")).toBe("DENY");
    expect(ok.headers.get("x-request-id")).toBeTruthy();

    const bad = await api("/api/apps", {
      method: "OPTIONS",
      headers: { Origin: "https://evil.example", "Access-Control-Request-Method": "POST" },
    });
    expect(bad.status).toBe(400);
    expect(await bad.text()).toBe("Disallowed CORS origin");
  });

  it("returns JSON 404s for unknown routes and keeps security headers on errors", async () => {
    const apiMissing = await jsonApi("/api/does-not-exist");
    expect(apiMissing.response.status).toBe(404);
    expect(apiMissing.data).toEqual({ detail: "Not Found" });
    expect(apiMissing.response.headers.get("x-frame-options")).toBe("DENY");

    const root = await jsonApi<{ detail: string }>("/");
    expect(root.response.status).toBe(404);
    expect(root.data.detail).toContain("Cloudflare Pages");

    const validation = await api("/api/apps/gimp/ratings", {
      method: "POST",
      headers: { Origin: ALLOWED_ORIGIN },
      json: { score: 9 },
    });
    expect(validation.status).toBe(422);
    expect(validation.headers.get("x-frame-options")).toBe("DENY");
    expect(validation.headers.get("access-control-allow-origin")).toBe(ALLOWED_ORIGIN);
  });
});

import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Env } from "../src/env";
import { all, first } from "../src/lib/db";
import { GitHubClient } from "../src/lib/github";
import {
  CATEGORY_DISCOVERY_QUERIES,
  classifyCategory,
  runDiscovery,
} from "../src/services/discovery";

const testEnv = env as unknown as Env;
const TEST_PREFIX = "https://github.com/freevault-discovery-test/";

function testRepo(fullName: string, overrides: Record<string, unknown> = {}) {
  const name = fullName.split("/")[1] ?? fullName;
  return {
    full_name: fullName,
    name,
    html_url: `https://github.com/${fullName}`,
    description:
      "A free open-source ebook reader for Windows, macOS, and Linux with EPUB support.",
    homepage: "https://example.org/free-ebook-reader",
    topics: ["ebook", "epub", "windows", "macos", "linux"],
    license: { spdx_id: "Apache-2.0", name: "Apache License 2.0" },
    stargazers_count: 321,
    forks_count: 12,
    open_issues_count: 3,
    pushed_at: new Date().toISOString(),
    archived: false,
    fork: false,
    private: false,
    ...overrides,
  };
}

async function cleanupDiscoveryTestRows(): Promise<void> {
  await testEnv.DB.batch([
    testEnv.DB.prepare(
      "DELETE FROM audit_logs WHERE application_id IN (SELECT id FROM applications WHERE repository_url LIKE ?)",
    ).bind(`${TEST_PREFIX}%`),
    testEnv.DB.prepare("DELETE FROM applications WHERE repository_url LIKE ?").bind(
      `${TEST_PREFIX}%`,
    ),
    testEnv.DB.prepare("DELETE FROM discovery_jobs"),
    testEnv.DB.prepare("DELETE FROM discovery_query_state"),
  ]);
}

beforeEach(cleanupDiscoveryTestRows);
afterEach(cleanupDiscoveryTestRows);

describe("automatic app discovery", () => {
  it("covers every website section and classifies reading projects", async () => {
    const categories = await all<{ slug: string }>(
      testEnv.DB,
      "SELECT slug FROM categories ORDER BY sort_order",
    );
    const slugs = categories.map((category) => category.slug);
    expect(slugs).toContain("books-reading");
    expect(Object.keys(CATEGORY_DISCOVERY_QUERIES).sort()).toEqual(slugs.sort());
    for (const slug of slugs) {
      expect(CATEGORY_DISCOVERY_QUERIES[slug]?.length).toBeGreaterThan(0);
    }
    expect(classifyCategory(["ebook", "epub"], "Open-source comic reader")).toBe("books-reading");
  });

  it("adds eligible apps to the requested section and rotates GitHub result pages", async () => {
    const client = new GitHubClient({});
    const pages: number[] = [];
    const search = vi
      .spyOn(client, "searchRepositories")
      .mockImplementation(async (_query, options = {}) => {
        const page = options.page ?? 1;
        pages.push(page);
        if (page === 1) return [testRepo("freevault-discovery-test/reader-one")];
        return [testRepo("freevault-discovery-test/reader-two")];
      });
    const release = vi.spyOn(client, "getLatestRelease").mockResolvedValue(null);

    const firstRun = await runDiscovery(testEnv.DB, testEnv, {
      categories: ["books-reading"],
      rotation: 0,
      perQuery: 1,
      client,
    });
    expect(firstRun.status).toBe("completed");
    expect(firstRun.published).toBe(1);
    expect(firstRun.queries[0]?.category).toBe("books-reading");
    expect(firstRun.queries[0]?.page).toBe(1);

    const saved = await first<{ slug: string; verification_status: string }>(
      testEnv.DB,
      `SELECT c.slug, a.verification_status FROM applications a
       JOIN categories c ON c.id = a.category_id
       WHERE a.repository_url = ?`,
      `${TEST_PREFIX}reader-one`,
    );
    expect(saved).toEqual({ slug: "books-reading", verification_status: "published" });

    const state = await first<{ next_page: number; category_slug: string }>(
      testEnv.DB,
      "SELECT next_page, category_slug FROM discovery_query_state LIMIT 1",
    );
    expect(state).toEqual({ next_page: 2, category_slug: "books-reading" });

    const secondRun = await runDiscovery(testEnv.DB, testEnv, {
      categories: ["books-reading"],
      rotation: 0,
      perQuery: 1,
      client,
    });
    expect(secondRun.published).toBe(1);
    expect(secondRun.queries[0]?.page).toBe(2);
    expect(pages).toEqual([1, 2]);
    expect(release).toHaveBeenCalledTimes(2);

    const secondApp = await first<{ verification_status: string }>(
      testEnv.DB,
      "SELECT verification_status FROM applications WHERE repository_url = ?",
      `${TEST_PREFIX}reader-two`,
    );
    expect(secondApp?.verification_status).toBe("published");
    const advanced = await first<{ next_page: number }>(
      testEnv.DB,
      "SELECT next_page FROM discovery_query_state LIMIT 1",
    );
    expect(advanced?.next_page).toBe(3);
    expect(search).toHaveBeenCalled();
  });

  it("keeps unverified projects quarantined and enforces the per-run request budget", async () => {
    const client = new GitHubClient({});
    vi.spyOn(client, "searchRepositories").mockResolvedValue([
      testRepo("freevault-discovery-test/unlicensed-one", {
        license: { spdx_id: null, name: null },
      }),
      testRepo("freevault-discovery-test/unlicensed-two", {
        license: { spdx_id: null, name: null },
      }),
    ]);
    vi.spyOn(client, "getLatestRelease").mockResolvedValue(null);

    const result = await runDiscovery(testEnv.DB, testEnv, {
      categories: ["books-reading", "utilities"],
      rotation: 0,
      perQuery: 2,
      maxNewRepositories: 1,
      client,
    });
    expect(result.truncated).toBe(true);
    expect(result.newRepositoriesChecked).toBe(1);
    expect(result.quarantined).toBe(1);
    expect(result.published).toBe(0);
    expect(result.queries).toHaveLength(1);

    const stored = await first<{ verification_status: string }>(
      testEnv.DB,
      "SELECT verification_status FROM applications WHERE repository_url = ?",
      `${TEST_PREFIX}unlicensed-one`,
    );
    expect(stored?.verification_status).toBe("quarantined");

    const state = await first<{ count: number }>(
      testEnv.DB,
      "SELECT COUNT(*) AS count FROM discovery_query_state",
    );
    expect(state?.count).toBe(0);
  });
});

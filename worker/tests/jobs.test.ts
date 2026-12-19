import { env } from "cloudflare:test";
import { describe, expect, it, vi } from "vitest";

import type { Env } from "../src/env";
import { GitHubClient } from "../src/lib/github";
import {
  auditHealth,
  HEALTH_AUDIT_MAX_LIMIT_WITH_LINKS,
  HEALTH_AUDIT_MAX_LIMIT_WITHOUT_LINKS,
} from "../src/services/health-audit";
import { refreshReleases, RELEASE_REFRESH_MAX_LIMIT } from "../src/services/releases";

const testEnv = env as unknown as Env;

describe("job subrequest budgets", () => {
  it("keeps the health-and-link audit batch inside the free-plan limit", () => {
    expect(HEALTH_AUDIT_MAX_LIMIT_WITH_LINKS * 2).toBeLessThanOrEqual(50);
    expect(HEALTH_AUDIT_MAX_LIMIT_WITHOUT_LINKS).toBeLessThanOrEqual(50);
  });

  it("clamps release refresh batches and ignores larger requested limits", async () => {
    const client = new GitHubClient({});
    const latest = vi.spyOn(client, "getLatestRelease").mockResolvedValue(null);

    const result = await refreshReleases(testEnv.DB, testEnv, {
      limit: 500,
      client,
    });

    expect(RELEASE_REFRESH_MAX_LIMIT).toBeLessThanOrEqual(50);
    expect(result.processed).toBe(RELEASE_REFRESH_MAX_LIMIT);
    expect(result.checked).toBeLessThanOrEqual(RELEASE_REFRESH_MAX_LIMIT);
    expect(latest).toHaveBeenCalledTimes(Number(result.checked));
  });

  it("clamps health audit batches without links", async () => {
    const client = new GitHubClient({});
    const repository = vi.spyOn(client, "getRepository").mockResolvedValue({
      archived: false,
      pushed_at: new Date().toISOString(),
      stargazers_count: 10,
      forks_count: 2,
      open_issues_count: 1,
      license: { spdx_id: null },
    });

    const result = await auditHealth(testEnv.DB, testEnv, {
      checkOfficialLinks: false,
      limit: 500,
      client,
    });

    expect(repository).toHaveBeenCalledTimes(HEALTH_AUDIT_MAX_LIMIT_WITHOUT_LINKS);
    expect(result.checked).toBe(HEALTH_AUDIT_MAX_LIMIT_WITHOUT_LINKS);
    expect(result.archived).toBe(0);
    expect(result.quarantined).toBe(0);
  });
});

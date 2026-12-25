import { env, SELF } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Env } from "../src/env";
import { GitHubClient } from "../src/lib/github";
import {
  advanceMaintenanceRun,
  runWeeklyMaintenanceTick,
  startMaintenanceRun,
} from "../src/services/maintenance";

const testEnv = env as unknown as Env;
const ADMIN_TOKEN = "test-admin-token";
const MCP_URL = "http://localhost/mcp";

async function resetMaintenance(): Promise<void> {
  await testEnv.DB.batch([
    testEnv.DB.prepare("DELETE FROM maintenance_run_apps"),
    testEnv.DB.prepare("DELETE FROM maintenance_runs"),
  ]);
}

beforeEach(resetMaintenance);
afterEach(resetMaintenance);

describe("weekly verification orchestration", () => {
  it("snapshots the published catalog and advances one safe refresh batch", async () => {
    const first = await startMaintenanceRun(testEnv.DB, testEnv, {
      triggeredBy: "test",
    });
    expect(first.created).toBe(true);
    expect(first.run.status).toBe("running");
    expect(first.run.total_apps).toBe(395);

    const second = await startMaintenanceRun(testEnv.DB, testEnv, {
      triggeredBy: "test",
    });
    expect(second.created).toBe(false);
    expect(second.run.id).toBe(first.run.id);

    const client = new GitHubClient({});
    const latest = vi.spyOn(client, "getLatestRelease").mockResolvedValue(null);
    const advanced = await advanceMaintenanceRun(testEnv.DB, testEnv, { client });

    expect(advanced.action).toBe("refresh");
    expect(latest.mock.calls.length).toBeLessThanOrEqual(40);
    expect(Number(advanced.summary?.checked)).toBe(latest.mock.calls.length);
    expect(advanced.run?.refresh_done).toBe(40);
    expect(advanced.run?.refresh_checked).toBe(Number(advanced.summary?.checked));
    expect(advanced.run?.health_done).toBe(0);
    expect(advanced.run?.status).toBe("running");
  });

  it("starts a catch-up run automatically when none ran in the last week", async () => {
    const client = new GitHubClient({});
    vi.spyOn(client, "getLatestRelease").mockResolvedValue(null);

    const first = await runWeeklyMaintenanceTick(testEnv.DB, testEnv, { client });
    expect(first.started).toBe(true);
    expect(first.action).toBe("refresh");
    expect(first.run?.triggered_by).toBe("weekly_catchup");
    expect(first.run?.refresh_done).toBe(40);

    const second = await runWeeklyMaintenanceTick(testEnv.DB, testEnv, { client });
    expect(second.started).toBe(false);
    expect(second.action).toBe("refresh");
    expect(second.run?.id).toBe(first.run?.id);
    expect(second.run?.refresh_done).toBe(80);
  });

  it("moves to a health and link batch after releases are complete", async () => {
    await startMaintenanceRun(testEnv.DB, testEnv, { triggeredBy: "test" });
    await testEnv.DB.prepare(
      "UPDATE maintenance_run_apps SET refresh_done = 1",
    ).run();

    const client = new GitHubClient({});
    const repository = vi.spyOn(client, "getRepository").mockResolvedValue({
      archived: false,
      pushed_at: new Date().toISOString(),
      stargazers_count: 100,
      forks_count: 10,
      open_issues_count: 2,
      license: { spdx_id: null },
    });
    const linkFetch = vi.fn(async () => new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", linkFetch);

    const advanced = await advanceMaintenanceRun(testEnv.DB, testEnv, { client });

    expect(advanced.action).toBe("health");
    expect(repository).toHaveBeenCalledTimes(20);
    expect(linkFetch.mock.calls.length).toBeLessThanOrEqual(20);
    expect(advanced.run?.health_done).toBeGreaterThan(0);
    expect(advanced.run?.health_checked).toBe(20);
    vi.unstubAllGlobals();
  });
});

describe("MCP endpoint", () => {
  function mcpRequest(body: unknown, token = true): Promise<Response> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2025-06-18",
      Host: "localhost",
    };
    if (token) headers.Authorization = `Bearer ${ADMIN_TOKEN}`;
    return SELF.fetch(MCP_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
  }

  async function mcpJson<T>(response: Response): Promise<T> {
    const text = await response.text();
    if (text.trim().startsWith("{")) return JSON.parse(text) as T;
    const dataLine = text
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .pop();
    if (!dataLine) throw new Error(`MCP response did not contain JSON data: ${text.slice(0, 200)}`);
    return JSON.parse(dataLine.slice(5).trim()) as T;
  }

  it("requires administrator authentication", async () => {
    const response = await mcpRequest(
      {
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "test", version: "1.0.0" },
        },
      },
      false,
    );
    expect(response.status).toBe(401);
  });

  it("initializes and lists the verification tools", async () => {
    const initialize = await mcpRequest({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "test", version: "1.0.0" },
      },
    });
    expect(initialize.status).toBe(200);

    const list = await mcpRequest({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list",
      params: {},
    });
    expect(list.status).toBe(200);
    const payload = await mcpJson<{
      result?: { tools?: Array<{ name: string }> };
    }>(list);
    const names = (payload.result?.tools ?? []).map((tool) => tool.name);
    expect(names).toContain("get_catalog_status");
    expect(names).toContain("start_weekly_verification");
    expect(names).toContain("advance_verification_run");
    expect(names).toContain("refresh_release_batch");
    expect(names).toContain("audit_health_batch");
    expect(names).toContain("get_discovery_status");
    expect(names).toContain("discover_apps");
  });

  it("reports discovery coverage for every website section", async () => {
    await mcpRequest({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "test", version: "1.0.0" },
      },
    });
    const response = await mcpRequest({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "get_discovery_status", arguments: {} },
    });
    expect(response.status).toBe(200);
    const payload = await mcpJson<{
      result?: { content?: Array<{ text?: string }> };
    }>(response);
    const data = JSON.parse(payload.result?.content?.[0]?.text ?? "{}") as {
      categories?: Array<{ slug: string; configured_queries: string[] }>;
    };
    const slugs = (data.categories ?? []).map((category) => category.slug);
    expect(slugs).toContain("books-reading");
    expect(slugs).toHaveLength(11);
    expect(
      (data.categories ?? []).every((category) => category.configured_queries.length > 0),
    ).toBe(true);
  });

  it("rejects unknown discovery categories without calling GitHub", async () => {
    await mcpRequest({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "test", version: "1.0.0" },
      },
    });
    const response = await mcpRequest({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: {
        name: "discover_apps",
        arguments: { categories: ["section-that-does-not-exist"] },
      },
    });
    expect(response.status).toBe(200);
    const payload = await mcpJson<{
      result?: { isError?: boolean; content?: Array<{ text?: string }> };
    }>(response);
    expect(payload.result?.isError).toBe(true);
    expect(payload.result?.content?.[0]?.text).toContain("Unknown category slug");
  });
});

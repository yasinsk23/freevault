/** Stateless MCP server exposing FreeVault's verification and update operations.
 *
 * The endpoint is authenticated with the Worker's ADMIN_API_TOKEN bearer token.
 * Long catalog-wide work is queued as a weekly verification run and advanced in
 * safe per-invocation batches; one-shot batch tools are also available.
 */

import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

import type { Env } from "./env";
import { all, first, getApplication, hydrateApp } from "./lib/db";
import { naiveIso } from "./lib/time";
import { buildVerification } from "./lib/trust";
import type { AuditLogRow } from "./lib/types";
import {
  CATEGORY_DISCOVERY_QUERIES,
  DiscoveryInputError,
  runDiscovery,
} from "./services/discovery";
import { auditHealth } from "./services/health-audit";
import {
  advanceMaintenanceRun,
  getMaintenanceRun,
  latestMaintenanceRun,
  serializeMaintenanceRun,
  startMaintenanceRun,
} from "./services/maintenance";
import { refreshReleases } from "./services/releases";
import { getCatalogStats } from "./services/stats";

function jsonResult(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  };
}

function errorResult(message: string) {
  return {
    isError: true,
    content: [{ type: "text" as const, text: message }],
  };
}

function createFreeVaultMcpServer(env: Env): McpServer {
  const server = new McpServer({
    name: "freevault-admin",
    version: env.APP_VERSION || "1.0.0",
  });

  server.registerTool(
    "get_catalog_status",
    {
      description:
        "Return published/quarantined/rejected catalog counts, tracked releases, audit events, stale applications, official-link status counts, and the latest weekly verification run.",
    },
    async () => {
      const [stats, latest, linkStatus] = await Promise.all([
        getCatalogStats(env.DB),
        latestMaintenanceRun(env.DB),
        first<{ unreachable: number | null; pending: number | null }>(
          env.DB,
          `SELECT
             SUM(CASE WHEN website_ok = 0 THEN 1 ELSE 0 END) AS unreachable,
             SUM(CASE WHEN website_ok IS NULL THEN 1 ELSE 0 END) AS pending
           FROM applications WHERE verification_status = 'published'`,
        ),
      ]);
      return jsonResult({
        ...stats,
        website_ok: {
          unreachable: Number(linkStatus?.unreachable || 0),
          pending: Number(linkStatus?.pending || 0),
        },
        latest_verification_run: latest ? serializeMaintenanceRun(latest) : null,
      });
    },
  );

  server.registerTool(
    "get_application",
    {
      description:
        "Look up any catalog application by slug, including quarantined or rejected listings, with verification status, trust dimensions, version, health, and official-link state.",
      inputSchema: z.object({
        slug: z.string().min(1).max(180),
      }),
    },
    async ({ slug }) => {
      const app = await getApplication(env.DB, slug);
      if (!app) return errorResult(`Application '${slug}' was not found.`);
      const hydrated = await hydrateApp(env.DB, app);
      return jsonResult({
        id: app.id,
        name: app.name,
        slug: app.slug,
        verification_status: app.verification_status,
        verification_note: app.verification_note,
        health_status: app.health_status,
        is_archived: Boolean(app.is_archived),
        latest_version: app.latest_version,
        release_date: naiveIso(app.release_date),
        last_checked: naiveIso(app.last_checked),
        last_link_check: naiveIso(app.last_link_check),
        website_ok: app.website_ok === null ? null : Boolean(app.website_ok),
        repository_url: app.repository_url,
        website_url: app.website_url,
        stars: app.stars,
        forks: app.forks,
        open_issues: app.open_issues,
        license: hydrated.license
          ? {
              spdx_id: hydrated.license.spdx_id,
              name: hydrated.license.name,
              osi_approved: Boolean(hydrated.license.osi_approved),
            }
          : null,
        trust: buildVerification(hydrated),
      });
    },
  );

  server.registerTool(
    "list_review_queue",
    {
      description:
        "List quarantined and/or rejected applications awaiting manual review. Never changes their status.",
      inputSchema: z.object({
        status: z.enum(["quarantined", "rejected", "all"]).optional(),
        limit: z.number().int().min(1).max(100).optional(),
      }),
    },
    async ({ status, limit }) => {
      const filter = status || "quarantined";
      const max = limit ?? 50;
      const rows =
        filter === "all"
          ? await all<Record<string, unknown>>(
              env.DB,
              `SELECT id, name, slug, repository_url, verification_status,
                      verification_note, discovered_at
               FROM applications
               WHERE verification_status IN ('quarantined', 'rejected')
               ORDER BY discovered_at DESC, id DESC LIMIT ?`,
              max,
            )
          : await all<Record<string, unknown>>(
              env.DB,
              `SELECT id, name, slug, repository_url, verification_status,
                      verification_note, discovered_at
               FROM applications WHERE verification_status = ?
               ORDER BY discovered_at DESC, id DESC LIMIT ?`,
              filter,
              max,
            );
      return jsonResult({
        status: filter,
        count: rows.length,
        items: rows.map((row) => ({
          ...row,
          discovered_at: naiveIso(row.discovered_at as string | null),
        })),
      });
    },
  );

  server.registerTool(
    "get_recent_audit_logs",
    {
      description:
        "Return the most recent verification audit log entries, optionally filtered by check type (for example repository_health, license_revalidation, official_link, or release_check).",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(100).optional(),
        check_type: z.string().min(1).max(60).optional(),
      }),
    },
    async ({ limit, check_type }) => {
      const max = limit ?? 25;
      const rows = check_type
        ? await all<AuditLogRow & { application_name: string | null }>(
            env.DB,
            `SELECT al.*, a.name AS application_name FROM audit_logs al
             LEFT JOIN applications a ON a.id = al.application_id
             WHERE al.check_type = ?
             ORDER BY al.checked_at DESC, al.id DESC LIMIT ?`,
            check_type,
            max,
          )
        : await all<AuditLogRow & { application_name: string | null }>(
            env.DB,
            `SELECT al.*, a.name AS application_name FROM audit_logs al
             LEFT JOIN applications a ON a.id = al.application_id
             ORDER BY al.checked_at DESC, al.id DESC LIMIT ?`,
            max,
          );
      return jsonResult({
        count: rows.length,
        items: rows.map((row) => ({
          id: row.id,
          application_id: row.application_id,
          application_name: row.application_name,
          check_type: row.check_type,
          result: row.result,
          details: row.details,
          checked_at: naiveIso(row.checked_at),
        })),
      });
    },
  );

  server.registerTool(
    "start_weekly_verification",
    {
      description:
        "Queue a full verification and update run over every currently published application. If a run is already active it is returned instead of starting a duplicate. The Worker advances the run automatically in safe batches on its 5-minute cron (and it also starts automatically every Sunday at 03:00 UTC).",
    },
    async () => {
      const { run, created } = await startMaintenanceRun(env.DB, env, {
        triggeredBy: "mcp",
      });
      return jsonResult({
        created,
        run: serializeMaintenanceRun(run),
      });
    },
  );

  server.registerTool(
    "get_verification_run",
    {
      description:
        "Get progress, counters, warnings, and completion state for a weekly verification run. Omit run_id to get the latest run.",
      inputSchema: z.object({
        run_id: z.number().int().positive().optional(),
      }),
    },
    async ({ run_id }) => {
      const row =
        run_id !== undefined
          ? await getMaintenanceRun(env.DB, run_id)
          : await latestMaintenanceRun(env.DB);
      if (!row) {
        return jsonResult({ run: null, message: "No verification run has been recorded yet." });
      }
      return jsonResult({ run: serializeMaintenanceRun(row) });
    },
  );

  server.registerTool(
    "advance_verification_run",
    {
      description:
        "Process exactly one safe batch of the active weekly run now (up to 40 release refreshes or up to 20 health/link audits). The 5-minute cron normally does this automatically; call this to accelerate or test a run.",
    },
    async () => {
      const result = await advanceMaintenanceRun(env.DB, env);
      return jsonResult({
        action: result.action,
        run: result.run ? serializeMaintenanceRun(result.run) : null,
        summary: result.summary ?? null,
      });
    },
  );

  server.registerTool(
    "refresh_release_batch",
    {
      description:
        "Run one release metadata refresh batch immediately. Limit is clamped to 40 apps to stay inside Cloudflare's free-plan subrequest budget. Optionally restrict to specific slugs.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(40).optional(),
        slugs: z.array(z.string().min(1).max(180)).max(40).optional(),
      }),
    },
    async ({ limit, slugs }) => {
      const result = await refreshReleases(env.DB, env, {
        slugs: slugs ?? null,
        limit: limit ?? 40,
      });
      return jsonResult(result);
    },
  );

  server.registerTool(
    "audit_health_batch",
    {
      description:
        "Run one repository health, license, and official-link audit batch immediately. With link checks enabled the batch is clamped to 20 apps; without link checks it is clamped to 40.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(40).optional(),
        check_links: z.boolean().optional(),
      }),
    },
    async ({ limit, check_links }) => {
      const checkLinks = check_links ?? true;
      const result = await auditHealth(env.DB, env, {
        checkOfficialLinks: checkLinks,
        limit: limit ?? (checkLinks ? 20 : 40),
      });
      return jsonResult(result);
    },
  );

  server.registerTool(
    "get_discovery_status",
    {
      description:
        "Show every website section covered by automatic app discovery, its configured official GitHub searches, the next result page for each search, published counts, and recent discovery jobs.",
      inputSchema: z.object({
        job_limit: z.number().int().min(1).max(20).optional(),
      }),
    },
    async ({ job_limit }) => {
      const maxJobs = job_limit ?? 5;
      const [categories, jobs, states] = await Promise.all([
        all<{ id: number; name: string; slug: string; published: number }>(
          env.DB,
          `SELECT c.id, c.name, c.slug,
                  (SELECT COUNT(*) FROM applications a
                   WHERE a.category_id = c.id AND a.verification_status = 'published') AS published
           FROM categories c ORDER BY c.sort_order, c.name`,
        ),
        all<Record<string, unknown>>(
          env.DB,
          `SELECT id, query, status, started_at, finished_at, repositories_found,
                  projects_published, projects_quarantined, projects_rejected, error_details
           FROM discovery_jobs ORDER BY id DESC LIMIT ?`,
          maxJobs,
        ),
        all<{
          query: string;
          category_slug: string;
          next_page: number;
          last_run_at: string | null;
        }>(
          env.DB,
          `SELECT query, category_slug, next_page, last_run_at
           FROM discovery_query_state ORDER BY category_slug, query`,
        ),
      ]);
      const statesByCategory = new Map<string, Array<Record<string, unknown>>>();
      for (const state of states) {
        const key = state.category_slug || "";
        const list = statesByCategory.get(key) ?? [];
        list.push({
          query: state.query,
          next_page: Number(state.next_page || 1),
          last_run_at: naiveIso(state.last_run_at),
        });
        statesByCategory.set(key, list);
      }
      return jsonResult({
        daily_cron: "15 3 * * * (03:15 UTC)",
        discovery_policy:
          "Official GitHub searches with deterministic license/repository verification. Eligible apps are published into their matching website section; uncertain or ineligible projects are quarantined/rejected.",
        categories: categories.map((category) => ({
          ...category,
          published: Number(category.published || 0),
          configured_queries: [...(CATEGORY_DISCOVERY_QUERIES[category.slug] ?? [])],
          query_states: statesByCategory.get(category.slug) ?? [],
        })),
        latest_jobs: jobs.map((job) => ({
          ...job,
          started_at: naiveIso(job.started_at as string | null),
          finished_at: naiveIso(job.finished_at as string | null),
        })),
      });
    },
  );

  server.registerTool(
    "discover_apps",
    {
      description:
        "Check GitHub for new free and open-source apps, run FreeVault's deterministic license/repository/platform verification, and add eligible apps to their matching website section. Duplicate repositories are skipped and result pages rotate automatically. Uncertain or ineligible projects are stored as quarantined/rejected, never published. Target all sections or specific category slugs, or pass explicit GitHub search queries. Runs automatically every day at 03:15 UTC; this tool runs a safe batch now.",
      inputSchema: z.object({
        categories: z
          .array(z.string().min(1).max(80))
          .max(20)
          .optional()
          .describe(
            "Website category slugs to search, for example books-reading or ai-machine-learning. Omit to cover every section.",
          ),
        queries: z
          .array(z.string().min(1).max(240))
          .max(12)
          .optional()
          .describe(
            "Optional explicit GitHub repository search queries. Mutually exclusive with categories.",
          ),
        per_query: z.number().int().min(1).max(5).optional(),
        start_page: z
          .number()
          .int()
          .min(1)
          .max(50)
          .optional()
          .describe("Optional GitHub result page to inspect instead of the saved rotation page."),
      }),
    },
    async ({ categories, queries, per_query, start_page }) => {
      if ((categories?.length ?? 0) > 0 && (queries?.length ?? 0) > 0) {
        return errorResult("Provide either 'categories' or 'queries', not both.");
      }
      try {
        const result = await runDiscovery(env.DB, env, {
          categories: categories ?? null,
          queries: queries ?? null,
          perQuery: per_query ?? 2,
          page: start_page,
        });
        return jsonResult(result);
      } catch (error) {
        if (error instanceof DiscoveryInputError) return errorResult(error.message);
        throw error;
      }
    },
  );

  return server;
}

export function createFreeVaultMcpHandler(env: Env) {
  return createMcpHandler(() => createFreeVaultMcpServer(env), {
    route: "/mcp",
    responseMode: "json",
    corsOptions: false,
    allowedHostnames: [
      "freevault-api.yasinshaiksk23.workers.dev",
      "localhost",
      "127.0.0.1",
    ],
    allowedOriginHostnames: ["freevault.pages.dev", "localhost", "127.0.0.1"],
  });
}

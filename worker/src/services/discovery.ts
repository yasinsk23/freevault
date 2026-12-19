/** GitHub discovery and automatic classification (ported from services/discovery.py). */

import type { Env } from "../env";
import { all, first, insertId, run } from "../lib/db";
import { GitHubClient, GitHubError, GitHubRateLimitError } from "../lib/github";
import { classifyHealth } from "../lib/health";
import { toSqlDate, nowSql } from "../lib/time";
import type { ApplicationRow, CategoryRow, LicenseRow, PlatformRow, TagRow } from "../lib/types";
import { canonicalizeRepositoryUrl, slugify, truncate } from "../lib/utils";
import { evaluateRepository, LICENSE_CATALOG, type LicenseDecision } from "../lib/verification";

export const DEFAULT_QUERIES: Array<{ query: string; category: string }> = [
  { query: "topic:artificial-intelligence archived:false fork:false stars:>250", category: "ai-machine-learning" },
  { query: "topic:photo-editor archived:false fork:false stars:>200", category: "photo-design" },
  { query: "topic:video-editor archived:false fork:false stars:>200", category: "video-audio" },
  { query: "topic:productivity archived:false fork:false stars:>300", category: "productivity" },
  { query: "topic:developer-tools archived:false fork:false stars:>500", category: "development" },
  { query: "topic:privacy archived:false fork:false stars:>300", category: "privacy-security" },
  { query: "topic:education archived:false fork:false stars:>100", category: "education" },
  { query: "topic:utilities archived:false fork:false stars:>300", category: "utilities" },
];

export const PLATFORM_MARKERS: Record<string, readonly string[]> = {
  Windows: ["windows", "win32", "win64"],
  macOS: ["macos", "mac os", "macosx", "osx", "darwin"],
  Linux: ["linux", "ubuntu", "debian", "flatpak", "appimage"],
  Android: ["android"],
  iOS: ["ios", "iphone", "ipad"],
  Web: ["web", "webapp", "browser-based", "browser app", "browser-extension"],
};

export const CATEGORY_MARKERS: Record<string, readonly string[]> = {
  "ai-machine-learning": ["ai", "artificial intelligence", "machine learning", "llm", "neural", "diffusion"],
  "photo-design": ["design", "photo", "image", "graphics", "drawing", "3d", "illustration", "vector"],
  "video-audio": ["video", "audio", "music", "media player", "streaming", "podcast", "editor"],
  productivity: ["productivity", "notes", "note-taking", "task", "office", "calendar", "wiki", "document"],
  development: ["developer", "programming", "code", "ide", "database", "api", "git", "framework", "cli"],
  "privacy-security": ["privacy", "security", "password", "encryption", "vpn", "messenger", "secure"],
  education: ["education", "learning", "study", "flashcard", "school", "language", "science"],
  utilities: ["utility", "file", "sync", "archive", "download", "usb", "system", "tool"],
};

export interface QuerySpec {
  query: string;
  categoryHint: string | null;
}

export interface DiscoveryResult {
  jobId: number;
  status: string;
  repositoriesFound: number;
  published: number;
  quarantined: number;
  rejected: number;
  warnings: string[];
}

export class DiscoveryInputError extends Error {}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildQuerySpecs(queries: string[] | null | undefined): QuerySpec[] {
  if (!queries || queries.length === 0) {
    return DEFAULT_QUERIES.map((item) => ({ query: item.query, categoryHint: item.category }));
  }
  const defaults = new Map(DEFAULT_QUERIES.map((item) => [item.query, item.category]));
  return queries
    .map((query) => query.trim())
    .filter(Boolean)
    .map((query) => ({ query, categoryHint: defaults.get(query) ?? null }));
}

export function classifyCategory(
  topics: string[] | null | undefined,
  description: string | null | undefined,
  fallback: string | null = null,
): string {
  const text = `${(topics || []).join(" ")} ${description || ""}`.toLowerCase();
  let bestSlug = "";
  let bestScore = -1;
  for (const [slug, markers] of Object.entries(CATEGORY_MARKERS)) {
    let score = 0;
    for (const marker of markers) {
      if (new RegExp(`\\b${escapeRegex(marker)}\\b`).test(text)) score += 1;
    }
    if (score > bestScore) {
      bestSlug = slug;
      bestScore = score;
    }
  }
  if (bestScore > 0) return bestSlug;
  return fallback || "utilities";
}

export function detectPlatforms(
  topics: string[] | null | undefined,
  description: string | null | undefined,
  homepage: string | null | undefined = null,
): string[] {
  const text = `${(topics || []).join(" ")} ${description || ""} ${homepage || ""}`.toLowerCase();
  const detected: string[] = [];
  for (const [platform, markers] of Object.entries(PLATFORM_MARKERS)) {
    const matched = markers.some((marker) =>
      new RegExp(`(?<![a-z0-9])${escapeRegex(marker)}(?![a-z0-9])`).test(text),
    );
    if (matched) detected.push(platform);
  }
  return detected;
}

export function detectSoftwareTypes(
  topics: string[] | null | undefined,
  _name: string,
  platforms: string[],
): string[] {
  const lowered = (topics || []).map((topic) => topic.toLowerCase());
  const types: string[] = [];
  if (lowered.some((topic) => ["cli", "command-line", "command-line-tool", "terminal"].includes(topic))) {
    types.push("Command-line tool");
  }
  if (lowered.some((topic) => topic.includes("library") || topic.includes("framework"))) {
    types.push("Library or framework");
  }
  if (lowered.some((topic) => ["self-hosted", "selfhosted", "docker", "server"].includes(topic))) {
    types.push("Self-hosted application");
  }
  if (platforms.includes("Web")) types.push("Browser-based application");
  if (platforms.includes("Android") || platforms.includes("iOS")) types.push("Mobile application");
  const desktopPlatform = ["Windows", "macOS", "Linux"].some((platform) => platforms.includes(platform));
  const strongTypes = ["Command-line tool", "Library or framework", "Self-hosted application"];
  if ((!types.length || desktopPlatform) && !types.some((item) => strongTypes.includes(item))) {
    types.push("Desktop application");
  }
  if (!types.length) types.push("Self-hosted application");
  return [...new Set(types)];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function parseDate(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return toSqlDate(value);
  return toSqlDate(String(value));
}

function cleanOwnerRepo(fullName: string): [string, string] {
  const index = fullName.indexOf("/");
  if (index < 0) return [fullName, ""];
  return [fullName.slice(0, index), fullName.slice(index + 1)];
}

export async function getOrCreateLicense(
  db: D1Database,
  decision: LicenseDecision | null,
  rawName: string | null = null,
): Promise<LicenseRow | null> {
  if (!decision || !decision.spdx_id) return null;
  const existing = await first<LicenseRow>(
    db,
    "SELECT * FROM licenses WHERE spdx_id = ?",
    decision.spdx_id,
  );
  if (existing) return existing;
  const catalog = LICENSE_CATALOG[decision.spdx_id];
  const license = {
    spdx_id: decision.spdx_id,
    name: catalog ? catalog[0] : decision.license_name || rawName || decision.spdx_id,
    osi_approved: catalog ? Boolean(catalog[1]) : Boolean(decision.osi_approved),
    url: catalog ? catalog[2] : null,
    policy_notes: catalog
      ? "On FreeVault's reviewed allowlist."
      : "Not on the reviewed allowlist; retained for audit only.",
    allowed: Boolean(catalog),
  };
  const id = await insertId(
    db,
    `INSERT INTO licenses (spdx_id, name, osi_approved, url, policy_notes, allowed)
     VALUES (?, ?, ?, ?, ?, ?)`,
    license.spdx_id,
    license.name,
    license.osi_approved ? 1 : 0,
    license.url,
    license.policy_notes,
    license.allowed ? 1 : 0,
  );
  return { id, ...license } as LicenseRow;
}

export async function getOrCreatePlatform(db: D1Database, name: string): Promise<PlatformRow> {
  const existing = await first<PlatformRow>(db, "SELECT * FROM platforms WHERE name = ?", name);
  if (existing) return existing;
  const sortOrder = Object.keys(PLATFORM_MARKERS).indexOf(name);
  const id = await insertId(
    db,
    "INSERT INTO platforms (name, slug, sort_order) VALUES (?, ?, ?)",
    name,
    slugify(name),
    sortOrder,
  );
  return { id, name, slug: slugify(name), sort_order: sortOrder };
}

export async function getOrCreateTags(db: D1Database, topics: string[]): Promise<TagRow[]> {
  const tags: TagRow[] = [];
  for (const topic of (topics || []).slice(0, 10)) {
    const clean = topic
      .trim()
      .toLowerCase()
      .replace(/^[._-]+|[._-]+$/g, "");
    if (!clean || clean.length > 80) continue;
    const slug = slugify(clean);
    const existing = await first<TagRow>(db, "SELECT * FROM tags WHERE slug = ?", slug);
    if (existing) {
      tags.push(existing);
      continue;
    }
    const tagName = clean.replace(/-/g, " ").replace(/_/g, " ");
    const id = await insertId(
      db,
      "INSERT INTO tags (tag_name, slug) VALUES (?, ?)",
      tagName,
      slug,
    );
    tags.push({ id, tag_name: tagName, slug });
  }
  return tags;
}

export async function fallbackCategory(
  db: D1Database,
  hint: string | null,
): Promise<CategoryRow> {
  if (hint) {
    const category = await first<CategoryRow>(
      db,
      "SELECT * FROM categories WHERE slug = ?",
      hint,
    );
    if (category) return category;
  }
  const firstCategory = await first<CategoryRow>(
    db,
    "SELECT * FROM categories ORDER BY sort_order LIMIT 1",
  );
  if (firstCategory) return firstCategory;
  const id = await insertId(
    db,
    `INSERT INTO categories (name, slug, description, icon, accent, sort_order)
     VALUES (?, ?, ?, ?, ?, ?)`,
    "Utilities",
    "utilities",
    "Practical tools that make everyday computer tasks easier.",
    "wrench",
    "#fbbf24",
    99,
  );
  return {
    id,
    name: "Utilities",
    slug: "utilities",
    description: "Practical tools that make everyday computer tasks easier.",
    icon: "wrench",
    accent: "#fbbf24",
    sort_order: 99,
  };
}

async function ensureUniqueSlug(
  db: D1Database,
  base: string,
  repositoryName: string,
): Promise<string> {
  let slug = base;
  let counter = 2;
  while (await first<{ id: number }>(db, "SELECT id FROM applications WHERE slug = ?", slug)) {
    slug = `${slugify(repositoryName)}-${counter}`;
    counter += 1;
  }
  return slug;
}

export interface CreateFromRepoOptions {
  category: CategoryRow;
  decision: LicenseDecision;
  eligibilityStatus: string;
  reasons: string[];
  platforms: string[];
  softwareTypes: string[];
  release: Record<string, unknown> | null;
  now: Date;
}

export async function createApplicationFromRepo(
  db: D1Database,
  repoValue: unknown,
  options: CreateFromRepoOptions,
): Promise<ApplicationRow> {
  const repo = asRecord(repoValue);
  const { category, decision, eligibilityStatus, reasons, platforms, softwareTypes, release, now } = options;
  const nowText = nowSql(now);
  const description = String(
    repo.description || "No description supplied by the repository.",
  ).trim();
  const rawName = String(repo.name || "Unknown project")
    .replace(/-/g, " ")
    .replace(/_/g, " ")
    .trim();
  const name = rawName ? rawName[0].toUpperCase() + rawName.slice(1) : rawName;
  const repoUrl = canonicalizeRepositoryUrl(String(repo.html_url || repo.url || ""));
  const fullName = String(repo.full_name || "/");
  const [owner, repoName] = cleanOwnerRepo(fullName);

  const platformObjects: PlatformRow[] = [];
  for (const platform of platforms) {
    platformObjects.push(await getOrCreatePlatform(db, platform));
  }
  const topics = Array.isArray(repo.topics)
    ? repo.topics.filter((item): item is string => typeof item === "string")
    : [];
  const tags = await getOrCreateTags(db, topics);
  const licenseMeta = asRecord(repo.license);
  const licenseObj = await getOrCreateLicense(
    db,
    decision,
    licenseMeta.name != null ? String(licenseMeta.name) : null,
  );
  const rawHomepage = String(repo.homepage || "").trim();
  const homepage = rawHomepage || null;
  const releaseUrl = release ? (release.url as string | null | undefined) ?? null : null;
  const latestVersion =
    release && release.version != null ? String(release.version) : null;
  const releasePublishedAt = release ? parseDate(release.published_at) : null;
  const lastActivity = parseDate(repo.pushed_at || repo.updated_at);

  const discoveredSlug = slugify(`${owner}-${repoName}`);
  const slug = await ensureUniqueSlug(db, discoveredSlug, repoName);
  const shortDescription = truncate(description, 240);
  const longDescription =
    `${description}\n\nThis listing was generated from public GitHub metadata. ` +
    "FreeVault has not independently audited the project's code, dependencies, " +
    "or hosted services.";
  const websiteUrl =
    homepage && homepage.startsWith("http") ? homepage : null;
  const downloadUrl = releaseUrl || `${repoUrl}/releases`;
  const archived = Boolean(repo.archived);
  const healthStatus = classifyHealth({
    isArchived: archived,
    lastActivity,
    latestRelease: releasePublishedAt,
    now,
  });
  const licenseEvidence =
    `GitHub license metadata reports ${decision.spdx_id || "an unrecognized license"}. ` +
    "Automated metadata check; this is not a legal review of dependencies or bundled assets.";
  const limitations = [
    "FreeVault has not yet reviewed this project's documentation, bundled components, or hosted services.",
    "Check the official project site for requirements and current limitations before installing.",
  ];
  const installInstructions =
    "Use the official download page listed here. Installation steps vary by platform, " +
    "so follow the project's own documentation.";

  const id = await insertId(
    db,
    `INSERT INTO applications (
       name, slug, short_description, description, repository_url, repository_owner, repository_name,
       website_url, download_url, docs_url, category_id, license_id, latest_version, release_date,
       last_activity, health_status, verification_status, verification_note, license_evidence,
       software_types, features, limitations, install_instructions, stars, forks, open_issues,
       is_featured, is_archived, source, discovered_at, last_checked, license_checked_at,
       created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    name,
    slug,
    shortDescription,
    longDescription,
    repoUrl,
    owner,
    repoName,
    websiteUrl,
    downloadUrl,
    repoUrl,
    category.id,
    licenseObj ? licenseObj.id : null,
    latestVersion,
    releasePublishedAt,
    lastActivity,
    healthStatus,
    eligibilityStatus,
    reasons.join(" "),
    licenseEvidence,
    JSON.stringify(softwareTypes),
    "[]",
    JSON.stringify(limitations),
    installInstructions,
    Math.trunc(Number(repo.stargazers_count) || 0),
    Math.trunc(Number(repo.forks_count) || 0),
    Math.trunc(Number(repo.open_issues_count) || 0),
    0,
    archived ? 1 : 0,
    "github",
    nowText,
    nowText,
    nowText,
    nowText,
    nowText,
  );

  for (const platformObj of platformObjects) {
    await run(
      db,
      "INSERT OR IGNORE INTO application_platforms (application_id, platform_id) VALUES (?, ?)",
      id,
      platformObj.id,
    );
  }
  for (const tag of tags) {
    await run(
      db,
      "INSERT OR IGNORE INTO application_tags (application_id, tag_id) VALUES (?, ?)",
      id,
      tag.id,
    );
  }

  if (release && release.version && String(release.version).trim()) {
    const version = String(release.version).slice(0, 100);
    const notes = release.notes == null ? null : String(release.notes);
    const releaseUrlValue = release.url == null ? null : String(release.url);
    await run(
      db,
      `INSERT INTO releases (application_id, version, release_url, published_at, notes, fetched_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      id,
      version,
      releaseUrlValue,
      releasePublishedAt,
      notes,
      nowText,
    );
  }

  await run(
    db,
    `INSERT INTO audit_logs (application_id, check_type, result, details, checked_at)
     VALUES (?, ?, ?, ?, ?)`,
    id,
    "discovery",
    eligibilityStatus,
    JSON.stringify({
      repository: repo.full_name ?? null,
      license: decision.spdx_id ?? null,
      platforms,
      reasons,
    }),
    nowText,
  );

  const row = await first<ApplicationRow>(db, "SELECT * FROM applications WHERE id = ?", id);
  if (!row) throw new Error("Application was not stored.");
  return row;
}

export interface RunDiscoveryOptions {
  queries?: string[] | null;
  perQuery?: number;
  client?: GitHubClient;
  maxPerQuery?: number;
  batchSize?: number;
}

export async function runDiscovery(
  db: D1Database,
  env: Env,
  options: RunDiscoveryOptions = {},
): Promise<DiscoveryResult> {
  const specs = buildQuerySpecs(options.queries);
  if (!specs.length) throw new DiscoveryInputError("At least one discovery query is required.");
  const perQuery = Math.max(1, Math.min(options.perQuery ?? 5, 15));
  const now = new Date();
  const jobId = await insertId(
    db,
    `INSERT INTO discovery_jobs (query, status, started_at, repositories_found, projects_published,
       projects_quarantined, projects_rejected) VALUES (?, ?, ?, 0, 0, 0, 0)`,
    specs.map((spec) => spec.query).join(" | "),
    "running",
    nowSql(now),
  );

  const warnings: string[] = [];
  let publishedCount = 0;
  let quarantinedCount = 0;
  let rejectedCount = 0;
  let foundCount = 0;
  let rateLimited = false;

  const gh = options.client ?? GitHubClient.fromEnv(env);

  async function process(client: GitHubClient): Promise<void> {
    for (const spec of specs) {
      let repositories: Record<string, unknown>[];
      try {
        repositories = await client.searchRepositories(spec.query, { perPage: perQuery });
      } catch (error) {
        if (error instanceof GitHubRateLimitError) {
          warnings.push(error.message);
          rateLimited = true;
          break;
        }
        if (error instanceof GitHubError) {
          warnings.push(`Search failed for '${spec.query}': ${error.message}`);
          continue;
        }
        throw error;
      }
      foundCount += repositories.length;
      for (const rawRepo of repositories) {
        const repoData = asRecord(rawRepo);
        const fullName = String(repoData.full_name || "");
        if (!fullName.includes("/")) {
          warnings.push("A GitHub result was missing a canonical repository name.");
          continue;
        }
        const canonicalUrl = canonicalizeRepositoryUrl(
          String(repoData.html_url || `https://github.com/${fullName}`),
        );
        const existing = await first<{ id: number }>(
          db,
          "SELECT id FROM applications WHERE repository_url = ?",
          canonicalUrl,
        );
        if (existing) {
          await run(
            db,
            `INSERT INTO audit_logs (application_id, job_id, check_type, result, details, checked_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
            existing.id,
            jobId,
            "duplicate",
            "skipped",
            JSON.stringify({ repository: fullName }),
            nowSql(),
          );
          continue;
        }

        const [owner, repoName] = cleanOwnerRepo(fullName);
        let release: Record<string, unknown> | null = null;
        try {
          release = await client.getLatestRelease(owner, repoName);
        } catch (error) {
          if (error instanceof GitHubRateLimitError) {
            warnings.push(error.message);
            rateLimited = true;
          } else if (error instanceof GitHubError) {
            warnings.push(`Release lookup failed for ${fullName}: ${error.message}`);
          } else {
            throw error;
          }
        }

        const topics = Array.isArray(repoData.topics)
          ? repoData.topics.filter((item): item is string => typeof item === "string")
          : [];
        const description = typeof repoData.description === "string" ? repoData.description : "";
        const platforms = detectPlatforms(topics, description, repoData.homepage as string | null);
        const licenseMeta = asRecord(repoData.license);
        const eligibility = evaluateRepository({
          isPublic: !Boolean(repoData.private),
          archived: Boolean(repoData.archived),
          fork: Boolean(repoData.fork),
          description,
          spdxId: typeof licenseMeta.spdx_id === "string" ? licenseMeta.spdx_id : null,
          licenseName: typeof licenseMeta.name === "string" ? licenseMeta.name : null,
          hasPlatformEvidence: platforms.length > 0,
          hasDownloadEvidence: true,
        });
        const categorySlug = spec.categoryHint
          ? spec.categoryHint
          : classifyCategory(topics, description, spec.categoryHint);
        const category = await fallbackCategory(db, categorySlug);
        const softwareTypes = detectSoftwareTypes(topics, String(repoData.name || ""), platforms);
        const decision: LicenseDecision = eligibility.license ?? {
          status: "quarantine",
          spdx_id: null,
          license_name: null,
          reason: "License evidence unavailable.",
          osi_approved: false,
        };

        try {
          const app = await createApplicationFromRepo(db, repoData, {
            category,
            decision,
            eligibilityStatus: eligibility.status,
            reasons: eligibility.reasons,
            platforms,
            softwareTypes,
            release,
            now: new Date(),
          });
          if (eligibility.status === "published") publishedCount += 1;
          else if (eligibility.status === "quarantined") quarantinedCount += 1;
          else rejectedCount += 1;
          void app;
        } catch (error) {
          const detail = error instanceof Error ? error.message : String(error);
          warnings.push(`Could not store ${fullName}: ${detail}`);
          continue;
        }
      }
      if (rateLimited) break;
    }
  }

  await process(gh);

  const finishedAt = nowSql();
  const hasFindings = publishedCount > 0 || quarantinedCount > 0 || rejectedCount > 0;
  let status: string;
  if (warnings.length && hasFindings) status = "completed_with_warnings";
  else if (warnings.length) status = "failed";
  else status = "completed";

  await run(
    db,
    `UPDATE discovery_jobs SET repositories_found = ?, projects_published = ?,
       projects_quarantined = ?, projects_rejected = ?, finished_at = ?, error_details = ?, status = ?
     WHERE id = ?`,
    foundCount,
    publishedCount,
    quarantinedCount,
    rejectedCount,
    finishedAt,
    warnings.length ? warnings.join("\n") : null,
    status,
    jobId,
  );

  return {
    jobId,
    status,
    repositoriesFound: foundCount,
    published: publishedCount,
    quarantined: quarantinedCount,
    rejected: rejectedCount,
    warnings,
  };
}

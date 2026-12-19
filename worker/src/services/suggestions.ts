/** Public repository suggestion workflow (ported from services/suggestions.py). */

import type { Env } from "../env";
import { first, insertId, run } from "../lib/db";
import { GitHubClient, GitHubError, GitHubRateLimitError } from "../lib/github";
import { naiveIso, nowSql, parseGithubDate, toSqlDate } from "../lib/time";
import type { ApplicationRow, SuggestionRow } from "../lib/types";
import { canonicalizeRepositoryUrl, parseGithubUrl } from "../lib/utils";
import { evaluateRepository, type LicenseDecision } from "../lib/verification";
import {
  classifyCategory,
  createApplicationFromRepo,
  detectPlatforms,
  detectSoftwareTypes,
  fallbackCategory,
} from "./discovery";

export const MIN_STARS = 200;
const ACTIVE_WINDOW_MS = 365 * 24 * 60 * 60 * 1000;
const SHORTHAND_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

const GENERIC_REPO_NAMES = new Set([
  "app",
  "application",
  "client",
  "core",
  "desktop",
  "frontend",
  "main",
  "repo",
  "server",
  "source",
  "web",
]);

export class SuggestionError extends Error {}
export class SuggestionInputError extends SuggestionError {}

export function parseRepositoryInput(value: string): [string, string] {
  let text = (value || "").trim();
  if (text.startsWith("git@github.com:")) {
    text = `https://github.com/${text.split(":", 2)[1] || ""}`;
  }
  if (!/^https?:\/\//i.test(text)) {
    text = `https://github.com/${text}`;
  }
  const parsed = parseGithubUrl(text);
  if (!parsed) {
    throw new SuggestionInputError(
      "Enter a public GitHub repository as owner/repo or a full github.com URL.",
    );
  }
  const [owner, name] = parsed;
  if (!SHORTHAND_RE.test(`${owner}/${name}`)) {
    throw new SuggestionInputError("That repository name contains unsupported characters.");
  }
  return [owner, name];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

interface SuggestionPayloadOptions {
  status: string;
  repositoryUrl: string;
  reason: string;
  repositoryFullName?: string | null;
  application?: ApplicationRow | null;
  stars?: number | null;
  licenseId?: string | null;
  suggestion?: SuggestionRow | null;
}

function suggestionPayload(options: SuggestionPayloadOptions): Record<string, unknown> {
  const app = options.application ?? null;
  return {
    id: options.suggestion ? options.suggestion.id : null,
    status: options.status,
    repository_url: options.repositoryUrl,
    repository_full_name: options.repositoryFullName ?? null,
    name: app ? app.name : null,
    slug: app ? app.slug : null,
    url: app ? `/apps/${app.slug}` : null,
    reason: options.reason,
    stars: options.stars ?? null,
    license: options.licenseId ?? null,
    created_at: options.suggestion ? naiveIso(options.suggestion.created_at) : null,
  };
}

async function recordSuggestion(
  db: D1Database,
  input: {
    repositoryUrl: string;
    repositoryFullName: string | null;
    note: string | null | undefined;
    status: string;
    reason: string;
    applicationId?: number | null;
  },
): Promise<SuggestionRow> {
  const note = (input.note || "").trim().slice(0, 500) || null;
  const id = await insertId(
    db,
    `INSERT INTO suggestions (repository_url, repository_full_name, note, status, reason,
       application_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    input.repositoryUrl,
    input.repositoryFullName,
    note,
    input.status,
    input.reason,
    input.applicationId ?? null,
    nowSql(),
  );
  const row = await first<SuggestionRow>(db, "SELECT * FROM suggestions WHERE id = ?", id);
  if (!row) throw new Error("Suggestion was not stored.");
  return row;
}

export async function suggestionReceipt(
  db: D1Database,
  suggestionId: number,
): Promise<Record<string, unknown> | null> {
  const suggestion = await first<SuggestionRow>(
    db,
    "SELECT * FROM suggestions WHERE id = ?",
    suggestionId,
  );
  if (!suggestion) return null;
  let application: ApplicationRow | null = null;
  if (suggestion.application_id != null) {
    application = await first<ApplicationRow>(
      db,
      "SELECT * FROM applications WHERE id = ?",
      suggestion.application_id,
    );
    if (application && application.verification_status !== "published") {
      application = null;
    }
  }
  return {
    id: suggestion.id,
    status: suggestion.status,
    repository_url: suggestion.repository_url,
    repository_full_name: suggestion.repository_full_name,
    name: application ? application.name : null,
    slug: application ? application.slug : null,
    url: application ? `/apps/${application.slug}` : null,
    reason: suggestion.reason,
    created_at: naiveIso(suggestion.created_at),
  };
}

export async function submitSuggestion(
  db: D1Database,
  env: Env,
  input: { repository: string; note?: string | null; client?: GitHubClient },
): Promise<Record<string, unknown>> {
  const [owner, name] = parseRepositoryInput(input.repository);
  const canonicalUrl = canonicalizeRepositoryUrl(`https://github.com/${owner}/${name}`);
  const initialFullName = `${owner}/${name}`;

  const existing = await first<ApplicationRow>(
    db,
    "SELECT * FROM applications WHERE repository_url = ?",
    canonicalUrl,
  );
  if (existing) {
    const reason = `This project is already listed as ${existing.name}.`;
    const record = await recordSuggestion(db, {
      repositoryUrl: canonicalUrl,
      repositoryFullName: initialFullName,
      note: input.note,
      status: "duplicate",
      reason,
      applicationId: existing.id,
    });
    return suggestionPayload({
      status: "duplicate",
      repositoryUrl: canonicalUrl,
      repositoryFullName: initialFullName,
      application: existing,
      reason,
      suggestion: record,
    });
  }

  const gh = input.client ?? GitHubClient.fromEnv(env);
  let repo: Record<string, unknown> | null = null;
  let release: Record<string, unknown> | null = null;
  let readme: string | null = null;
  try {
    const rawRepo = await gh.getRepository(owner, name);
    repo = rawRepo ? asRecord(rawRepo) : null;
    if (repo) {
      try {
        release = await gh.getLatestRelease(owner, name);
      } catch (error) {
        if (error instanceof GitHubRateLimitError) throw error;
        if (error instanceof GitHubError) release = null;
        else throw error;
      }
      try {
        readme = await gh.getReadmeText(owner, name);
      } catch (error) {
        if (error instanceof GitHubRateLimitError) throw error;
        if (error instanceof GitHubError) readme = null;
        else throw error;
      }
    }
  } catch (error) {
    if (error instanceof GitHubRateLimitError) {
      throw new SuggestionError(
        "GitHub's public API is temporarily rate-limited. Try again in a few minutes.",
      );
    }
    if (error instanceof GitHubError) {
      throw new SuggestionError(`GitHub could not be reached: ${error.message}`);
    }
    throw error;
  }

  if (!repo) {
    const reason = "No public GitHub repository exists at that address.";
    const record = await recordSuggestion(db, {
      repositoryUrl: canonicalUrl,
      repositoryFullName: initialFullName,
      note: input.note,
      status: "rejected",
      reason,
    });
    return suggestionPayload({
      status: "rejected",
      repositoryUrl: canonicalUrl,
      repositoryFullName: initialFullName,
      reason,
      suggestion: record,
    });
  }

  let fullName = String(repo.full_name || initialFullName);
  const repoUrl = canonicalizeRepositoryUrl(
    String(repo.html_url || `https://github.com/${fullName}`),
  );
  const stars = Math.trunc(Number(repo.stargazers_count) || 0);
  const lastActivity = parseGithubDate(repo.pushed_at || repo.updated_at);
  const licenseMeta = asRecord(repo.license);
  const topics = Array.isArray(repo.topics)
    ? repo.topics.filter((item): item is string => typeof item === "string")
    : [];
  const description = typeof repo.description === "string" ? repo.description : "";
  const assets = Array.isArray(release?.assets) ? (release?.assets as unknown[]) : [];
  const assetsText = assets
    .map((asset) => {
      if (typeof asset === "string") return asset;
      const record = asRecord(asset);
      return typeof record.name === "string" ? record.name : "";
    })
    .filter(Boolean)
    .join(" ");
  const platformText = [description, readme || "", assetsText].join("\n");
  const platforms = detectPlatforms(topics, platformText, repo.homepage as string | null);

  const eligibility = evaluateRepository({
    isPublic: !Boolean(repo.private),
    archived: Boolean(repo.archived),
    fork: Boolean(repo.fork),
    description,
    spdxId: typeof licenseMeta.spdx_id === "string" ? licenseMeta.spdx_id : null,
    licenseName: typeof licenseMeta.name === "string" ? licenseMeta.name : null,
    hasPlatformEvidence: platforms.length > 0,
    hasDownloadEvidence: true,
  });

  let reasons = [...eligibility.reasons];
  let status = eligibility.status;
  const now = new Date();

  if (status !== "rejected" && stars < MIN_STARS) {
    status = "rejected";
    reasons = [
      `This project has ${stars.toLocaleString("en-US")} stars. FreeVault auto-publishes only projects ` +
        `with at least ${MIN_STARS.toLocaleString("en-US")} stars, so smaller projects need a manual review.`,
    ];
  }
  if (status !== "rejected") {
    if (!lastActivity || now.getTime() - lastActivity.getTime() > ACTIVE_WINDOW_MS) {
      status = "rejected";
      reasons = [
        "This project has not been updated in the last 12 months, so it does not " +
          "meet FreeVault's active-maintenance requirement.",
      ];
    }
  }

  if (status !== "published") {
    const reason =
      reasons.join(" ") || "The repository did not pass FreeVault's eligibility checks.";
    const record = await recordSuggestion(db, {
      repositoryUrl: repoUrl,
      repositoryFullName: fullName,
      note: input.note,
      status,
      reason,
    });
    return suggestionPayload({
      status,
      repositoryUrl: repoUrl,
      repositoryFullName: fullName,
      reason,
      stars,
      licenseId: typeof licenseMeta.spdx_id === "string" ? licenseMeta.spdx_id : null,
      suggestion: record,
    });
  }

  const categorySlug = classifyCategory(topics, description);
  const category = await fallbackCategory(db, categorySlug);
  const softwareTypes = detectSoftwareTypes(topics, String(repo.name || ""), platforms);

  const [ownerName, repoName] = [
    fullName.slice(0, fullName.indexOf("/")),
    fullName.slice(fullName.indexOf("/") + 1),
  ];
  let repoData = repo;
  if (GENERIC_REPO_NAMES.has(repoName.toLowerCase())) {
    repoData = {
      ...repo,
      name: ownerName.replace(/-/g, " ").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    };
  }
  const licenseDecision: LicenseDecision = eligibility.license ?? {
    status: "quarantine",
    spdx_id: null,
    license_name: null,
    reason: "License evidence unavailable.",
    osi_approved: false,
  };

  let app: ApplicationRow;
  let record: SuggestionRow;
  try {
    app = await createApplicationFromRepo(db, repoData, {
      category,
      decision: licenseDecision,
      eligibilityStatus: "published",
      reasons: ["Suggested by a visitor and verified against public GitHub metadata."],
      platforms,
      softwareTypes,
      release,
      now,
    });
    await run(
      db,
      `INSERT INTO audit_logs (application_id, check_type, result, details, checked_at)
       VALUES (?, ?, ?, ?, ?)`,
      app.id,
      "suggestion",
      "published",
      JSON.stringify({ repository: fullName, stars }),
      nowSql(now),
    );
    record = await recordSuggestion(db, {
      repositoryUrl: repoUrl,
      repositoryFullName: fullName,
      note: input.note,
      status: "published",
      reason: "Passed every automated check and was published immediately.",
      applicationId: app.id,
    });
  } catch (error) {
    if (error instanceof SuggestionError) throw error;
    throw new SuggestionError(
      "The repository passed verification but the listing could not be saved. " +
        "Please try again later.",
    );
  }

  return suggestionPayload({
    status: "published",
    repositoryUrl: repoUrl,
    repositoryFullName: fullName,
    reason: "Passed every automated check and was published immediately.",
    application: app,
    stars,
    licenseId: typeof licenseMeta.spdx_id === "string" ? licenseMeta.spdx_id : null,
    suggestion: record,
  });
}

/** Convert a Date to the SQL naive timestamp format used by the local D1 seed. */
export function sqlDate(value: Date | null | undefined): string | null {
  return toSqlDate(value);
}

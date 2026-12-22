/** Installer discovery and mirroring (ported from services/mirroring.py). */

import type { Env } from "../env";
import { numberEnv } from "../env";
import { first, insertId, run } from "../lib/db";
import { GitHubClient, GitHubError, GitHubRateLimitError } from "../lib/github";
import { resolveLicensePolicy } from "../lib/installers";
import { hydrateApp } from "../lib/db";
import { Sha256 } from "../lib/sha256";
import { nowSql } from "../lib/time";
import type { ApplicationRow, HydratedApp, InstallerRow } from "../lib/types";
import { parseGithubUrl } from "../lib/utils";
import {
  getInstallerStorage,
  StorageError,
  type InstallerStorage,
  type MirrorBundle,
  type StoredInstaller,
} from "./storage/github";

export class MirrorError extends Error {}

const PLATFORM_EXTENSIONS: Record<string, Set<string>> = {
  windows: new Set([".exe", ".msi"]),
  macos: new Set([".dmg", ".pkg"]),
  linux: new Set([".appimage", ".deb", ".rpm"]),
  android: new Set([".apk"]),
};

const EXCLUDED_TOKENS = [
  "symbols",
  "debug",
  "pdb",
  "sha256",
  "checksum",
  "source",
  "src.",
  "test",
  "nupkg",
];

const ARCH_TOKENS: Record<string, readonly string[]> = {
  arm64: ["arm64-v8a", "arm64", "aarch64", "armv8"],
  armv7: ["armeabi-v7a", "armeabi", "armv7", "armhf"],
  x64: ["x86_64", "x86-64", "x64", "amd64", "win64", "64-bit", "64bit"],
  x86: ["win32", "x86", "i386", "i686", "32-bit", "32bit"],
};

export interface SelectedAsset {
  release: Record<string, unknown>;
  asset: Record<string, unknown>;
  architecture: string | null;
  score: number;
}

export interface MirrorResult {
  slug: string;
  status: string;
  reason?: string | null;
  version?: string | null;
  file_name?: string | null;
  size_bytes?: number | null;
  sha256?: string | null;
  asset_id?: number | null;
  download_url?: string | null;
}

export function detectArchitecture(fileName: string): string | null {
  const lowered = fileName.toLowerCase();
  // A universal package works on every architecture, even when its filename
  // also mentions a target architecture (for example Bravearm64Universal.apk).
  if (["universal", "all-arch", "all_arch"].some((token) => lowered.includes(token))) {
    return null;
  }
  for (const [arch, tokens] of Object.entries(ARCH_TOKENS)) {
    if (tokens.some((token) => lowered.includes(token))) return arch;
  }
  return null;
}

function suffixOf(lowered: string): string {
  const slash = lowered.lastIndexOf("/");
  const base = slash >= 0 ? lowered.slice(slash + 1) : lowered;
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(dot) : "";
}

function scoreAsset(fileName: string, platform: string, architecture: string | null): number | null {
  const lowered = fileName.toLowerCase();
  const suffix = suffixOf(lowered);
  if (!PLATFORM_EXTENSIONS[platform]?.has(suffix)) return null;
  if (EXCLUDED_TOKENS.some((token) => lowered.includes(token))) return null;

  let score =
    (
      {
        ".msi": 44,
        ".apk": 46,
        ".dmg": 44,
        ".appimage": 44,
        ".pkg": 42,
        ".exe": 38,
        ".deb": 36,
        ".rpm": 32,
      } as Record<string, number>
    )[suffix] ?? 0;

  if (!architecture || architecture === "universal") {
    if (lowered.includes("universal") || lowered.includes("all-arch") || lowered.includes("all_arch")) {
      score += 6;
    }
  }
  if (["beta", "nightly", "canary", "alpha"].some((token) => lowered.includes(token))) {
    return null;
  }
  if (lowered.includes("portable")) score -= 30;
  if (lowered.includes("setup") || lowered.includes("install")) score += 8;

  const detected = detectArchitecture(fileName);
  if (architecture && detected) {
    score += detected === architecture ? 12 : -70;
  } else if (platform === "android") {
    const universalApk =
      lowered.includes("universal") ||
      lowered.includes("all-arch") ||
      lowered.includes("all_arch") ||
      lowered.includes("generic");
    if (universalApk) score += 20;
    else if (!detected) score += 14;
    else if (detected === "arm64") score += 6;
    else if (detected === "armv7") score += 2;
    else if (detected === "x64" || detected === "x86") score -= 40;
  } else if (detected === "x64") score += 10;
  else if (detected === "x86") score -= 6;
  else if (detected === "arm64") score -= 30;

  return score;
}

export function selectInstallerAsset(
  release: Record<string, unknown>,
  platform: string,
  architecture: string | null = null,
): SelectedAsset | null {
  let best: SelectedAsset | null = null;
  const assets = Array.isArray(release.assets) ? release.assets : [];
  for (const rawAsset of assets) {
    if (!rawAsset || typeof rawAsset !== "object") continue;
    const asset = rawAsset as Record<string, unknown>;
    const name = typeof asset.name === "string" ? asset.name : "";
    if (!name || !asset.download_url) continue;
    const score = scoreAsset(name, platform, architecture);
    if (score === null || score < 0) continue;
    const candidate: SelectedAsset = {
      release,
      asset,
      architecture: detectArchitecture(name),
      score,
    };
    if (best === null || candidate.score > best.score) best = candidate;
  }
  return best;
}

export function buildReleaseTag(
  slug: string,
  version: string,
  platform: string,
  architecture: string,
): string {
  const clean = (value: string): string => {
    const cleaned = value.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^[.-]+|[.-]+$/g, "");
    return cleaned || "unknown";
  };
  let tag = `mirror-${clean(slug)}-${clean(version)}-${clean(platform)}-${clean(architecture)}`;
  if (tag.length > 120) tag = tag.slice(0, 120).replace(/[.-]+$/g, "");
  return tag;
}

export async function downloadInstaller(
  url: string,
  options: { maxBytes?: number; timeoutSeconds?: number } = {},
): Promise<{ data: Uint8Array; sha256: string; contentType: string | null }> {
  const limit = options.maxBytes ?? 300 * 1024 * 1024;
  const timeoutSeconds = options.timeoutSeconds ?? 300;
  const chunks: Uint8Array[] = [];
  const hasher = new Sha256();
  let total = 0;
  let contentType: string | null = null;

  let response: Response;
  try {
    response = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutSeconds * 1000),
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new MirrorError(`Installer download failed: ${detail}`);
  }
  if (response.status >= 400) {
    throw new MirrorError(`Download failed with HTTP ${response.status}.`);
  }
  const declared = response.headers.get("content-length");
  if (declared && /^\d+$/.test(declared) && Number(declared) > limit) {
    throw new MirrorError(
      `Installer is larger than the ${Math.floor(limit / (1024 * 1024))} MiB mirror cap.`,
    );
  }
  contentType = response.headers.get("content-type");

  if (response.body) {
    const reader = response.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > limit) {
          await reader.cancel().catch(() => undefined);
          throw new MirrorError(
            `Installer exceeded the ${Math.floor(limit / (1024 * 1024))} MiB mirror cap.`,
          );
        }
        hasher.update(value);
        chunks.push(value);
      }
    } catch (error) {
      if (error instanceof MirrorError) throw error;
      const detail = error instanceof Error ? error.message : String(error);
      throw new MirrorError(`Installer download failed: ${detail}`);
    }
  } else {
    const bytes = new Uint8Array(await response.arrayBuffer());
    total = bytes.byteLength;
    if (total > limit) {
      throw new MirrorError(
        `Installer exceeded the ${Math.floor(limit / (1024 * 1024))} MiB mirror cap.`,
      );
    }
    hasher.update(bytes);
    chunks.push(bytes);
  }

  if (total === 0) throw new MirrorError("Installer download returned an empty file.");
  const data = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    data.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { data, sha256: hasher.digestHex(), contentType };
}

async function findExisting(
  db: D1Database,
  applicationId: number,
  platform: string,
  architecture: string,
  version: string,
): Promise<InstallerRow | null> {
  return first<InstallerRow>(
    db,
    `SELECT * FROM installer_assets WHERE application_id = ? AND platform = ?
     AND architecture = ? AND version = ?`,
    applicationId,
    platform,
    architecture,
    version,
  );
}

export interface MirrorApplicationOptions {
  platform?: string;
  architecture?: string | null;
  force?: boolean;
  dryRun?: boolean;
  github: GitHubClient;
  storage: InstallerStorage;
  maxBytes?: number;
  timeoutSeconds?: number;
}

export async function mirrorApplication(
  db: D1Database,
  app: HydratedApp,
  options: MirrorApplicationOptions,
): Promise<MirrorResult> {
  const application = app.app;
  const slug = application.slug;
  const platform = options.platform || "windows";
  const architecture = options.architecture ?? null;
  const force = options.force ?? false;
  const dryRun = options.dryRun ?? false;
  if (application.verification_status !== "published") {
    return { slug, status: "skipped", reason: "Application is not published." };
  }
  const spdxId = app.license ? app.license.spdx_id : null;
  const [policy, policyReason] = resolveLicensePolicy(spdxId);
  if (policy !== "mirror-allowed") {
    return { slug, status: "skipped", reason: policyReason };
  }
  const parsed = parseGithubUrl(application.repository_url);
  if (!parsed) {
    return { slug, status: "skipped", reason: "Repository is not a GitHub URL." };
  }
  const [owner, repo] = parsed;

  let releases: Record<string, unknown>[];
  try {
    releases = await options.github.getReleases(owner, repo);
  } catch (error) {
    if (error instanceof GitHubRateLimitError) throw new MirrorError(error.message);
    if (error instanceof GitHubError) return { slug, status: "error", reason: error.message };
    throw error;
  }

  const usable = releases
    .filter((release) => !release.draft && !release.prerelease)
    .sort((left, right) => {
      const a = Date.parse(String(left.published_at || "")) || Date.now();
      const b = Date.parse(String(right.published_at || "")) || Date.now();
      return b - a;
    });

  for (const release of usable) {
    const selected = selectInstallerAsset(release, platform, architecture);
    if (!selected) continue;
    if (!selected.release.version) continue;

    const version = String(selected.release.version).slice(0, 100);
    const resolvedArch = architecture || selected.architecture || "universal";
    const asset = selected.asset;
    const fileName = String(asset.name || "");
    const declaredSize = typeof asset.size === "number" ? asset.size : null;
    const limit = options.maxBytes ?? 300 * 1024 * 1024;

    if (declaredSize !== null && declaredSize > limit) {
      return {
        slug,
        status: "skipped",
        reason: `Installer is larger than the ${Math.floor(limit / (1024 * 1024))} MiB mirror cap.`,
        version,
        file_name: fileName,
        size_bytes: declaredSize,
      };
    }

    const existing = await findExisting(db, application.id, platform, resolvedArch, version);
    if (existing !== null && !force) {
      return {
        slug,
        status: "skipped",
        reason: "This build is already recorded.",
        version,
        file_name: existing.file_name,
        size_bytes: existing.size_bytes,
        sha256: existing.sha256,
        asset_id: existing.id,
      };
    }

    if (dryRun) {
      return {
        slug,
        status: "dry_run",
        reason: "Candidate found; nothing downloaded.",
        version,
        file_name: fileName,
        size_bytes: declaredSize,
      };
    }

    const downloadUrl = String(asset.download_url || "");
    const { data, sha256: digest, contentType } = await downloadInstaller(downloadUrl, {
      maxBytes: limit,
      timeoutSeconds: options.timeoutSeconds,
    });
    if (declaredSize !== null && data.byteLength !== declaredSize) {
      return {
        slug,
        status: "error",
        reason: `Downloaded ${data.byteLength} bytes but GitHub reported ${declaredSize}.`,
        version,
        file_name: fileName,
      };
    }

    const declaredDigest = String(asset.digest || "").toLowerCase();
    if (declaredDigest.startsWith("sha256:") && declaredDigest.slice(7) !== digest) {
      return {
        slug,
        status: "error",
        reason: "SHA-256 from GitHub does not match the downloaded file.",
        version,
        file_name: fileName,
      };
    }

    const tag = buildReleaseTag(slug, version, platform, resolvedArch);
    const bundle: MirrorBundle = {
      tag,
      fileName,
      data,
      contentType: contentType || String(asset.content_type || "application/octet-stream"),
      slug,
      version,
      platform,
      architecture: resolvedArch,
      sourceUrl: downloadUrl,
      releaseName: `${application.name} ${version} (${platform}/${resolvedArch})`,
      releaseBody:
        `FreeVault mirror of ${application.name} ${version}.\n\n` +
        `Source: ${selected.release.url || application.repository_url}\n` +
        `Upstream file: ${fileName}\n` +
        `SHA-256: ${digest}\n`,
      licenseSpdx: spdxId,
      extra: { release_url: selected.release.url ?? null },
    };

    let stored: StoredInstaller;
    try {
      stored = await options.storage.uploadMirror(bundle);
    } catch (error) {
      if (error instanceof StorageError) {
        return {
          slug,
          status: "error",
          reason: `Storage upload failed: ${error.message}`,
          version,
          file_name: fileName,
          sha256: digest,
        };
      }
      throw error;
    }

    const nowText = nowSql();
    const notes =
      `Discovered from ${selected.release.url || application.repository_url}. ` +
      "Pending administrator approval for redistribution.";
    const contentTypeValue = contentType || (asset.content_type ? String(asset.content_type) : null);

    let assetId: number;
    if (existing) {
      assetId = existing.id;
      await run(
        db,
        `UPDATE installer_assets SET file_name = ?, official_url = ?, mirror_url = ?,
           storage = ?, release_tag = ?, size_bytes = ?, sha256 = ?, content_type = ?,
           license_policy = ?, redistribution_approved = 0, status = 'pending',
           verified_at = NULL, notes = ?, updated_at = ? WHERE id = ?`,
        fileName,
        downloadUrl,
        stored.downloadUrl,
        stored.backend,
        tag,
        data.byteLength,
        digest,
        contentTypeValue,
        policy,
        notes,
        nowText,
        existing.id,
      );
    } else {
      assetId = await insertId(
        db,
        `INSERT INTO installer_assets (
           application_id, platform, architecture, version, file_name, official_url,
           mirror_url, storage, release_tag, size_bytes, sha256, content_type,
           license_policy, redistribution_approved, status, verified_at, notes,
           created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending', NULL, ?, ?, ?)`,
        application.id,
        platform,
        resolvedArch,
        version,
        fileName,
        downloadUrl,
        stored.downloadUrl,
        stored.backend,
        tag,
        data.byteLength,
        digest,
        contentTypeValue,
        policy,
        notes,
        nowText,
        nowText,
      );
    }

    return {
      slug,
      status: "mirrored",
      version,
      file_name: fileName,
      size_bytes: data.byteLength,
      sha256: digest,
      asset_id: assetId,
      download_url: stored.downloadUrl,
    };
  }

  return { slug, status: "skipped", reason: "No suitable installer asset in recent releases." };
}

export interface MirrorApplicationsOptions {
  platform?: string;
  architecture?: string | null;
  force?: boolean;
  dryRun?: boolean;
  github?: GitHubClient;
  storage?: InstallerStorage;
  maxBytes?: number;
}

export async function mirrorApplications(
  db: D1Database,
  env: Env,
  slugs: string[],
  options: MirrorApplicationsOptions = {},
): Promise<Record<string, unknown>> {
  const storage = options.storage ?? getInstallerStorage(env);
  const github = options.github ?? GitHubClient.fromEnv(env);
  const results: MirrorResult[] = [];

  for (const slug of slugs) {
    const row = await first<ApplicationRow>(
      db,
      "SELECT * FROM applications WHERE slug = ?",
      slug,
    );
    if (!row) {
      results.push({ slug, status: "error", reason: "Application not found." });
      continue;
    }
    const app = await hydrateApp(db, row);
    try {
      const result = await mirrorApplication(db, app, {
        platform: options.platform || "windows",
        architecture: options.architecture ?? null,
        force: options.force ?? false,
        dryRun: options.dryRun ?? false,
        github,
        storage,
        maxBytes: options.maxBytes ?? numberEnv(env.INSTALLER_MAX_DOWNLOAD_BYTES, 300 * 1024 * 1024),
        timeoutSeconds: numberEnv(env.INSTALLER_DOWNLOAD_TIMEOUT_SECONDS, 300),
      });
      results.push(result);
    } catch (error) {
      if (error instanceof MirrorError) {
        results.push({ slug, status: "error", reason: error.message });
        break;
      }
      throw error;
    }
  }

  const mirrored = results.filter((item) => item.status === "mirrored").length;
  const skipped = results.filter((item) => item.status === "skipped").length;
  const errors = results.filter((item) => item.status === "error").length;
  const dryRun = results.filter((item) => item.status === "dry_run").length;
  return {
    summary: {
      requested: slugs.length,
      mirrored,
      skipped,
      errors,
      dry_run: dryRun,
      pending_approval: mirrored,
    },
    results,
  };
}

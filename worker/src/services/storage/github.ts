/** GitHub Releases installer storage (ported from services/storage/github.py). */

import type { Env } from "../../env";
import { numberEnv } from "../../env";
import { Sha256 } from "../../lib/sha256";
import { sleep } from "../../lib/utils";

export class StorageError extends Error {}
export class StorageConflictError extends StorageError {}

export interface StoredInstaller {
  backend: string;
  downloadUrl: string;
  storagePath: string;
  sizeBytes: number;
  sha256: string;
  releaseTag: string | null;
}

export interface MirrorBundle {
  tag: string;
  fileName: string;
  data: Uint8Array;
  contentType?: string;
  slug?: string;
  version?: string;
  platform?: string;
  architecture?: string;
  sourceUrl?: string | null;
  releaseName?: string | null;
  releaseBody?: string | null;
  licenseSpdx?: string | null;
  extra?: Record<string, unknown>;
}

const TAG_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/;
const FILE_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/;
const MAX_ASSET_BYTES = 2 * 1024 * 1024 * 1024;

export function sanitizeFileName(raw: string): string {
  let name = raw.trim().replace(/ /g, ".");
  name = name.replace(/[^A-Za-z0-9._-]+/g, "-");
  name = name.replace(/^[.-]+|[.-]+$/g, "");
  if (!name) throw new StorageError("Installer file name is empty after sanitising.");
  if (!FILE_NAME_RE.test(name)) throw new StorageError(`Invalid installer file name: '${raw}'`);
  return name;
}

export function buildSha256sums(fileName: string, digest: string): Uint8Array {
  return new TextEncoder().encode(`${digest}  ${fileName}\n`);
}

export function buildMetadata(bundle: MirrorBundle, digest: string): Uint8Array {
  const payload: Record<string, unknown> = {
    application: bundle.slug || null,
    version: bundle.version || null,
    platform: bundle.platform || null,
    architecture: bundle.architecture || null,
    file_name: bundle.fileName,
    size_bytes: bundle.data.byteLength,
    sha256: digest,
    content_type: bundle.contentType || "application/octet-stream",
    source_url: bundle.sourceUrl ?? null,
    license: bundle.licenseSpdx ?? null,
    mirrored_at: new Date().toISOString(),
    mirrored_by: "FreeVault",
  };
  if (bundle.extra && Object.keys(bundle.extra).length > 0) payload.extra = bundle.extra;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(payload).sort()) sorted[key] = payload[key];
  return new TextEncoder().encode(`${JSON.stringify(sorted, null, 2)}\n`);
}

export async function sha256Bytes(data: Uint8Array): Promise<string> {
  const hasher = new Sha256();
  hasher.update(data);
  return hasher.digestHex();
}

function parseMirrorRepo(value: string | undefined): [string, string] | null {
  if (!value) return null;
  const cleaned = value.trim().replace(/^\/+|\/+$/g, "");
  const index = cleaned.indexOf("/");
  if (index <= 0) return null;
  const owner = cleaned.slice(0, index);
  const repo = cleaned.slice(index + 1);
  if (!owner || !repo) return null;
  return [owner, repo];
}

export class GitHubReleaseStorage {
  name = "github";
  owner: string;
  repo: string;
  token: string | null;
  apiUrl: string;
  uploadsUrl: string;
  timeoutSeconds: number;

  constructor(options: {
    owner: string;
    repo: string;
    token?: string | null;
    apiUrl?: string;
    uploadsUrl?: string;
    timeoutSeconds?: number;
  }) {
    if (!options.owner || !options.repo) {
      throw new StorageError("GitHub storage requires a repository owner and name.");
    }
    this.owner = options.owner;
    this.repo = options.repo;
    this.token = options.token ?? null;
    this.apiUrl = (options.apiUrl || "https://api.github.com").replace(/\/+$/, "");
    this.uploadsUrl = (options.uploadsUrl || "https://uploads.github.com").replace(/\/+$/, "");
    this.timeoutSeconds = options.timeoutSeconds ?? 300;
  }

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "FreeVault-Mirror/1.0",
      ...extra,
    };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    return headers;
  }

  private repoApi(): string {
    return `${this.apiUrl}/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}`;
  }

  private async request(
    method: string,
    url: string,
    init: { body?: BodyInit; headers?: Record<string, string> } = {},
  ): Promise<Response> {
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      let response: Response;
      try {
        response = await fetch(url, {
          method,
          body: init.body,
          headers: this.headers(init.headers),
          redirect: "follow",
          signal: AbortSignal.timeout(this.timeoutSeconds * 1000),
        });
      } catch (error) {
        lastError = error;
        if (attempt < 2) {
          await sleep(1500 * (attempt + 1));
          continue;
        }
        const detail = error instanceof Error ? error.message : String(error);
        throw new StorageError(`GitHub storage could not be reached: ${detail}`);
      }
      if (
        response.status === 429 ||
        (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0")
      ) {
        if (attempt < 2) {
          await sleep(2000 * (attempt + 1));
          continue;
        }
        throw new StorageError("GitHub storage rate limit reached; retry later.");
      }
      if (response.status >= 500) {
        lastError = new StorageError(`GitHub storage returned ${response.status}.`);
        if (attempt < 2) {
          await sleep(1500 * (attempt + 1));
          continue;
        }
        throw lastError;
      }
      return response;
    }
    throw new StorageError(
      lastError instanceof Error ? lastError.message : "Unknown GitHub storage error",
    );
  }

  private static async errorDetail(response: Response): Promise<string> {
    const text = await response.text().catch(() => "");
    try {
      const payload: unknown = JSON.parse(text);
      if (payload && typeof payload === "object" && !Array.isArray(payload)) {
        const record = payload as Record<string, unknown>;
        const detail =
          record.message ?? record.errors ?? record.documentation_url ?? payload;
        return (typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 300);
      }
      return String(payload).slice(0, 300);
    } catch {
      return text.slice(0, 300);
    }
  }

  private async getRelease(tag: string): Promise<Record<string, unknown> | null> {
    const response = await this.request(
      "GET",
      `${this.repoApi()}/releases/tags/${encodeURIComponent(tag)}`,
    );
    if (response.status === 404) return null;
    if (response.status >= 400) {
      throw new StorageError(
        `Could not look up release ${tag}: ${await GitHubReleaseStorage.errorDetail(response)}`,
      );
    }
    return (await response.json()) as Record<string, unknown>;
  }

  private async createRelease(bundle: MirrorBundle): Promise<Record<string, unknown>> {
    const payload = {
      tag_name: bundle.tag,
      name: bundle.releaseName || bundle.tag,
      body:
        bundle.releaseBody ||
        `FreeVault mirror of ${bundle.slug || "an application"} ${bundle.version || ""}.`.trim(),
      draft: false,
      prerelease: false,
      generate_release_notes: false,
    };
    const response = await this.request("POST", `${this.repoApi()}/releases`, {
      body: JSON.stringify(payload),
      headers: { "Content-Type": "application/json" },
    });
    if (response.status === 422) {
      const existing = await this.getRelease(bundle.tag);
      if (existing !== null) return existing;
      throw new StorageError(
        `GitHub rejected the release tag ${bundle.tag}: ${await GitHubReleaseStorage.errorDetail(response)}`,
      );
    }
    if (response.status >= 400) {
      throw new StorageError(
        `Could not create release ${bundle.tag}: ${await GitHubReleaseStorage.errorDetail(response)}`,
      );
    }
    return (await response.json()) as Record<string, unknown>;
  }

  private async ensureRelease(bundle: MirrorBundle): Promise<Record<string, unknown>> {
    const release = await this.getRelease(bundle.tag);
    if (release === null) return this.createRelease(bundle);
    return release;
  }

  private async deleteAsset(asset: Record<string, unknown>): Promise<void> {
    const assetId = asset.id;
    if (!assetId) return;
    const response = await this.request(
      "DELETE",
      `${this.repoApi()}/releases/assets/${encodeURIComponent(String(assetId))}`,
    );
    if (response.status >= 400 && response.status !== 404) {
      throw new StorageError(
        `Could not replace existing asset: ${await GitHubReleaseStorage.errorDetail(response)}`,
      );
    }
  }

  async upload(bundle: MirrorBundle): Promise<StoredInstaller> {
    if (!TAG_RE.test(bundle.tag)) {
      throw new StorageError(
        "Release tags may only contain letters, digits, dots, dashes, and underscores.",
      );
    }
    if (bundle.data.byteLength > MAX_ASSET_BYTES) {
      throw new StorageError("Installer exceeds GitHub's 2 GiB per-file release limit.");
    }
    const fileName = sanitizeFileName(bundle.fileName);
    const digest = await sha256Bytes(bundle.data);
    const release = await this.ensureRelease(bundle);
    const releaseId = release.id;
    if (!releaseId) throw new StorageError("GitHub returned a release without an id.");

    const assets = Array.isArray(release.assets) ? release.assets : [];
    for (const rawAsset of assets) {
      if (!rawAsset || typeof rawAsset !== "object") continue;
      const asset = rawAsset as Record<string, unknown>;
      if (asset.name === fileName) {
        await this.deleteAsset(asset);
        break;
      }
    }

    const response = await this.request(
      "POST",
      `${this.uploadsUrl}/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}/releases/${encodeURIComponent(String(releaseId))}/assets?name=${encodeURIComponent(fileName)}`,
      {
        body: bundle.data as unknown as BodyInit,
        headers: {
          "Content-Type": bundle.contentType || "application/octet-stream",
          Accept: "application/vnd.github+json",
        },
      },
    );
    if (response.status >= 400) {
      const detail = await GitHubReleaseStorage.errorDetail(response);
      if (response.status === 409 || response.status === 422) {
        throw new StorageConflictError(`GitHub refused the upload: ${detail}`);
      }
      throw new StorageError(`GitHub upload failed: ${detail}`);
    }
    const asset = (await response.json()) as Record<string, unknown>;
    const downloadUrl =
      (typeof asset.browser_download_url === "string" && asset.browser_download_url) ||
      `https://github.com/${this.owner}/${this.repo}/releases/download/${bundle.tag}/${fileName}`;
    return {
      backend: this.name,
      downloadUrl,
      storagePath: `${bundle.tag}/${fileName}`,
      sizeBytes: bundle.data.byteLength,
      sha256: digest,
      releaseTag: bundle.tag,
    };
  }

  async uploadMirror(bundle: MirrorBundle): Promise<StoredInstaller> {
    const stored = await this.upload(bundle);
    const sums = buildSha256sums(sanitizeFileName(bundle.fileName), stored.sha256);
    await this.upload({
      ...bundle,
      fileName: "SHA256SUMS",
      data: sums,
      contentType: "text/plain; charset=utf-8",
    });
    const metadata = buildMetadata(bundle, stored.sha256);
    await this.upload({
      ...bundle,
      fileName: "metadata.json",
      data: metadata,
      contentType: "application/json",
    });
    return stored;
  }

  async delete(storagePath: string): Promise<boolean> {
    const index = storagePath.indexOf("/");
    if (index < 0) {
      throw new StorageError("storage_path must look like '<tag>/<file name>'.");
    }
    const tag = storagePath.slice(0, index);
    const fileName = storagePath.slice(index + 1);
    const release = await this.getRelease(tag);
    if (release === null) return false;
    const assets = Array.isArray(release.assets) ? release.assets : [];
    for (const rawAsset of assets) {
      if (!rawAsset || typeof rawAsset !== "object") continue;
      const asset = rawAsset as Record<string, unknown>;
      if (asset.name === fileName) {
        await this.deleteAsset(asset);
        return true;
      }
    }
    return false;
  }
}

export interface InstallerStorage {
  name: string;
  uploadMirror(bundle: MirrorBundle): Promise<StoredInstaller>;
  delete(storagePath: string): Promise<boolean>;
}

export function getInstallerStorage(env: Env, backend?: string | null): InstallerStorage {
  const name = (backend || env.INSTALLER_STORAGE_BACKEND || "github").trim().toLowerCase();
  if (name === "github") {
    const parsed = parseMirrorRepo(env.INSTALLER_MIRROR_REPO);
    if (!parsed) {
      throw new StorageError(
        "INSTALLER_MIRROR_REPO must be set to 'owner/repo' before mirroring installers.",
      );
    }
    return new GitHubReleaseStorage({
      owner: parsed[0],
      repo: parsed[1],
      token: env.GITHUB_TOKEN || null,
      apiUrl: env.GITHUB_API_URL || "https://api.github.com",
      uploadsUrl: env.GITHUB_UPLOADS_URL || "https://uploads.github.com",
      timeoutSeconds: numberEnv(env.GITHUB_TIMEOUT_SECONDS, 300),
    });
  }
  throw new StorageError(`Unsupported installer storage backend: ${name}`);
}

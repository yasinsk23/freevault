/** Retry-aware GitHub REST client ported from integrations/github.py. */

import type { Env } from "../env";
import { numberEnv } from "../env";
import { parseGithubDate } from "./time";
import { sleep } from "./utils";

export class GitHubError extends Error {}
export class GitHubRateLimitError extends GitHubError {}

export interface GitHubOptions {
  token?: string | null;
  timeoutSeconds?: number;
  apiUrl?: string;
  uploadsUrl?: string;
}

export class GitHubClient {
  token: string | null;
  timeoutSeconds: number;
  apiUrl: string;
  uploadsUrl: string;
  private fetchFn: typeof fetch;

  constructor(options: GitHubOptions = {}, fetchFn: typeof fetch = (input, init) => fetch(input, init)) {
    this.token = options.token ?? null;
    this.timeoutSeconds = options.timeoutSeconds ?? 300;
    this.apiUrl = (options.apiUrl || "https://api.github.com").replace(/\/$/, "");
    this.uploadsUrl = (options.uploadsUrl || "https://uploads.github.com").replace(/\/$/, "");
    this.fetchFn = fetchFn;
  }

  static fromEnv(env: Env, fetchFn: typeof fetch = (input, init) => fetch(input, init)): GitHubClient {
    return new GitHubClient(
      {
        token: env.GITHUB_TOKEN || null,
        timeoutSeconds: numberEnv(env.GITHUB_TIMEOUT_SECONDS, 300),
        apiUrl: env.GITHUB_API_URL || "https://api.github.com",
        uploadsUrl: env.GITHUB_UPLOADS_URL || "https://uploads.github.com",
      },
      fetchFn,
    );
  }

  private headers(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "FreeVault-Discovery/1.0",
    };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    return headers;
  }

  async get(path: string, params?: Record<string, string | number>): Promise<unknown> {
    let url = `${this.apiUrl}${path}`;
    if (params) {
      const search = new URLSearchParams();
      for (const [key, value] of Object.entries(params)) search.set(key, String(value));
      const query = search.toString();
      if (query) url += `?${query}`;
    }
    let lastError: Error | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      let response: Response;
      try {
        response = await this.fetchFn(url, {
          method: "GET",
          headers: this.headers(),
          redirect: "follow",
          signal: AbortSignal.timeout(this.timeoutSeconds * 1000),
        });
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        lastError = new GitHubError(`GitHub could not be reached: ${detail}`);
        if (attempt < 2) {
          await sleep(1500 * (attempt + 1));
          continue;
        }
        throw lastError;
      }

      if (response.status === 404) return null;
      if (response.status === 403 || response.status === 429) {
        const remaining = response.headers.get("x-ratelimit-remaining");
        const reset = response.headers.get("x-ratelimit-reset");
        let message = "GitHub API rate limit reached";
        if (remaining === "0" || response.status === 429) {
          if (reset) message += ` (resets at epoch ${reset})`;
          throw new GitHubRateLimitError(message);
        }
        throw new GitHubError(`GitHub denied the request (${response.status}).`);
      }
      if (response.status >= 500) {
        lastError = new GitHubError(`GitHub returned ${response.status}.`);
        if (attempt < 2) {
          await sleep(1500 * (attempt + 1));
          continue;
        }
        throw lastError;
      }
      if (response.status >= 400) {
        throw new GitHubError(`GitHub request failed (${response.status}).`);
      }
      return response.json();
    }
    throw new GitHubError(lastError ? lastError.message : "Unknown GitHub error");
  }

  async searchRepositories(
    query: string,
    options: { perPage?: number; sort?: string; page?: number } = {},
  ): Promise<Record<string, unknown>[]> {
    const perPage = Math.max(1, Math.min(options.perPage ?? 10, 30));
    const page = Math.max(1, Math.min(options.page ?? 1, 100));
    const payload = (await this.get("/search/repositories", {
      q: query,
      per_page: perPage,
      page,
      sort: options.sort ?? "stars",
      order: "desc",
    })) as { items?: Record<string, unknown>[] } | null;
    if (!payload) return [];
    return payload.items || [];
  }

  async getLatestRelease(
    owner: string,
    name: string,
  ): Promise<Record<string, unknown> | null> {
    const payload = (await this.get(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/releases/latest`,
    )) as Record<string, unknown> | null;
    if (!payload) return null;
    return GitHubClient.normalizeRelease(payload);
  }

  static normalizeRelease(payload: Record<string, unknown>): Record<string, unknown> {
    const published = parseGithubDate(payload.published_at);
    const body = typeof payload.body === "string" ? payload.body : "";
    const assets = Array.isArray(payload.assets) ? payload.assets : [];
    return {
      version: payload.tag_name || payload.name || null,
      name: payload.name ?? null,
      url: payload.html_url ?? null,
      published_at: published ? published.toISOString() : null,
      notes: body.slice(0, 4000) || null,
      draft: Boolean(payload.draft),
      prerelease: Boolean(payload.prerelease),
      assets: assets
        .filter((asset): asset is Record<string, unknown> => Boolean(asset && typeof asset === "object"))
        .filter((asset) => asset.name)
        .map((asset) => ({
          name: asset.name,
          size: asset.size,
          content_type: asset.content_type,
          digest: asset.digest,
          download_url: asset.browser_download_url,
        })),
    };
  }

  async getReleases(
    owner: string,
    name: string,
    options: { perPage?: number } = {},
  ): Promise<Record<string, unknown>[]> {
    const perPage = Math.max(1, Math.min(options.perPage ?? 15, 30));
    const payload = (await this.get(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/releases`,
      { per_page: perPage },
    )) as Record<string, unknown>[] | null;
    if (!payload) return [];
    return payload.map((item) => GitHubClient.normalizeRelease(item));
  }

  async getRepository(
    owner: string,
    name: string,
  ): Promise<Record<string, unknown> | null> {
    return (await this.get(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`,
    )) as Record<string, unknown> | null;
  }

  async getReadmeText(owner: string, name: string): Promise<string | null> {
    const payload = (await this.get(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/readme`,
    )) as { content?: string } | null;
    if (!payload || !payload.content) return null;
    try {
      const binary = atob(payload.content.replace(/\s/g, ""));
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
      }
      const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
      return text.slice(0, 20000);
    } catch {
      return null;
    }
  }
}

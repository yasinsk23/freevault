/** Official-link health checks used by the health audit job. */

export interface LinkCheckResult {
  url: string;
  ok: boolean;
  status_code: number | null;
  error: string | null;
  /** True when the check never reached the site because the Worker ran out of subrequests. */
  retryable?: boolean;
}

/** Cloudflare reports this when an invocation exceeds its subrequest allowance. */
export function isSubrequestLimitError(message: string | null | undefined): boolean {
  return Boolean(message && /too many subrequests/i.test(message));
}

async function checkLink(url: string, timeoutMs: number): Promise<LinkCheckResult> {
  let protocol = "";
  try {
    protocol = new URL(url).protocol;
  } catch {
    return { url, ok: false, status_code: null, error: "Unsupported URL scheme" };
  }
  if (protocol !== "http:" && protocol !== "https:") {
    return { url, ok: false, status_code: null, error: "Unsupported URL scheme" };
  }
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "FreeVault-LinkMonitor/1.0" },
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
    });
    return {
      url,
      ok: response.status < 400,
      status_code: response.status,
      error: response.status < 400 ? null : `HTTP ${response.status}`,
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    const shortened = detail.slice(0, 300);
    return {
      url,
      ok: false,
      status_code: null,
      error: shortened,
      retryable: isSubrequestLimitError(shortened),
    };
  }
}

export async function checkLinks(
  urls: string[],
  options: { timeoutSeconds?: number; concurrency?: number } = {},
): Promise<Map<string, LinkCheckResult>> {
  const results = new Map<string, LinkCheckResult>();
  const unique = [...new Set(urls.filter(Boolean))];
  if (!unique.length) return results;
  const timeoutMs = (options.timeoutSeconds ?? 8) * 1000;
  const concurrency = options.concurrency ?? 6;
  let cursor = 0;
  async function worker(): Promise<void> {
    while (cursor < unique.length) {
      const index = cursor;
      cursor += 1;
      const url = unique[index];
      results.set(url, await checkLink(url, timeoutMs));
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, unique.length) }, () => worker()),
  );
  return results;
}

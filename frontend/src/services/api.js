const API_ROOT = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function buildQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "" || value === false) return;
    if (Array.isArray(value)) {
      value.forEach((item) => search.append(key, item));
    } else {
      search.set(key, String(value));
    }
  });
  const query = search.toString();
  return query ? `?${query}` : "";
}

const REQUEST_TIMEOUT_MS = 15000;
const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);
const RETRY_DELAY_MS = 700;

function abortError() {
  const error = new Error("The request was aborted.");
  error.name = "AbortError";
  return error;
}

function waitForRetry(delay, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, delay);
    function onAbort() {
      clearTimeout(timer);
      reject(abortError());
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function attemptRequest(path, { signal, method, body, headers, timeoutMs }) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }

  let response;
  try {
    response = await fetch(`${API_ROOT}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    if (signal?.aborted) throw abortError();
    if (error.name === "AbortError" && !timedOut) throw error;
    if (timedOut) {
      throw new ApiError("The FreeVault server is taking too long to respond. Please try again shortly.", 0);
    }
    throw new ApiError("FreeVault could not reach the server. Check your connection and try again.", 0);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }

  let payload = null;
  const contentType = response.headers?.get?.("content-type") || "";
  if (contentType.includes("application/json")) {
    payload = await response.json().catch(() => null);
  }

  if (!response.ok) {
    let detail = payload?.detail;
    if (Array.isArray(detail)) {
      detail = detail.map((item) => item.msg).join(", ");
    }
    throw new ApiError(detail || `Request failed with status ${response.status}.`, response.status);
  }
  return payload;
}

async function request(path, { signal, method = "GET", body, token, timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  // Safe reads (and idempotent server cold-start wake-ups) get one retry so a
  // sleeping or briefly unavailable backend recovers without a manual reload.
  const maxAttempts = method === "GET" ? 2 : 1;
  let lastError;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      return await attemptRequest(path, { signal, method, body, headers, timeoutMs });
    } catch (error) {
      lastError = error;
      const retryable =
        error.name !== "AbortError" &&
        (error.status === 0 || RETRYABLE_STATUSES.has(error.status));
      if (!retryable || attempt === maxAttempts - 1) throw error;
      await waitForRetry(RETRY_DELAY_MS, signal);
    }
  }
  throw lastError;
}

export function getApiHealth(signal) {
  return request("/api/health", { signal });
}

export function installerDownloadUrl(path) {
  if (!path || !path.startsWith("/api/installers/")) return null;
  return `${API_ROOT}${path}`;
}

export function getApps(params = {}, signal) {
  return request(`/api/apps${buildQuery(params)}`, { signal });
}

export function getSearch(params = {}, signal) {
  return request(`/api/apps/search${buildQuery(params)}`, { signal }).then((data) => ({
    ...data,
    items: data.results,
  }));
}

export function getApp(slug, signal) {
  return request(`/api/apps/${encodeURIComponent(slug)}`, { signal });
}

export function getFeatured(limit = 6, signal) {
  return request(`/api/apps/featured?limit=${limit}`, { signal });
}

export function getRecent(limit = 8, signal) {
  return request(`/api/apps/recent?limit=${limit}`, { signal });
}

export function getUpdated(limit = 8, signal) {
  return request(`/api/apps/updated?limit=${limit}`, { signal });
}

export function getCategories(signal) {
  return request("/api/categories", { signal });
}

export function getFilters(signal) {
  return request("/api/filters", { signal });
}

export function getLicenses(signal) {
  return request("/api/licenses", { signal });
}

export function getReleases(slug, signal) {
  return request(`/api/apps/${encodeURIComponent(slug)}/releases`, { signal });
}

export function suggestApp(payload) {
  return request("/api/suggestions", { method: "POST", body: payload });
}

export function getSuggestionReceipt(id, signal) {
  return request(`/api/suggestions/${encodeURIComponent(id)}`, { signal });
}

export function getReleasesFeed(params = {}, signal) {
  return request(`/api/releases${buildQuery(params)}`, { signal });
}

export function getAlternatives(signal) {
  return request("/api/alternatives", { signal });
}

export function getCompare(slugs, signal) {
  const value = Array.isArray(slugs) ? slugs.join(",") : slugs;
  return request(`/api/compare${buildQuery({ slugs: value })}`, { signal });
}

export function getComments(slug, signal) {
  return request(`/api/apps/${encodeURIComponent(slug)}/comments`, { signal });
}

export function postComment(slug, payload) {
  return request(`/api/apps/${encodeURIComponent(slug)}/comments`, {
    method: "POST",
    body: payload,
  });
}

export function getRatings(slug, clientId, signal) {
  return request(`/api/apps/${encodeURIComponent(slug)}/ratings${buildQuery({ client_id: clientId })}`, {
    signal,
  });
}

export function postRating(slug, payload) {
  return request(`/api/apps/${encodeURIComponent(slug)}/ratings`, {
    method: "POST",
    body: payload,
  });
}

// Administrative operations. The token is supplied by the admin console and
// is never bundled into the frontend or stored anywhere except sessionStorage.
export function adminGetStats(token, signal) {
  return request("/api/admin/stats", { token, signal });
}

export function adminGetJobs(token, signal, limit = 25) {
  return request(`/api/admin/jobs?limit=${limit}`, { token, signal });
}

export function adminGetQuarantine(token, signal, status = "quarantined") {
  return request(`/api/admin/quarantine?review_status=${status}`, { token, signal });
}

export function adminGetAuditLogs(token, signal, limit = 30) {
  return request(`/api/admin/audit-logs?limit=${limit}`, { token, signal });
}

export function adminDiscover(token, payload) {
  return request("/api/admin/discover", { method: "POST", token, body: payload });
}

export function adminRefreshReleases(token, payload) {
  return request("/api/admin/refresh-releases", { method: "POST", token, body: payload });
}

export function adminAudit(token, payload) {
  return request("/api/admin/audit", { method: "POST", token, body: payload });
}

export function adminGetSuggestions(token, signal, limit = 100) {
  return request(`/api/admin/suggestions?limit=${limit}`, { token, signal });
}

export function adminGetComments(token, signal, visibility = "all", limit = 100) {
  return request(
    `/api/admin/comments?visibility=${visibility}&limit=${limit}`,
    { token, signal },
  );
}

export function adminModerateComment(token, commentId, hidden) {
  return request(`/api/admin/comments/${commentId}/moderate`, {
    method: "POST",
    token,
    body: { hidden },
  });
}

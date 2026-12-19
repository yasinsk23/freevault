/** Shared string, URL, slug and hashing helpers. */

export function slugify(value: string): string {
  const ascii = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x00-\x7f]/g, "");
  const slug = ascii
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug.replace(/-{2,}/g, "-") || "application";
}

export function truncate(value: string, length = 300): string {
  const cleaned = value.trim();
  if (cleaned.length <= length) return cleaned;
  return `${cleaned.slice(0, length - 1).trimEnd()}\u2026`;
}

export function parseGithubUrl(value: string): [string, string] | null {
  let parsed: URL;
  try {
    parsed = new URL(value.trim());
  } catch {
    return null;
  }
  const host = (parsed.hostname || "").toLowerCase();
  if (host !== "github.com" && host !== "www.github.com") return null;
  const segments = parsed.pathname.split("/").filter(Boolean);
  if (segments.length < 2) return null;
  const owner = segments[0];
  const name = segments[1].replace(/\.git$/, "");
  return [owner, name];
}

export function canonicalizeRepositoryUrl(value: string): string {
  let cleaned = value.trim();
  if (cleaned.endsWith(".git")) cleaned = cleaned.slice(0, -4);
  cleaned = cleaned.replace(/\/+$/, "");
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return cleaned;
  }
  const host = (parsed.hostname || "").toLowerCase();
  if (host === "github.com" || host === "www.github.com") {
    const path = parsed.pathname.replace(/^\/+|\/+$/g, "").toLowerCase();
    return `https://github.com/${path}`;
  }
  if (host === "gitlab.com" || host === "www.gitlab.com") {
    const path = parsed.pathname.replace(/^\/+|\/+$/g, "").toLowerCase();
    return `https://gitlab.com/${path}`;
  }
  return cleaned;
}

export function bytesToHex(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let output = "";
  for (const byte of view) output += byte.toString(16).padStart(2, "0");
  return output;
}

export async function sha256Hex(data: string | ArrayBuffer | Uint8Array): Promise<string> {
  const bytes =
    typeof data === "string" ? new TextEncoder().encode(data) : data instanceof Uint8Array ? data : new Uint8Array(data);
  const digest = await crypto.subtle.digest("SHA-256", bytes as unknown as BufferSource);
  return bytesToHex(digest);
}

export async function constantTimeEqual(left: string, right: string): Promise<boolean> {
  // Hash both values first so even their lengths cannot leak through timing.
  const [a, b] = await Promise.all([sha256Hex(left), sha256Hex(right)]);
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return diff === 0;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function jsonArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item));
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
  } catch {
    return [];
  }
}

export function normalizeTagText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function safeJsonStringify(value: unknown): string {
  return JSON.stringify(value);
}

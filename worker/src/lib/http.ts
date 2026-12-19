/** HTTP helpers: validation, auth, rate limiting and response headers. */

import type { Context } from "hono";
import type { Env } from "../env";
import { boolEnv, getAdminToken } from "../env";
import { ApiError } from "./errors";
import { constantTimeEqual } from "./utils";

export function clientIp(request: Request): string {
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "127.0.0.1"
  );
}

export function queryInt(
  c: Context,
  name: string,
  options: { default: number; min?: number; max?: number },
): number {
  const raw = c.req.query(name);
  if (raw === undefined || raw === "") return options.default;
  if (!/^-?\d+$/.test(raw)) {
    throw new ApiError(422, `Query parameter '${name}' must be an integer.`);
  }
  const value = Number(raw);
  if (options.min !== undefined && value < options.min) {
    throw new ApiError(422, `Query parameter '${name}' must be at least ${options.min}.`);
  }
  if (options.max !== undefined && value > options.max) {
    throw new ApiError(422, `Query parameter '${name}' must be at most ${options.max}.`);
  }
  return value;
}

export function queryString(
  c: Context,
  name: string,
  options: { default?: string; maxLength?: number } = {},
): string {
  const raw = c.req.query(name);
  if (raw === undefined) return options.default ?? "";
  if (options.maxLength !== undefined && raw.length > options.maxLength) {
    throw new ApiError(422, `Query parameter '${name}' is too long.`);
  }
  return raw;
}

export function queryOptional(
  c: Context,
  name: string,
  maxLength?: number,
): string | null {
  const raw = c.req.query(name);
  if (raw === undefined || raw === "") return null;
  if (maxLength !== undefined && raw.length > maxLength) {
    throw new ApiError(422, `Query parameter '${name}' is too long.`);
  }
  return raw;
}

export async function bodyObject(c: Context): Promise<Record<string, unknown>> {
  let parsed: unknown;
  try {
    parsed = await c.req.json();
  } catch {
    throw new ApiError(422, "Request body must be valid JSON.");
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new ApiError(422, "Request body must be a JSON object.");
  }
  return parsed as Record<string, unknown>;
}

export function optionalBodyObject(
  c: Context,
): Promise<Record<string, unknown> | null> {
  const text = c.req.header("content-length");
  return c.req
    .text()
    .then((raw) => {
      if (!raw || !raw.trim()) return null;
      try {
        const parsed = JSON.parse(raw);
        if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw new ApiError(422, "Request body must be a JSON object.");
        }
        return parsed as Record<string, unknown>;
      } catch (error) {
        if (error instanceof ApiError) throw error;
        throw new ApiError(422, "Request body must be valid JSON.");
      }
    })
    .catch((error) => {
      if (error instanceof ApiError) throw error;
      throw new ApiError(422, "Request body must be valid JSON.");
    });
}

function typeLabel(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

export function readString(
  body: Record<string, unknown>,
  field: string,
  options: {
    required?: boolean;
    nullable?: boolean;
    minLength?: number;
    maxLength?: number;
    pattern?: RegExp;
    allowEmpty?: boolean;
  } = {},
): string | null | undefined {
  const present = Object.prototype.hasOwnProperty.call(body, field);
  if (!present) {
    if (options.required) throw new ApiError(422, `Field '${field}' is required.`);
    return undefined;
  }
  const value = body[field];
  if (value === null) {
    if (options.nullable) return null;
    throw new ApiError(422, `Field '${field}' must be a string, not null.`);
  }
  if (typeof value !== "string") {
    throw new ApiError(422, `Field '${field}' must be a string, not ${typeLabel(value)}.`);
  }
  if (options.required && value === "" && options.allowEmpty !== true) {
    // min_length rules handle the empty string below; a missing value is handled above.
  }
  if (options.minLength !== undefined && value.length < options.minLength) {
    throw new ApiError(
      422,
      `Field '${field}' must be at least ${options.minLength} characters long.`,
    );
  }
  if (options.maxLength !== undefined && value.length > options.maxLength) {
    throw new ApiError(
      422,
      `Field '${field}' must be at most ${options.maxLength} characters long.`,
    );
  }
  if (options.pattern && !options.pattern.test(value)) {
    throw new ApiError(422, `Field '${field}' has an invalid format.`);
  }
  return value;
}

export function readInt(
  body: Record<string, unknown>,
  field: string,
  options: { required?: boolean; nullable?: boolean; min?: number; max?: number } = {},
): number | null | undefined {
  const present = Object.prototype.hasOwnProperty.call(body, field);
  if (!present) {
    if (options.required) throw new ApiError(422, `Field '${field}' is required.`);
    return undefined;
  }
  let value = body[field];
  if (value === null) {
    if (options.nullable) return null;
    throw new ApiError(422, `Field '${field}' must be an integer, not null.`);
  }
  if (typeof value === "string" && /^-?\d+$/.test(value)) value = Number(value);
  if (typeof value === "number" && !Number.isInteger(value)) {
    throw new ApiError(422, `Field '${field}' must be a valid integer.`);
  }
  if (typeof value !== "number") {
    throw new ApiError(422, `Field '${field}' must be a valid integer.`);
  }
  if (options.min !== undefined && value < options.min) {
    throw new ApiError(422, `Field '${field}' must be at least ${options.min}.`);
  }
  if (options.max !== undefined && value > options.max) {
    throw new ApiError(422, `Field '${field}' must be at most ${options.max}.`);
  }
  return value;
}

export function readBool(
  body: Record<string, unknown>,
  field: string,
  options: { required?: boolean; default?: boolean } = {},
): boolean | undefined {
  const present = Object.prototype.hasOwnProperty.call(body, field);
  if (!present) {
    if (options.required) throw new ApiError(422, `Field '${field}' is required.`);
    return options.default;
  }
  const value = body[field];
  if (typeof value === "boolean") return value;
  if (value === 0 || value === 1) return Boolean(value);
  if (typeof value === "string") {
    const lowered = value.trim().toLowerCase();
    if (["true", "1", "yes", "on"].includes(lowered)) return true;
    if (["false", "0", "no", "off"].includes(lowered)) return false;
  }
  throw new ApiError(422, `Field '${field}' must be a valid boolean.`);
}

export function readStringArray(
  body: Record<string, unknown>,
  field: string,
  options: { required?: boolean; nullable?: boolean; minItems?: number; maxItems?: number } = {},
): string[] | null | undefined {
  const present = Object.prototype.hasOwnProperty.call(body, field);
  if (!present) {
    if (options.required) throw new ApiError(422, `Field '${field}' is required.`);
    return undefined;
  }
  const value = body[field];
  if (value === null) {
    if (options.nullable) return null;
    throw new ApiError(422, `Field '${field}' must be a list of strings.`);
  }
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new ApiError(422, `Field '${field}' must be a list of strings.`);
  }
  if (options.minItems !== undefined && value.length < options.minItems) {
    throw new ApiError(422, `Field '${field}' must contain at least ${options.minItems} item(s).`);
  }
  if (options.maxItems !== undefined && value.length > options.maxItems) {
    throw new ApiError(422, `Field '${field}' must contain at most ${options.maxItems} item(s).`);
  }
  return value as string[];
}

export async function enforceRateLimit(
  request: Request,
  env: Env,
  spec: { bucket: string; limit: number; windowSeconds: number; message: string },
  options: { withRetryPayload?: boolean } = {},
): Promise<void> {
  if (!boolEnv(env.RATE_LIMIT_ENABLED, true)) return;
  const key = `${spec.bucket}:${clientIp(request)}`;
  const nowSeconds = Math.floor(Date.now() / 1000);
  const windowStart = nowSeconds - (nowSeconds % spec.windowSeconds);
  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (bucket_key, window_start, count) VALUES (?, ?, 1)
     ON CONFLICT(bucket_key) DO UPDATE SET
       count = CASE WHEN rate_limits.window_start = excluded.window_start THEN rate_limits.count + 1 ELSE 1 END,
       window_start = excluded.window_start
     RETURNING count, window_start`,
  )
    .bind(key, windowStart)
    .first<{ count: number; window_start: number }>();
  const count = Number(row?.count ?? 1);
  if (count > spec.limit) {
    const retryAfter = Math.max(1, windowStart + spec.windowSeconds - nowSeconds);
    throw new ApiError(429, spec.message, { "Retry-After": String(retryAfter) }, options.withRetryPayload ? { retry_after: retryAfter } : {});
  }
}

export async function requireAdmin(env: Env, request: Request): Promise<void> {
  const header = request.headers.get("authorization");
  if (!header) {
    throw new ApiError(401, "Administrator authentication is required.", {
      "WWW-Authenticate": "Bearer",
    });
  }
  const match = /^(\S+)\s+(.+)$/.exec(header.trim());
  if (!match || match[1].toLowerCase() !== "bearer") {
    throw new ApiError(401, "Administrator authentication is required.", {
      "WWW-Authenticate": "Bearer",
    });
  }
  const configured = getAdminToken(env);
  if (!configured) {
    throw new ApiError(503, "Administrator authentication is not configured.");
  }
  if (!(await constantTimeEqual(match[2].trim(), configured))) {
    throw new ApiError(401, "Invalid administrator credentials.", {
      "WWW-Authenticate": "Bearer",
    });
  }
}

export function getAllowedOrigins(env: Env): Set<string> {
  const origins = new Set<string>();
  for (const part of (env.ALLOWED_ORIGINS || "").split(",")) {
    const trimmed = part.trim();
    if (trimmed) origins.add(trimmed);
  }
  if (env.FRONTEND_ORIGIN) origins.add(env.FRONTEND_ORIGIN.trim());
  for (const tauri of ["http://tauri.localhost", "https://tauri.localhost", "tauri://localhost"]) {
    origins.add(tauri);
  }
  return origins;
}

export function isAllowedOrigin(env: Env, origin: string | null): boolean {
  if (!origin) return false;
  if (getAllowedOrigins(env).has(origin)) return true;
  const regex = env.ALLOWED_ORIGIN_REGEX;
  if (!regex) return false;
  try {
    return new RegExp(regex).test(origin);
  } catch {
    return false;
  }
}

export interface Env {
  DB: D1Database;
  ADMIN_API_TOKEN?: string;
  GITHUB_TOKEN?: string;
  ENVIRONMENT?: string;
  APP_VERSION?: string;
  FRONTEND_ORIGIN?: string;
  ALLOWED_ORIGINS?: string;
  ALLOWED_ORIGIN_REGEX?: string;
  GITHUB_API_URL?: string;
  GITHUB_UPLOADS_URL?: string;
  GITHUB_TIMEOUT_SECONDS?: string;
  INSTALLER_STORAGE_BACKEND?: string;
  INSTALLER_MIRROR_REPO?: string;
  INSTALLER_MAX_DOWNLOAD_BYTES?: string;
  INSTALLER_DOWNLOAD_TIMEOUT_SECONDS?: string;
  INSTALLER_VERIFICATION_TTL_HOURS?: string;
  RATE_LIMIT_ENABLED?: string;
  SCHEDULER_ENABLED?: string;
  SCHEDULER_DISCOVERY_PER_QUERY?: string;
  SCHEDULER_RELEASE_LIMIT?: string;
  SCHEDULER_HEALTH_LIMIT?: string;
}

export const DEV_ADMIN_TOKEN = "freevault-local-admin";

export function isProduction(env: Env): boolean {
  return (env.ENVIRONMENT || "development").toLowerCase() === "production";
}

/**
 * In production ADMIN_API_TOKEN must be supplied as a Worker secret. Outside
 * production the documented local default is used so `wrangler dev` works
 * without extra setup.
 */
export function getAdminToken(env: Env): string {
  const configured = (env.ADMIN_API_TOKEN || "").trim();
  if (isProduction(env)) {
    // Production must never accept the documented local development token.
    if (!configured || configured === DEV_ADMIN_TOKEN) return "";
    return configured;
  }
  return configured || DEV_ADMIN_TOKEN;
}

export function numberEnv(value: string | undefined, fallback: number): number {
  if (value === undefined || value === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function boolEnv(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

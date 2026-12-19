/** Installer policy helpers ported from services/installers.py. */

import type { HydratedApp, InstallerRow } from "./types";
import { ALLOWED_SPDX } from "./verification";

const PLATFORMS = new Set(["windows", "macos", "linux", "android"]);
const ARCHITECTURES = new Set(["x64", "x86", "arm64", "armv7", "universal"]);
const STATUSES = new Set(["pending", "available", "unavailable", "yanked"]);
const STORAGE_BACKENDS = new Set(["official", "github", "r2"]);

const PLATFORM_ALIASES: Record<string, string> = {
  win: "windows",
  win32: "windows",
  win64: "windows",
  osx: "macos",
  mac: "macos",
  darwin: "macos",
};

const ARCHITECTURE_ALIASES: Record<string, string> = {
  amd64: "x64",
  x86_64: "x64",
  x64: "x64",
  "64-bit": "x64",
  i386: "x86",
  i686: "x86",
  "386": "x86",
  x86: "x86",
  "32-bit": "x86",
  aarch64: "arm64",
  arm64: "arm64",
  armv8: "arm64",
  armv7: "armv7",
  armhf: "armv7",
  all: "universal",
  any: "universal",
  universal: "universal",
};

const SHA256_RE = /^[a-f0-9]{64}$/;

export class InstallerValidationError extends Error {}

export function normalizePlatform(raw: string): string {
  const value = (raw || "").trim().toLowerCase();
  const resolved = PLATFORM_ALIASES[value] ?? value;
  if (!PLATFORMS.has(resolved)) {
    throw new InstallerValidationError(
      `Unsupported platform '${raw}'. Use one of: ${[...PLATFORMS].sort().join(", ")}.`,
    );
  }
  return resolved;
}

export function normalizeArchitecture(raw: string): string {
  const value = (raw || "").trim().toLowerCase();
  const resolved = ARCHITECTURE_ALIASES[value] ?? value;
  if (!ARCHITECTURES.has(resolved)) {
    throw new InstallerValidationError(
      `Unsupported architecture '${raw}'. Use one of: ${[...ARCHITECTURES].sort().join(", ")}.`,
    );
  }
  return resolved;
}

export function normalizeSha256(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  const value = raw.trim().toLowerCase();
  if (!value) return null;
  if (!SHA256_RE.test(value)) {
    throw new InstallerValidationError("sha256 must be 64 hexadecimal characters.");
  }
  return value;
}

export function normalizeStatus(raw: string): string {
  const value = (raw || "").trim().toLowerCase();
  if (!STATUSES.has(value)) {
    throw new InstallerValidationError(
      `Unsupported status '${raw}'. Use one of: ${[...STATUSES].sort().join(", ")}.`,
    );
  }
  return value;
}

export function normalizeStorage(raw: string | null | undefined): string {
  const value = (raw || "official").trim().toLowerCase();
  if (!STORAGE_BACKENDS.has(value)) {
    throw new InstallerValidationError(
      `Unsupported storage backend '${raw}'. Use one of: ${[...STORAGE_BACKENDS].sort().join(", ")}.`,
    );
  }
  return value;
}

export function resolveLicensePolicy(spdxId: string | null | undefined): [string, string] {
  if (spdxId && ALLOWED_SPDX.has(spdxId)) {
    return ["mirror-allowed", "OSI-approved license permits verbatim redistribution."];
  }
  return [
    "official-only",
    "License is not on the redistribution allowlist; link to the publisher.",
  ];
}

export function isPublic(asset: InstallerRow): boolean {
  return Boolean(
    asset.status === "available" &&
      asset.redistribution_approved &&
      asset.license_policy === "mirror-allowed" &&
      asset.mirror_url &&
      asset.sha256,
  );
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

export function publicInstallers(app: HydratedApp): InstallerRow[] {
  return app.installers
    .filter(isPublic)
    .sort((left, right) => {
      return (
        compareText(left.platform, right.platform) ||
        compareText(left.architecture, right.architecture) ||
        compareText(left.version, right.version)
      );
    });
}

export function findBuild(
  app: HydratedApp,
  platform: string,
  architecture: string,
  version: string,
): InstallerRow | null {
  return (
    app.installers.find(
      (asset) =>
        asset.platform === platform &&
        asset.architecture === architecture &&
        asset.version === version,
    ) ?? null
  );
}

export function validateInstallerUrl(
  value: string | null | undefined,
  field: string,
): string | null {
  if (value === null || value === undefined) return null;
  const cleaned = value.trim();
  if (!cleaned) return null;
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new InstallerValidationError(`${field} must be an absolute http(s) URL.`);
  }
  if (!["https:", "http:"].includes(parsed.protocol) || !parsed.hostname) {
    throw new InstallerValidationError(`${field} must be an absolute http(s) URL.`);
  }
  if (field === "mirror_url" && parsed.protocol !== "https:") {
    throw new InstallerValidationError("mirror_url must use HTTPS.");
  }
  return cleaned;
}

export function ensureSafeToPublish(asset: {
  mirror_url: string | null;
  sha256: string | null;
  redistribution_approved: boolean;
  license_policy: string;
}): void {
  if (asset.mirror_url && !asset.sha256) {
    throw new InstallerValidationError(
      "A mirrored installer requires a SHA-256 digest before it can be stored.",
    );
  }
  if (asset.redistribution_approved) {
    if (asset.license_policy !== "mirror-allowed") {
      throw new InstallerValidationError(
        "Redistribution is not allowed for this project's license.",
      );
    }
    if (!asset.mirror_url) {
      throw new InstallerValidationError("Approved redistribution requires a mirror_url.");
    }
    if (!asset.sha256) {
      throw new InstallerValidationError("Approved redistribution requires a SHA-256 digest.");
    }
  }
}

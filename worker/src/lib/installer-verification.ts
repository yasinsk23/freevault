/** On-demand integrity checks for mirrored installers. */

import type { Env } from "../env";
import { numberEnv } from "../env";
import { Sha256 } from "./sha256";
import { parseDateMs, nowSql, naiveIso } from "./time";
import type { InstallerRow } from "./types";

export interface VerificationResult {
  ok: boolean;
  sha256: string | null;
  size_bytes: number | null;
  message: string;
  integrity: boolean;
  verified_at: string | null;
}

export function needsVerification(
  asset: InstallerRow,
  env: Env,
  now: Date = new Date(),
): boolean {
  if (!asset.mirror_url || !asset.sha256) return false;
  const checked = parseDateMs(asset.verified_at);
  if (checked === null) return true;
  const ttlHours = numberEnv(env.INSTALLER_VERIFICATION_TTL_HOURS, 168);
  return now.getTime() - checked >= ttlHours * 3600 * 1000;
}

export async function verifyInstaller(
  asset: InstallerRow,
  env: Env,
): Promise<VerificationResult> {
  if (!asset.mirror_url) {
    return {
      ok: false,
      sha256: null,
      size_bytes: null,
      message: "Installer has no mirror URL.",
      integrity: true,
      verified_at: null,
    };
  }
  const expected = (asset.sha256 || "").trim().toLowerCase();
  if (!expected) {
    return {
      ok: false,
      sha256: null,
      size_bytes: null,
      message: "Installer has no approved SHA-256 digest.",
      integrity: true,
      verified_at: null,
    };
  }

  const limit = numberEnv(env.INSTALLER_MAX_DOWNLOAD_BYTES, 300 * 1024 * 1024);
  const timeoutSeconds = numberEnv(env.INSTALLER_DOWNLOAD_TIMEOUT_SECONDS, 300);
  const hasher = new Sha256();
  let total = 0;
  try {
    const response = await fetch(asset.mirror_url, {
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutSeconds * 1000),
    });
    if (response.status >= 400) {
      return {
        ok: false,
        sha256: null,
        size_bytes: null,
        message: `Mirror returned HTTP ${response.status}.`,
        integrity: false,
        verified_at: null,
      };
    }
    const declared = response.headers.get("content-length");
    if (declared && /^\d+$/.test(declared) && Number(declared) > limit) {
      return {
        ok: false,
        sha256: null,
        size_bytes: Number(declared),
        message: `Mirror is larger than the ${Math.floor(limit / (1024 * 1024))} MiB verification cap.`,
        integrity: true,
        verified_at: null,
      };
    }
    if (response.body) {
      const reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > limit) {
          await reader.cancel().catch(() => undefined);
          return {
            ok: false,
            sha256: null,
            size_bytes: total,
            message: `Mirror exceeded the ${Math.floor(limit / (1024 * 1024))} MiB verification cap.`,
            integrity: true,
            verified_at: null,
          };
        }
        hasher.update(value);
      }
    } else {
      const bytes = new Uint8Array(await response.arrayBuffer());
      total = bytes.byteLength;
      if (total > limit) {
        return {
          ok: false,
          sha256: null,
          size_bytes: total,
          message: `Mirror exceeded the ${Math.floor(limit / (1024 * 1024))} MiB verification cap.`,
          integrity: true,
          verified_at: null,
        };
      }
      hasher.update(bytes);
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message || error.name : String(error);
    return {
      ok: false,
      sha256: null,
      size_bytes: null,
      message: `Could not download the mirror: ${detail}`,
      integrity: false,
      verified_at: null,
    };
  }

  const actual = hasher.digestHex();
  if (total === 0) {
    return {
      ok: false,
      sha256: actual,
      size_bytes: total,
      message: "Mirror returned an empty file.",
      integrity: true,
      verified_at: null,
    };
  }
  if (asset.size_bytes !== null && total !== asset.size_bytes) {
    return {
      ok: false,
      sha256: actual,
      size_bytes: total,
      message: `Size changed: expected ${asset.size_bytes} bytes, mirror has ${total}.`,
      integrity: true,
      verified_at: null,
    };
  }
  if (actual !== expected) {
    return {
      ok: false,
      sha256: actual,
      size_bytes: total,
      message: "SHA-256 digest does not match the approved installer.",
      integrity: true,
      verified_at: null,
    };
  }
  return {
    ok: true,
    sha256: actual,
    size_bytes: total,
    message: "Size and SHA-256 match the approved installer.",
    integrity: false,
    verified_at: nowSql(),
  };
}

export function applyVerification(
  asset: InstallerRow,
  result: VerificationResult,
): void {
  if (result.ok) {
    asset.verified_at = result.verified_at;
    if (asset.redistribution_approved && asset.status === "unavailable") {
      asset.status = "available";
    }
    return;
  }
  if (result.integrity && asset.redistribution_approved) {
    asset.status = "unavailable";
    asset.verified_at = null;
  }
}

export function verificationOut(
  asset: InstallerRow,
  result: VerificationResult,
): Record<string, unknown> {
  return {
    id: asset.id,
    ok: result.ok,
    sha256: result.sha256,
    size_bytes: result.size_bytes,
    message: result.message,
    status: asset.status,
    verified_at: naiveIso(asset.verified_at),
  };
}

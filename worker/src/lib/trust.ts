/** Explainable verification evidence, ported from services/trust.py. */

import { directDownloadsFor } from "./direct-downloads";
import { parseDateMs, naiveIso } from "./time";
import { publicInstallers } from "./installers";
import type { HydratedApp } from "./types";

export const VERIFIED = "verified";
export const PARTIAL = "partial";
export const PENDING = "pending";
export const OUTDATED = "outdated";
export const FAILED = "failed";

export const STATUS_LABELS: Record<string, string> = {
  [VERIFIED]: "Verified",
  [PARTIAL]: "Partially verified",
  [PENDING]: "Pending verification",
  [OUTDATED]: "Verification outdated",
  [FAILED]: "Verification failed",
};

const OUTDATED_AFTER_MS = 45 * 24 * 60 * 60 * 1000;

const DIMENSION_LABELS: Record<string, string> = {
  metadata: "Metadata",
  license: "License",
  source: "Source and links",
  integrity: "File integrity",
};

interface Dimension {
  key: string;
  name: string;
  status: string;
  status_label: string;
  checked_at: string | null;
  source_url: string | null;
  details: string;
}

function checkedAtIso(value: string | null): string | null {
  if (!value) return null;
  const ms = parseDateMs(value);
  return ms === null ? null : new Date(ms).toISOString();
}

function secureUrl(value: string | null): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function isOutdated(value: string | null, now: Date): boolean {
  const checked = parseDateMs(value);
  if (checked === null) return false;
  return now.getTime() - checked > OUTDATED_AFTER_MS;
}

export function buildVerification(app: HydratedApp, now: Date = new Date()): {
  status: string;
  label: string;
  checked_at: string | null;
  dimensions: Dimension[];
  disclaimer: string;
} {
  const row = app.app;
  const dimensions: Dimension[] = [];

  // --- Metadata -------------------------------------------------------
  const metadataMissing: string[] = [];
  if (!(row.name || "").trim()) metadataMissing.push("name");
  if (!(row.short_description || "").trim()) metadataMissing.push("summary");
  if (!(row.description || "").trim()) metadataMissing.push("description");
  if (!(row.latest_version || "").trim()) metadataMissing.push("version");
  if (!row.website_url && !row.repository_url) metadataMissing.push("official link");

  let metadataStatus: string;
  let metadataDetails: string;
  if (metadataMissing.length) {
    metadataStatus = FAILED;
    metadataDetails = `Missing required metadata: ${metadataMissing.join(", ")}`;
  } else if (row.last_checked === null) {
    metadataStatus = PENDING;
    metadataDetails = "Metadata is present but has no recorded verification timestamp.";
  } else {
    metadataStatus = VERIFIED;
    metadataDetails = "Name, description, category, version, and repository metadata recorded.";
  }

  dimensions.push({
    key: "metadata",
    name: DIMENSION_LABELS.metadata,
    status: metadataStatus,
    status_label: STATUS_LABELS[metadataStatus],
    checked_at: naiveIso(row.last_checked),
    source_url: row.repository_url || row.website_url,
    details: metadataDetails,
  });

  // --- License --------------------------------------------------------
  const license = app.license;
  let licenseStatus: string;
  let licenseDetails: string;
  let licenseSource: string | null;
  if (!license) {
    licenseStatus = PENDING;
    licenseDetails = "No license decision has been recorded for this listing.";
    licenseSource = null;
  } else if (!license.osi_approved || !license.allowed) {
    licenseStatus = FAILED;
    licenseDetails = `${license.spdx_id} is not on FreeVault's reviewed OSI-approved allowlist.`;
    licenseSource = license.url;
  } else if (row.license_checked_at === null) {
    licenseStatus = PENDING;
    licenseDetails = `${license.spdx_id} is recorded but was never timestamped.`;
    licenseSource = license.url;
  } else {
    licenseStatus = VERIFIED;
    licenseDetails =
      `${license.spdx_id} — ${license.name}. ` +
      (row.license_evidence ||
        "License metadata was reviewed against the project's published license.");
    licenseSource = license.url;
  }

  dimensions.push({
    key: "license",
    name: DIMENSION_LABELS.license,
    status: licenseStatus,
    status_label: STATUS_LABELS[licenseStatus],
    checked_at: naiveIso(row.license_checked_at),
    source_url: licenseSource,
    details: licenseDetails,
  });

  // --- Source and links ----------------------------------------------
  const repositoryOk = secureUrl(row.repository_url);
  const websiteOkUrl = secureUrl(row.website_url);
  let sourceStatus: string;
  let sourceDetails: string;
  if (!repositoryOk) {
    sourceStatus = FAILED;
    sourceDetails = "The source repository URL is missing or is not served over HTTPS.";
  } else if (row.website_url && !websiteOkUrl) {
    sourceStatus = FAILED;
    sourceDetails = "The official website URL is not served over HTTPS.";
  } else if (row.website_ok === 0 || row.website_ok === false) {
    sourceStatus = FAILED;
    sourceDetails = "The last link check could not reach the official website.";
  } else if (row.website_ok === null || row.last_link_check === null) {
    sourceStatus = PENDING;
    sourceDetails = "Official links are recorded but have not been checked yet.";
  } else {
    sourceStatus = VERIFIED;
    sourceDetails =
      "Official website and source repository resolve over HTTPS and passed the last link check.";
  }

  dimensions.push({
    key: "source",
    name: DIMENSION_LABELS.source,
    status: sourceStatus,
    status_label: STATUS_LABELS[sourceStatus],
    checked_at: naiveIso(row.last_link_check),
    source_url: row.website_url || row.repository_url,
    details: sourceDetails,
  });

  // --- File integrity -------------------------------------------------
  const mirrors = publicInstallers(app).filter(
    (asset) => asset.sha256 && asset.status === "available" && asset.redistribution_approved,
  );
  const direct = directDownloadsFor(row.slug);
  const directWithDigest = direct.filter((item) => item.sha256);
  const digestCount = mirrors.length + directWithDigest.length;
  const downloadCount = mirrors.length + direct.length;

  let integrityCheckedAt: string | null = null;
  let latest = -Infinity;
  for (const asset of mirrors) {
    const value = parseDateMs(asset.verified_at);
    if (value !== null && value > latest) {
      latest = value;
      integrityCheckedAt = asset.verified_at;
    }
  }

  let integrityStatus: string;
  let integrityDetails: string;
  if (digestCount > 0) {
    integrityStatus = VERIFIED;
    integrityDetails =
      `SHA-256 recorded for ${digestCount} of ${downloadCount} available downloads. ` +
      "FreeVault mirror files are re-checked before they are served.";
  } else if (downloadCount > 0) {
    integrityStatus = PENDING;
    integrityDetails =
      `${downloadCount} download source${downloadCount !== 1 ? "s" : ""} on record, ` +
      "but no SHA-256 checksum is published.";
  } else {
    integrityStatus = PENDING;
    integrityDetails =
      "No downloadable installer with a checksum is on record; this listing links to " +
      "the official project pages.";
  }

  dimensions.push({
    key: "integrity",
    name: DIMENSION_LABELS.integrity,
    status: integrityStatus,
    status_label: STATUS_LABELS[integrityStatus],
    checked_at: checkedAtIso(integrityCheckedAt),
    source_url: null,
    details: integrityDetails,
  });

  // --- Overall --------------------------------------------------------
  const core = new Map(dimensions.map((dimension) => [dimension.key, dimension]));
  const coreStatuses = ["metadata", "license", "source"].map(
    (key) => core.get(key)!.status,
  );

  let overall: string;
  if (coreStatuses.includes(FAILED)) {
    overall = FAILED;
  } else if (coreStatuses.every((status) => status === VERIFIED)) {
    const coreChecks = [
      row.last_checked,
      row.license_checked_at,
      row.last_link_check,
    ];
    if (coreChecks.some((checked) => isOutdated(checked, now))) {
      overall = OUTDATED;
    } else if (integrityStatus === VERIFIED) {
      overall = VERIFIED;
    } else {
      overall = PARTIAL;
    }
  } else if (coreStatuses.includes(VERIFIED)) {
    overall = PARTIAL;
  } else {
    overall = PENDING;
  }

  let checkedAt: string | null = null;
  let latestCheck = -Infinity;
  for (const dimension of dimensions) {
    if (!dimension.checked_at) continue;
    const value = parseDateMs(dimension.checked_at);
    if (value !== null && value > latestCheck) {
      latestCheck = value;
      checkedAt = new Date(value).toISOString();
    }
  }

  return {
    status: overall,
    label: STATUS_LABELS[overall],
    checked_at: checkedAt,
    dimensions,
    disclaimer:
      "FreeVault records metadata, license, and link checks. These are not a malware scan or a security certification.",
  };
}

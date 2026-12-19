/** Deterministic license and project-eligibility policy (ported from services/verification.py). */

export const SPDX_BASE = "https://spdx.org/licenses";

export const LICENSE_CATALOG: Record<string, [string, boolean, string]> = {
  "0BSD": ["BSD Zero Clause License", true, `${SPDX_BASE}/0BSD.html`],
  "AGPL-3.0-only": ["GNU Affero General Public License v3.0 only", true, `${SPDX_BASE}/AGPL-3.0-only.html`],
  "AGPL-3.0-or-later": ["GNU Affero General Public License v3.0 or later", true, `${SPDX_BASE}/AGPL-3.0-or-later.html`],
  "Apache-2.0": ["Apache License 2.0", true, `${SPDX_BASE}/Apache-2.0.html`],
  "Artistic-2.0": ["Artistic License 2.0", true, `${SPDX_BASE}/Artistic-2.0.html`],
  "BSD-2-Clause": ["BSD 2-Clause \"Simplified\" License", true, `${SPDX_BASE}/BSD-2-Clause.html`],
  "BSD-3-Clause": ["BSD 3-Clause \"New\" or \"Revised\" License", true, `${SPDX_BASE}/BSD-3-Clause.html`],
  "BSL-1.0": ["Boost Software License 1.0", true, `${SPDX_BASE}/BSL-1.0.html`],
  "CC0-1.0": ["Creative Commons Zero v1.0 Universal", true, `${SPDX_BASE}/CC0-1.0.html`],
  "EPL-2.0": ["Eclipse Public License 2.0", true, `${SPDX_BASE}/EPL-2.0.html`],
  "GPL-2.0-only": ["GNU General Public License v2.0 only", true, `${SPDX_BASE}/GPL-2.0-only.html`],
  "GPL-2.0-or-later": ["GNU General Public License v2.0 or later", true, `${SPDX_BASE}/GPL-2.0-or-later.html`],
  "GPL-3.0-only": ["GNU General Public License v3.0 only", true, `${SPDX_BASE}/GPL-3.0-only.html`],
  "GPL-3.0-or-later": ["GNU General Public License v3.0 or later", true, `${SPDX_BASE}/GPL-3.0-or-later.html`],
  "ISC": ["ISC License", true, `${SPDX_BASE}/ISC.html`],
  "LGPL-2.1-only": ["GNU Lesser General Public License v2.1 only", true, `${SPDX_BASE}/LGPL-2.1-only.html`],
  "LGPL-2.1-or-later": ["GNU Lesser General Public License v2.1 or later", true, `${SPDX_BASE}/LGPL-2.1-or-later.html`],
  "LGPL-3.0-only": ["GNU Lesser General Public License v3.0 only", true, `${SPDX_BASE}/LGPL-3.0-only.html`],
  "LGPL-3.0-or-later": ["GNU Lesser General Public License v3.0 or later", true, `${SPDX_BASE}/LGPL-3.0-or-later.html`],
  "MIT": ["MIT License", true, `${SPDX_BASE}/MIT.html`],
  "MPL-2.0": ["Mozilla Public License 2.0", true, `${SPDX_BASE}/MPL-2.0.html`],
  "PostgreSQL": ["PostgreSQL License", true, `${SPDX_BASE}/PostgreSQL.html`],
  "PSF-2.0": ["Python Software Foundation License 2.0", true, `${SPDX_BASE}/PSF-2.0.html`],
  "Unlicense": ["The Unlicense", true, `${SPDX_BASE}/Unlicense.html`],
  "Zlib": ["zlib License", true, `${SPDX_BASE}/Zlib.html`],
};

export const ALLOWED_SPDX = new Set(Object.keys(LICENSE_CATALOG));

export const LICENSE_ALIASES: Record<string, string> = {
  "GPL-2.0": "GPL-2.0-only",
  "GPL-2.0+": "GPL-2.0-or-later",
  "GPL-3.0": "GPL-3.0-only",
  "GPL-3.0+": "GPL-3.0-or-later",
  "LGPL-2.1": "LGPL-2.1-only",
  "LGPL-2.1+": "LGPL-2.1-or-later",
  "LGPL-3.0": "LGPL-3.0-only",
  "LGPL-3.0+": "LGPL-3.0-or-later",
  "AGPL-3.0": "AGPL-3.0-only",
  "AGPL-3.0+": "AGPL-3.0-or-later",
  "BSD-2-Clause-FreeBSD": "BSD-2-Clause",
  "BSD-3-Clause-Clear": "BSD-3-Clause",
  "apache-2.0": "Apache-2.0",
  mit: "MIT",
};

const PROPRIETARY_MARKERS = [
  "proprietary",
  "commercial",
  "all rights reserved",
  "eula",
  "closed source",
  "no license",
];

const UNKNOWN_LICENSE_MARKERS = ["", "none", "noassertion", "other", "custom", "unknown"];

export interface LicenseDecision {
  status: string;
  spdx_id: string | null;
  license_name: string | null;
  reason: string;
  osi_approved: boolean;
}

export interface EligibilityResult {
  status: string;
  reasons: string[];
  license: LicenseDecision | null;
}

export function normalizeLicense(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  if (UNKNOWN_LICENSE_MARKERS.includes(cleaned.toLowerCase())) return null;
  return LICENSE_ALIASES[cleaned] ?? LICENSE_ALIASES[cleaned.toLowerCase()] ?? cleaned;
}

export function evaluateLicense(
  spdxId: string | null | undefined,
  licenseName: string | null = null,
  conflictingEvidence = false,
): LicenseDecision {
  if (conflictingEvidence) {
    return {
      status: "quarantine",
      spdx_id: normalizeLicense(spdxId),
      license_name: licenseName,
      reason: "License evidence conflicts between repository metadata and license text.",
      osi_approved: false,
    };
  }

  const raw = (spdxId || "").trim();
  const lowered = raw.toLowerCase();
  const normalized = normalizeLicense(raw);

  if (!raw || ["noassertion", "unknown", "none"].includes(lowered)) {
    return {
      status: "quarantine",
      spdx_id: null,
      license_name: licenseName,
      reason: "No machine-readable license was found. A human must review the project.",
      osi_approved: false,
    };
  }
  if (UNKNOWN_LICENSE_MARKERS.includes(lowered) || lowered.includes("other") || lowered.includes("custom")) {
    return {
      status: "quarantine",
      spdx_id: normalized,
      license_name: licenseName,
      reason: "The license is custom or unclear. Custom terms require human review.",
      osi_approved: false,
    };
  }
  if (PROPRIETARY_MARKERS.some((marker) => lowered.includes(marker))) {
    return {
      status: "rejected",
      spdx_id: normalized,
      license_name: licenseName,
      reason: "Proprietary or restricted license terms are not eligible for FreeVault.",
      osi_approved: false,
    };
  }
  if (!normalized || !ALLOWED_SPDX.has(normalized)) {
    return {
      status: "quarantine",
      spdx_id: normalized,
      license_name: licenseName,
      reason: "The detected license is not on FreeVault's reviewed allowlist.",
      osi_approved: false,
    };
  }
  const catalog = LICENSE_CATALOG[normalized];
  return {
    status: "eligible",
    spdx_id: normalized,
    license_name: licenseName || catalog[0],
    reason: "Recognized OSI-approved open-source license.",
    osi_approved: catalog[1],
  };
}

export function evaluateRepository(input: {
  isPublic: boolean;
  archived: boolean;
  fork: boolean;
  description: string | null;
  spdxId: string | null;
  licenseName?: string | null;
  hasReadme?: boolean;
  hasSourceUrl?: boolean;
  hasPlatformEvidence?: boolean;
  hasDownloadEvidence?: boolean;
  conflictingLicenseEvidence?: boolean;
  allowForks?: boolean;
}): EligibilityResult {
  const reasons: string[] = [];
  const license = evaluateLicense(
    input.spdxId,
    input.licenseName ?? null,
    input.conflictingLicenseEvidence ?? false,
  );

  if (!input.isPublic) {
    return {
      status: "rejected",
      reasons: ["Repository is not publicly accessible."],
      license,
    };
  }
  if (input.archived) {
    return {
      status: "rejected",
      reasons: ["Repository is archived and cannot be treated as actively maintained."],
      license,
    };
  }
  if (input.fork && !input.allowForks) {
    reasons.push("Repository is a fork; fork policy requires manual review.");
  }
  if (!input.description || input.description.trim().length < 20) {
    reasons.push("Repository description is missing or too short for a beginner-friendly listing.");
  }
  if (input.hasReadme === false) reasons.push("Repository README evidence is unavailable.");
  if (input.hasSourceUrl === false) reasons.push("No canonical source URL could be established.");
  if (input.hasPlatformEvidence === false) reasons.push("No documented platform support could be established.");
  if (input.hasDownloadEvidence === false) reasons.push("No official release or download page could be established.");

  if (license.status === "rejected") {
    return { status: "rejected", reasons: [license.reason], license };
  }
  if (license.status === "quarantine") reasons.push(license.reason);

  if (reasons.length) {
    return { status: "quarantined", reasons, license };
  }
  return {
    status: "published",
    reasons: ["Public repository, reviewed license, and required metadata verified."],
    license,
  };
}

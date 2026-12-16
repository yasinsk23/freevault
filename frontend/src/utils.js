const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const SHORT_DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

// SQLite stores UTC datetimes without a timezone suffix. Treat date-only and
// naive ISO values as UTC so calendar dates do not shift in local timezones.
function parseDate(value) {
  if (value instanceof Date) return value;
  if (typeof value !== "string") return new Date(value);
  const trimmed = value.trim();
  if (!trimmed) return new Date(Number.NaN);
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T00:00:00Z`);
  }
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  if (
    !hasTimezone &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(trimmed)
  ) {
    return new Date(`${trimmed}Z`);
  }
  return new Date(trimmed);
}

export function formatDate(value) {
  if (!value) return "Not available";
  const date = parseDate(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return DATE_FORMAT.format(date);
}

export function formatShortDate(value) {
  if (!value) return "Not available";
  const date = parseDate(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return SHORT_DATE_FORMAT.format(date);
}

export function formatRelativeDate(value) {
  if (!value) return "Not checked yet";
  const date = parseDate(value);
  if (Number.isNaN(date.getTime())) return "Not checked yet";
  const diffMs = Date.now() - date.getTime();
  const diffDays = Math.floor(diffMs / 86_400_000);
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 30) return `${diffDays} days ago`;
  if (diffDays < 365) {
    const months = Math.floor(diffDays / 30);
    return `${months} ${months === 1 ? "month" : "months"} ago`;
  }
  const years = Math.floor(diffDays / 365);
  return `${years} ${years === 1 ? "year" : "years"} ago`;
}

export function formatCount(value) {
  const number = Number(value || 0);
  if (number < 1_000) return String(number);
  if (number < 1_000_000) return `${(number / 1_000).toFixed(number < 10_000 ? 1 : 0)}k`;
  return `${(number / 1_000_000).toFixed(1)}m`;
}

export function appInitials(name = "") {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "FV";
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}


export function appLogoUrl(app) {
  if (!app) return null;
  const explicit = safeExternalUrl(app.logo_url || app.icon_url);
  if (explicit) return explicit;
  const repository = safeExternalUrl(app.repository_url);
  if (!repository) return null;
  try {
    const url = new URL(repository);
    if (url.hostname !== "github.com" && url.hostname !== "www.github.com") return null;
    const owner = url.pathname.split("/").filter(Boolean)[0];
    if (!owner) return null;
    return `https://github.com/${encodeURIComponent(owner)}.png?size=128`;
  } catch {
    return null;
  }
}

export function compactPlatforms(platforms = []) {
  return platforms
    .map((platform) => (platform === "macOS" ? "macOS" : platform))
    .join(" · ");
}

export function safeExternalUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export const TRUST_LABELS = {
  verified: "Verified",
  partial: "Partially verified",
  pending: "Pending verification",
  outdated: "Verification outdated",
  failed: "Verification failed",
};

export const HEALTH_LABELS = {
  active: "Active",
  maintained: "Maintained",
  low_activity: "Low activity",
  inactive: "Inactive",
  archived: "Archived",
  unknown: "Unknown",
};

export const SOFTWARE_TYPE_LABELS = {
  "Desktop application": "Desktop",
  "Browser-based application": "Web",
  "Mobile application": "Mobile",
  "Command-line tool": "CLI",
  "Library or framework": "Library",
  "Self-hosted application": "Self-hosted",
};

export function licenseExplanation(spdx) {
  if (!spdx) {
    return "The license needs manual review. FreeVault does not publish software without a recognized open-source license.";
  }
  if (["MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "0BSD", "Unlicense", "Zlib"].includes(spdx)) {
    return "A permissive license. You can use, modify, and share the software with few conditions, usually including attribution.";
  }
  if (spdx.startsWith("AGPL")) {
    return "A strong network copyleft license. If you modify the software and make it available over a network, the modified source generally must remain open.";
  }
  if (spdx.startsWith("GPL")) {
    return "A copyleft license. If you distribute modified versions of the software, the modified source generally must stay open under the same license.";
  }
  if (spdx.startsWith("LGPL")) {
    return "A weaker copyleft license designed for libraries. You can link it into other software, but changes to the library itself generally stay open.";
  }
  if (spdx === "MPL-2.0") {
    return "A file-level copyleft license. You can combine it with other code, but modified MPL-covered files must remain open.";
  }
  if (spdx === "PostgreSQL") {
    return "A permissive license similar to MIT or BSD, written specifically for the PostgreSQL project.";
  }
  if (spdx === "CC0-1.0") {
    return "A public-domain dedication. It grants the broadest possible permission to reuse the work.";
  }
  return "This is a recognized open-source license, but you should read the official license text for the exact conditions.";
}

export const PRINCIPLES = [
  {
    title: "Free means free",
    copy: "No trials disguised as freeware. A listing must have an eligible open-source license and official source before it can appear.",
  },
  {
    title: "Show the evidence",
    copy: "Each app shows its license, source, health signals, and the date it was last checked. We do not ask you to trust a badge alone.",
  },
  {
    title: "Prefer quality over volume",
    copy: "Uncertain projects stay in quarantine. A smaller catalog you can trust is more useful than a huge one you cannot.",
  },
];

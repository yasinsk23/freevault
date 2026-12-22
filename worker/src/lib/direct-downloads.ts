/** Static direct publisher downloads bundled from backend/app/direct_downloads.json. */

import catalogJson from "../data/direct_downloads.json";

const SOURCE_EXTENSIONS = [".zip", ".tar.gz", ".tgz", ".tar.xz", ".tar.bz2", ".7z"];

const PLATFORM_EXTENSIONS: Record<string, string[]> = {
  windows: [".exe", ".msi", ".msix", ".msixbundle", ".zip", ".7z"],
  macos: [".dmg", ".pkg", ".zip", ".tar.gz", ".tgz", ".tar.xz", ".7z"],
  linux: [".appimage", ".deb", ".rpm", ".zip", ".tar.gz", ".tgz", ".tar.xz", ".7z"],
  android: [".apk"],
  source: SOURCE_EXTENSIONS,
};

const PLATFORM_ORDER = ["windows", "android", "macos", "linux"];

/** Preference order when a publisher only ships architecture-specific builds. */
const ANDROID_FALLBACK_ARCH = ["arm64", "armv7", "x64", "x86"];
const DESKTOP_FALLBACK_ARCH = ["x64", "arm64", "x86", "armv7"];

export interface DirectDownloadOut {
  platform: string;
  architecture: string;
  variant?: string | null;
  version: string;
  file_name: string;
  size_bytes: number | null;
  sha256: string | null;
  url: string;
  release_url: string | null;
  source: string | null;
  artifact: string | null;
}

function isUniversalArchitecture(value: unknown): boolean {
  const architecture = String(value || "").trim().toLowerCase();
  return !architecture || architecture === "universal" || architecture === "any" || architecture === "all";
}

function variantKey(item: { platform: string; variant?: string | null }): string {
  return `${item.platform}::${String(item.variant || "").trim().toLowerCase()}`;
}

/**
 * Keep the most portable build per platform/variant.
 *
 * Universal packages (especially universal APKs) are always preferred. When a
 * publisher only ships split builds, keep a single necessary architecture
 * instead of listing arm64/x64/armv7 variants that most users do not need.
 */
export function pruneDirectDownloads<T extends DirectDownloadOut>(items: T[]): T[] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = variantKey(item);
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  }

  const kept: T[] = [];
  const rank =
    (order: string[]) =>
    (arch: string): number => {
      const index = order.indexOf(arch.toLowerCase());
      return index === -1 ? order.length : index;
    };

  for (const group of groups.values()) {
    const universal = group.find((item) => isUniversalArchitecture(item.architecture));
    if (universal) {
      kept.push(universal);
      continue;
    }
    const platform = group[0]?.platform || "";
    const order = platform === "android" ? ANDROID_FALLBACK_ARCH : DESKTOP_FALLBACK_ARCH;
    const ranked = [...group].sort(
      (left, right) => rank(order)(left.architecture) - rank(order)(right.architecture),
    );
    kept.push(ranked[0]);
  }

  kept.sort((left, right) => {
    const leftIndex = PLATFORM_ORDER.indexOf(left.platform);
    const rightIndex = PLATFORM_ORDER.indexOf(right.platform);
    return (
      (leftIndex < 0 ? PLATFORM_ORDER.length : leftIndex) -
      (rightIndex < 0 ? PLATFORM_ORDER.length : rightIndex)
    );
  });
  return kept;
}

function buildCatalog(): Record<string, DirectDownloadOut[]> {
  const raw = catalogJson as Record<string, unknown>;
  const catalog: Record<string, DirectDownloadOut[]> = {};
  for (const [slug, items] of Object.entries(raw)) {
    if (!Array.isArray(items)) continue;
    const valid: DirectDownloadOut[] = [];
    for (const item of items) {
      if (!item || typeof item !== "object") continue;
      const record = item as Record<string, unknown>;
      const platform = String(record.platform || "").toLowerCase();
      const extensions = PLATFORM_EXTENSIONS[platform];
      const url = String(record.url || "").trim();
      if (!extensions || !url.startsWith("https://")) continue;
      let path: string;
      try {
        path = new URL(url).pathname;
      } catch {
        continue;
      }
      const lowerPath = path.toLowerCase();
      if (!extensions.some((suffix) => lowerPath.endsWith(suffix))) continue;
      valid.push({
        platform,
        architecture: String(record.architecture || "universal"),
        ...(record.variant ? { variant: String(record.variant) } : {}),
        version: String(record.version || ""),
        file_name: String(record.file_name || url.split("/").pop() || ""),
        size_bytes:
          typeof record.size_bytes === "number" ? (record.size_bytes as number) : null,
        sha256: record.sha256 ? String(record.sha256) : null,
        url,
        release_url: record.release_url ? String(record.release_url) : null,
        source: record.source ? String(record.source) : null,
        artifact: record.artifact ? String(record.artifact) : null,
      });
    }
    if (!valid.length) continue;
    catalog[slug] = pruneDirectDownloads(valid);
  }
  return catalog;
}

const CATALOG = buildCatalog();

export function directDownloadsFor(slug: string): DirectDownloadOut[] {
  return [...(CATALOG[slug] || [])];
}

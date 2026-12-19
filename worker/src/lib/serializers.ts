/** API serializers matching backend/app/serializers.py. */

import { directDownloadsFor, type DirectDownloadOut } from "./direct-downloads";
import { publicInstallers } from "./installers";
import { ratingStats } from "./db";
import { naiveIso } from "./time";
import { buildVerification } from "./trust";
import { jsonArray } from "./utils";
import type {
  ApplicationRow,
  CategoryRow,
  HydratedApp,
  InstallerRow,
  LicenseRow,
  ReleaseRow,
} from "./types";

export function categorySummary(category: CategoryRow): Record<string, unknown> {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    icon: category.icon,
    accent: category.accent,
  };
}

export function licenseSummary(license: LicenseRow | null): Record<string, unknown> | null {
  if (!license) return null;
  return {
    id: license.id,
    spdx_id: license.spdx_id,
    name: license.name,
    osi_approved: Boolean(license.osi_approved),
    url: license.url,
  };
}

export function releaseOut(release: ReleaseRow): Record<string, unknown> {
  return {
    id: release.id,
    version: release.version,
    release_url: release.release_url,
    published_at: naiveIso(release.published_at),
    fetched_at: naiveIso(release.fetched_at),
    notes: release.notes,
  };
}

export function installerOut(asset: InstallerRow): Record<string, unknown> {
  return {
    id: asset.id,
    platform: asset.platform,
    architecture: asset.architecture,
    version: asset.version,
    file_name: asset.file_name,
    size_bytes: asset.size_bytes,
    sha256: asset.sha256,
    content_type: asset.content_type,
    verified_at: naiveIso(asset.verified_at),
    download_url: `/api/installers/${asset.id}/download`,
  };
}

export function installerAdminOut(
  asset: InstallerRow,
  applicationName: string | null = null,
  applicationSlug: string | null = null,
): Record<string, unknown> {
  return {
    id: asset.id,
    platform: asset.platform,
    architecture: asset.architecture,
    version: asset.version,
    file_name: asset.file_name,
    size_bytes: asset.size_bytes,
    sha256: asset.sha256,
    content_type: asset.content_type,
    verified_at: naiveIso(asset.verified_at),
    download_url: asset.id ? `/api/installers/${asset.id}/download` : null,
    application_id: asset.application_id,
    application_name: applicationName,
    application_slug: applicationSlug,
    official_url: asset.official_url,
    mirror_url: asset.mirror_url,
    storage: asset.storage,
    release_tag: asset.release_tag,
    license_policy: asset.license_policy,
    redistribution_approved: Boolean(asset.redistribution_approved),
    status: asset.status,
    notes: asset.notes,
    created_at: naiveIso(asset.created_at),
    updated_at: naiveIso(asset.updated_at),
  };
}

export function appCard(app: HydratedApp): Record<string, unknown> {
  const row = app.app;
  const [ratingAverage, ratingCount] = ratingStats(app.ratings);
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    short_description: row.short_description,
    category: categorySummary(app.category),
    license: licenseSummary(app.license),
    platforms: app.platforms.map((platform) => platform.name),
    tags: app.tags.map((tag) => tag.tag_name),
    software_types: jsonArray(row.software_types),
    health_status: row.health_status,
    verification_status: row.verification_status,
    latest_version: row.latest_version,
    release_date: naiveIso(row.release_date),
    stars: row.stars,
    is_featured: Boolean(row.is_featured),
    website_url: row.website_url,
    download_url: row.download_url,
    repository_url: row.repository_url,
    discovered_at: naiveIso(row.discovered_at),
    last_checked: naiveIso(row.last_checked),
    last_activity: naiveIso(row.last_activity),
    rating_average: ratingAverage,
    rating_count: ratingCount,
    trust: buildVerification(app),
  };
}

export function appDetail(
  app: HydratedApp,
  releases: ReleaseRow[],
  similar: HydratedApp[] = [],
): Record<string, unknown> {
  const row = app.app;
  return {
    ...appCard(app),
    description: row.description,
    features: jsonArray(row.features),
    limitations: jsonArray(row.limitations),
    install_instructions: row.install_instructions,
    docs_url: row.docs_url,
    license_evidence: row.license_evidence,
    verification_note: row.verification_note,
    forks: row.forks,
    open_issues: row.open_issues,
    is_archived: Boolean(row.is_archived),
    website_ok: row.website_ok === null ? null : Boolean(row.website_ok),
    source: row.source,
    last_link_check: naiveIso(row.last_link_check),
    license_checked_at: naiveIso(row.license_checked_at),
    created_at: naiveIso(row.created_at),
    updated_at: naiveIso(row.updated_at),
    releases: releases.map(releaseOut),
    installers: publicInstallers(app).map(installerOut),
    direct_downloads: directDownloadsFor(row.slug) as unknown as DirectDownloadOut[],
    similar_apps: similar.map(appCard),
  };
}

export function comparedApp(app: HydratedApp): Record<string, unknown> {
  const row = app.app;
  const mirrors = publicInstallers(app);
  const direct = directDownloadsFor(row.slug);
  const checksumCount =
    mirrors.filter((asset) => asset.sha256).length +
    direct.filter((item) => item.sha256).length;
  return {
    ...appCard(app),
    description: row.description,
    features: jsonArray(row.features),
    limitations: jsonArray(row.limitations),
    mirror_count: mirrors.length,
    direct_download_count: direct.length,
    checksum_count: checksumCount,
  };
}

export function releaseFeedItem(
  release: ReleaseRow,
  app: HydratedApp,
): Record<string, unknown> {
  let notes = release.notes;
  if (notes && notes.length > 320) {
    notes = `${notes.slice(0, 317).trimEnd()}…`;
  }
  return {
    id: release.id,
    version: release.version,
    release_url: release.release_url,
    published_at: naiveIso(release.published_at),
    fetched_at: naiveIso(release.fetched_at),
    notes,
    application: appCard(app),
  };
}

export function appRowCardShape(app: ApplicationRow): Record<string, unknown> {
  return { id: app.id, name: app.name, slug: app.slug };
}

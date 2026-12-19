/** Row shapes returned by D1 for the FreeVault schema. */

export interface CategoryRow {
  id: number;
  name: string;
  slug: string;
  description: string;
  icon: string;
  accent: string;
  sort_order: number;
}

export interface LicenseRow {
  id: number;
  spdx_id: string;
  name: string;
  osi_approved: number | boolean;
  url: string | null;
  policy_notes: string | null;
  allowed: number | boolean;
}

export interface PlatformRow {
  id: number;
  name: string;
  slug: string;
  sort_order: number;
}

export interface TagRow {
  id: number;
  tag_name: string;
  slug: string;
}

export interface ApplicationRow {
  id: number;
  name: string;
  slug: string;
  short_description: string;
  description: string;
  repository_url: string;
  repository_owner: string;
  repository_name: string;
  website_url: string | null;
  download_url: string | null;
  docs_url: string | null;
  category_id: number;
  license_id: number | null;
  latest_version: string | null;
  release_date: string | null;
  last_activity: string | null;
  health_status: string;
  verification_status: string;
  verification_note: string | null;
  license_evidence: string | null;
  software_types: string | string[];
  features: string | string[];
  limitations: string | string[];
  install_instructions: string | null;
  stars: number;
  forks: number;
  open_issues: number;
  is_featured: number | boolean;
  is_archived: number | boolean;
  website_ok: number | boolean | null;
  source: string;
  discovered_at: string;
  last_checked: string | null;
  last_link_check: string | null;
  license_checked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReleaseRow {
  id: number;
  application_id: number;
  version: string;
  release_url: string | null;
  published_at: string | null;
  fetched_at: string;
  notes: string | null;
}

export interface InstallerRow {
  id: number;
  application_id: number;
  platform: string;
  architecture: string;
  version: string;
  file_name: string;
  official_url: string | null;
  mirror_url: string | null;
  storage: string;
  release_tag: string | null;
  size_bytes: number | null;
  sha256: string | null;
  content_type: string | null;
  license_policy: string;
  redistribution_approved: number | boolean;
  status: string;
  verified_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface RatingRow {
  id: number;
  application_id: number;
  score: number;
  feedback: string | null;
  client_id: string | null;
  source: string;
  ip_hash: string | null;
  created_at: string;
  updated_at: string;
}

export interface CommentRow {
  id: number;
  application_id: number;
  author_name: string;
  body: string;
  is_hidden: number | boolean;
  ip_hash: string | null;
  created_at: string;
}

export interface SuggestionRow {
  id: number;
  repository_url: string;
  repository_full_name: string | null;
  note: string | null;
  status: string;
  reason: string | null;
  application_id: number | null;
  created_at: string;
}

export interface AuditLogRow {
  id: number;
  application_id: number | null;
  job_id: number | null;
  check_type: string;
  result: string;
  details: string | null;
  checked_at: string;
}

export interface DiscoveryJobRow {
  id: number;
  query: string;
  status: string;
  started_at: string;
  finished_at: string | null;
  repositories_found: number;
  projects_published: number;
  projects_quarantined: number;
  projects_rejected: number;
  error_details: string | null;
}

export interface HydratedApp {
  app: ApplicationRow;
  category: CategoryRow;
  license: LicenseRow | null;
  platforms: PlatformRow[];
  tags: TagRow[];
  ratings: RatingRow[];
  installers: InstallerRow[];
}

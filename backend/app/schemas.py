from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field


class CategorySummary(BaseModel):
    id: int
    name: str
    slug: str
    icon: str
    accent: str


class CategoryTopApp(BaseModel):
    id: int
    name: str
    slug: str
    repository_url: str
    website_url: str | None = None
    logo_url: str | None = None
    rating_average: float | None = None
    rating_count: int = 0


class CategoryOut(CategorySummary):
    description: str
    application_count: int = 0
    top_apps: list[CategoryTopApp] = Field(default_factory=list)


class LicenseSummary(BaseModel):
    id: int
    spdx_id: str
    name: str
    osi_approved: bool
    url: str | None = None


class LicenseOut(LicenseSummary):
    policy_notes: str | None = None


class PlatformOut(BaseModel):
    id: int
    name: str
    slug: str


class ReleaseOut(BaseModel):
    id: int
    version: str
    release_url: str | None
    published_at: datetime | None
    fetched_at: datetime
    notes: str | None = None


class InstallerOut(BaseModel):
    id: int
    platform: str
    architecture: str
    version: str
    file_name: str
    size_bytes: int | None = None
    sha256: str | None = None
    content_type: str | None = None
    verified_at: datetime | None = None
    download_url: str


class InstallerList(BaseModel):
    items: list[InstallerOut]
    total: int


class InstallerVerificationOut(BaseModel):
    id: int
    ok: bool
    sha256: str | None = None
    size_bytes: int | None = None
    message: str
    status: str
    verified_at: datetime | None = None


class InstallerAdminOut(InstallerOut):
    download_url: str | None = None
    application_id: int
    application_name: str | None = None
    application_slug: str | None = None
    official_url: str | None = None
    mirror_url: str | None = None
    storage: str
    release_tag: str | None = None
    license_policy: str
    redistribution_approved: bool
    status: str
    notes: str | None = None
    created_at: datetime
    updated_at: datetime


class InstallerCreate(BaseModel):
    slug: str = Field(min_length=1, max_length=180)
    platform: str
    architecture: str = "x64"
    version: str = Field(min_length=1, max_length=100)
    file_name: str = Field(min_length=1, max_length=255)
    official_url: str | None = Field(default=None, max_length=1000)
    mirror_url: str | None = Field(default=None, max_length=1000)
    storage: str = "official"
    release_tag: str | None = Field(default=None, max_length=120)
    size_bytes: int | None = Field(default=None, ge=0)
    sha256: str | None = Field(default=None, max_length=64)
    status: str = "pending"
    redistribution_approved: bool = False
    notes: str | None = Field(default=None, max_length=2000)


class InstallerUpdate(BaseModel):
    platform: str | None = None
    architecture: str | None = None
    version: str | None = Field(default=None, min_length=1, max_length=100)
    file_name: str | None = Field(default=None, min_length=1, max_length=255)
    official_url: str | None = Field(default=None, max_length=1000)
    mirror_url: str | None = Field(default=None, max_length=1000)
    storage: str | None = None
    release_tag: str | None = Field(default=None, max_length=120)
    size_bytes: int | None = Field(default=None, ge=0)
    sha256: str | None = Field(default=None, max_length=64)
    status: str | None = None
    redistribution_approved: bool | None = None
    notes: str | None = Field(default=None, max_length=2000)


class TrustDimensionOut(BaseModel):
    key: str
    name: str
    status: str
    status_label: str
    checked_at: datetime | None = None
    source_url: str | None = None
    details: str


class TrustOut(BaseModel):
    status: str
    label: str
    checked_at: datetime | None = None
    dimensions: list[TrustDimensionOut] = Field(default_factory=list)
    disclaimer: str


class AppCard(BaseModel):
    id: int
    name: str
    slug: str
    short_description: str
    category: CategorySummary
    license: LicenseSummary | None
    platforms: list[str]
    tags: list[str]
    software_types: list[str]
    health_status: str
    verification_status: str
    latest_version: str | None
    release_date: datetime | None
    stars: int
    is_featured: bool
    website_url: str | None
    download_url: str | None
    repository_url: str
    discovered_at: datetime
    last_checked: datetime | None
    last_activity: datetime | None
    rating_average: float | None = None
    rating_count: int = 0
    trust: TrustOut


class DirectDownloadOut(BaseModel):
    platform: str
    architecture: str
    version: str
    file_name: str
    size_bytes: int | None = None
    sha256: str | None = None
    url: str
    release_url: str | None = None
    source: str | None = None
    artifact: str | None = None


class RatingCreate(BaseModel):
    score: int = Field(ge=1, le=5)
    feedback: str | None = Field(default=None, max_length=1000)
    client_id: str | None = Field(
        default=None,
        min_length=8,
        max_length=64,
        pattern=r"^[A-Za-z0-9_-]+$",
    )
    source: str = Field(default="app_page", max_length=30)


class RatingSummaryOut(BaseModel):
    average: float | None = None
    count: int = 0
    distribution: dict[str, int] = Field(default_factory=dict)
    user_rating: int | None = None
    message: str | None = None


class AppDetail(AppCard):
    description: str
    features: list[str]
    limitations: list[str]
    install_instructions: str | None
    docs_url: str | None
    license_evidence: str | None
    verification_note: str | None
    forks: int
    open_issues: int
    is_archived: bool
    website_ok: bool | None
    source: str
    last_link_check: datetime | None
    license_checked_at: datetime | None
    created_at: datetime
    updated_at: datetime
    releases: list[ReleaseOut] = Field(default_factory=list)
    installers: list[InstallerOut] = Field(default_factory=list)
    direct_downloads: list[DirectDownloadOut] = Field(default_factory=list)
    similar_apps: list[AppCard] = Field(default_factory=list)


class AppList(BaseModel):
    items: list[AppCard]
    page: int
    page_size: int
    total: int
    total_pages: int


class SearchResults(BaseModel):
    results: list[AppCard]
    page: int
    page_size: int
    total: int
    total_pages: int
    query: str


class ReleaseFeedItem(BaseModel):
    id: int
    version: str
    release_url: str | None
    published_at: datetime | None
    fetched_at: datetime
    notes: str | None = None
    application: AppCard


class ReleaseFeed(BaseModel):
    items: list[ReleaseFeedItem]
    page: int
    page_size: int
    total: int
    total_pages: int
    generated_at: datetime


class ComparedApp(AppCard):
    description: str
    features: list[str]
    limitations: list[str]
    mirror_count: int = 0
    direct_download_count: int = 0
    checksum_count: int = 0


class CompareResponse(BaseModel):
    items: list[ComparedApp]
    shared_platforms: list[str] = Field(default_factory=list)
    shared_software_types: list[str] = Field(default_factory=list)
    shared_tags: list[str] = Field(default_factory=list)


class AlternativeGroup(BaseModel):
    product: str
    tag: str
    summary: str
    apps: list[AppCard]


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    database: str
    catalog: dict[str, int]
    timestamp: datetime


class SuggestionRequest(BaseModel):
    repository: str = Field(
        min_length=3,
        max_length=500,
        description="GitHub repository URL or owner/repo.",
    )
    note: str | None = Field(default=None, max_length=500)


class SuggestionOut(BaseModel):
    id: int | None = None
    status: str
    repository_url: str
    repository_full_name: str | None = None
    name: str | None = None
    slug: str | None = None
    url: str | None = None
    reason: str
    stars: int | None = None
    license: str | None = None
    created_at: datetime | None = None


class SuggestionReceipt(BaseModel):
    id: int
    status: str
    repository_url: str
    repository_full_name: str | None = None
    name: str | None = None
    slug: str | None = None
    url: str | None = None
    reason: str | None = None
    created_at: datetime


class CommentCreate(BaseModel):
    author: str | None = Field(default=None, max_length=60)
    body: str = Field(min_length=2, max_length=1200)


class CommentOut(BaseModel):
    id: int
    author: str
    body: str
    created_at: datetime


class CommentAdminOut(CommentOut):
    application_id: int
    application_name: str | None = None
    application_slug: str | None = None
    is_hidden: bool


class CommentModeration(BaseModel):
    hidden: bool = True


class DiscoveryRequest(BaseModel):
    queries: list[str] | None = Field(
        default=None,
        description="Optional GitHub search queries. FreeVault defaults are used when omitted.",
        max_length=12,
    )
    per_query: int = Field(default=5, ge=1, le=15)


class RefreshRequest(BaseModel):
    slugs: list[str] | None = Field(default=None, max_length=100)
    limit: int = Field(default=50, ge=1, le=100)


class InstallerDiscoveryRequest(BaseModel):
    slugs: list[str] = Field(min_length=1, max_length=30)
    platform: str = "windows"
    architecture: str | None = None
    force: bool = False
    dry_run: bool = False


class AuditRequest(BaseModel):
    check_links: bool = True
    limit: int = Field(default=100, ge=1, le=500)


class JobOut(BaseModel):
    id: int
    query: str
    status: str
    started_at: datetime
    finished_at: datetime | None
    repositories_found: int
    projects_published: int
    projects_quarantined: int
    projects_rejected: int
    error_details: str | None


class QuarantineItem(BaseModel):
    id: int
    name: str
    slug: str
    repository_url: str
    verification_status: str
    verification_note: str | None
    discovered_at: datetime


class AdminStats(BaseModel):
    published: int
    quarantined: int
    rejected: int
    categories: int
    releases_tracked: int
    audit_events: int
    last_discovery: datetime | None
    last_successful_check: datetime | None
    stale_applications: int
    total_catalog: int

from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Table,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


application_platforms = Table(
    "application_platforms",
    Base.metadata,
    Column("application_id", ForeignKey("applications.id", ondelete="CASCADE"), primary_key=True),
    Column("platform_id", ForeignKey("platforms.id", ondelete="CASCADE"), primary_key=True),
    Column("evidence_source", String(255), nullable=True),
)

application_tags = Table(
    "application_tags",
    Base.metadata,
    Column("application_id", ForeignKey("applications.id", ondelete="CASCADE"), primary_key=True),
    Column("tag_id", ForeignKey("tags.id", ondelete="CASCADE"), primary_key=True),
)


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    description: Mapped[str] = mapped_column(Text)
    icon: Mapped[str] = mapped_column(String(50), default="box")
    accent: Mapped[str] = mapped_column(String(20), default="#34d399")
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    applications: Mapped[list["Application"]] = relationship(back_populates="category")


class License(Base):
    __tablename__ = "licenses"

    id: Mapped[int] = mapped_column(primary_key=True)
    spdx_id: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(160))
    osi_approved: Mapped[bool] = mapped_column(Boolean, default=False)
    url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    policy_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    allowed: Mapped[bool] = mapped_column(Boolean, default=True)

    applications: Mapped[list["Application"]] = relationship(back_populates="license")


class Platform(Base):
    __tablename__ = "platforms"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(40), unique=True)
    slug: Mapped[str] = mapped_column(String(40), unique=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    applications: Mapped[list["Application"]] = relationship(
        secondary=application_platforms, back_populates="platforms"
    )


class Tag(Base):
    __tablename__ = "tags"

    id: Mapped[int] = mapped_column(primary_key=True)
    tag_name: Mapped[str] = mapped_column(String(80), unique=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True)

    applications: Mapped[list["Application"]] = relationship(
        secondary=application_tags, back_populates="tags"
    )


class Application(Base):
    __tablename__ = "applications"
    __table_args__ = (
        Index("ix_applications_status_health", "verification_status", "health_status"),
        Index("ix_applications_category_status", "category_id", "verification_status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(160), index=True)
    slug: Mapped[str] = mapped_column(String(180), unique=True, index=True)
    short_description: Mapped[str] = mapped_column(String(300))
    description: Mapped[str] = mapped_column(Text)
    repository_url: Mapped[str] = mapped_column(String(500), unique=True)
    repository_owner: Mapped[str] = mapped_column(String(120))
    repository_name: Mapped[str] = mapped_column(String(160))
    website_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    download_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    docs_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"), index=True)
    license_id: Mapped[int | None] = mapped_column(ForeignKey("licenses.id"), nullable=True, index=True)

    latest_version: Mapped[str | None] = mapped_column(String(100), nullable=True)
    release_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_activity: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    health_status: Mapped[str] = mapped_column(String(30), default="unknown", index=True)
    verification_status: Mapped[str] = mapped_column(String(30), default="quarantined", index=True)
    verification_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    license_evidence: Mapped[str | None] = mapped_column(Text, nullable=True)

    software_types: Mapped[list[str]] = mapped_column(JSON, default=list)
    features: Mapped[list[str]] = mapped_column(JSON, default=list)
    limitations: Mapped[list[str]] = mapped_column(JSON, default=list)
    install_instructions: Mapped[str | None] = mapped_column(Text, nullable=True)

    stars: Mapped[int] = mapped_column(Integer, default=0)
    forks: Mapped[int] = mapped_column(Integer, default=0)
    open_issues: Mapped[int] = mapped_column(Integer, default=0)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False)
    website_ok: Mapped[bool | None] = mapped_column(Boolean, nullable=True)

    source: Mapped[str] = mapped_column(String(40), default="github")
    discovered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    last_checked: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_link_check: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    license_checked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    category: Mapped["Category"] = relationship(back_populates="applications", lazy="joined")
    license: Mapped["License | None"] = relationship(back_populates="applications", lazy="joined")
    platforms: Mapped[list["Platform"]] = relationship(
        secondary=application_platforms, back_populates="applications", lazy="selectin"
    )
    tags: Mapped[list["Tag"]] = relationship(
        secondary=application_tags, back_populates="applications", lazy="selectin"
    )
    releases: Mapped[list["Release"]] = relationship(
        back_populates="application", cascade="all, delete-orphan", lazy="selectin"
    )
    installers: Mapped[list["InstallerAsset"]] = relationship(
        back_populates="application", cascade="all, delete-orphan", lazy="selectin"
    )
    audit_logs: Mapped[list["AuditLog"]] = relationship(
        back_populates="application", cascade="all, delete-orphan"
    )
    ratings: Mapped[list["Rating"]] = relationship(
        back_populates="application", cascade="all, delete-orphan", lazy="selectin"
    )


class Release(Base):
    __tablename__ = "releases"
    __table_args__ = (UniqueConstraint("application_id", "version", name="uq_release_app_version"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id", ondelete="CASCADE"), index=True
    )
    version: Mapped[str] = mapped_column(String(100))
    release_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    application: Mapped["Application"] = relationship(back_populates="releases")


class InstallerAsset(Base):
    """A downloadable installer for one application build.

    Records stay useful even when FreeVault is not allowed to mirror a file:
    ``official`` assets point at the publisher's own URL, while ``mirror``
    assets require an admin to confirm redistribution and record a SHA-256.
    """

    __tablename__ = "installer_assets"
    __table_args__ = (
        UniqueConstraint(
            "application_id",
            "platform",
            "architecture",
            "version",
            name="uq_installer_asset_build",
        ),
        Index("ix_installer_assets_app_status", "application_id", "status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id", ondelete="CASCADE"), index=True
    )
    platform: Mapped[str] = mapped_column(String(20), index=True)
    architecture: Mapped[str] = mapped_column(String(20), default="x64")
    version: Mapped[str] = mapped_column(String(100))
    file_name: Mapped[str] = mapped_column(String(255))

    official_url: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    mirror_url: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    storage: Mapped[str] = mapped_column(String(20), default="official")
    release_tag: Mapped[str | None] = mapped_column(String(120), nullable=True)

    size_bytes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sha256: Mapped[str | None] = mapped_column(String(64), nullable=True)
    content_type: Mapped[str | None] = mapped_column(String(120), nullable=True)

    license_policy: Mapped[str] = mapped_column(String(30), default="official-only")
    redistribution_approved: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(String(20), default="pending", index=True)

    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    application: Mapped["Application"] = relationship(back_populates="installers")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    application_id: Mapped[int | None] = mapped_column(
        ForeignKey("applications.id", ondelete="SET NULL"), nullable=True, index=True
    )
    job_id: Mapped[int | None] = mapped_column(
        ForeignKey("discovery_jobs.id", ondelete="SET NULL"), nullable=True, index=True
    )
    check_type: Mapped[str] = mapped_column(String(60), index=True)
    result: Mapped[str] = mapped_column(String(40), index=True)
    details: Mapped[str | None] = mapped_column(Text, nullable=True)
    checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)

    application: Mapped["Application | None"] = relationship(back_populates="audit_logs")
    job: Mapped["DiscoveryJob | None"] = relationship(back_populates="audit_logs")


class Suggestion(Base):
    __tablename__ = "suggestions"

    id: Mapped[int] = mapped_column(primary_key=True)
    repository_url: Mapped[str] = mapped_column(String(500), index=True)
    repository_full_name: Mapped[str | None] = mapped_column(String(300), nullable=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(30), index=True)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    application_id: Mapped[int | None] = mapped_column(
        ForeignKey("applications.id", ondelete="SET NULL"), nullable=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)

    application: Mapped["Application | None"] = relationship()


class Comment(Base):
    __tablename__ = "comments"

    id: Mapped[int] = mapped_column(primary_key=True)
    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id", ondelete="CASCADE"), index=True
    )
    author_name: Mapped[str] = mapped_column(String(60), default="Anonymous")
    body: Mapped[str] = mapped_column(Text)
    is_hidden: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    ip_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, index=True
    )

    application: Mapped["Application"] = relationship(lazy="joined")


class Rating(Base):
    """An anonymous 1-5 star rating collected for one application.

    ``client_id`` is a random identifier generated by the browser, never a
    user account. It lets the same visitor update a previous rating instead of
    creating duplicates while keeping the feature usable without sign-in.
    """

    __tablename__ = "ratings"
    __table_args__ = (
        UniqueConstraint("application_id", "client_id", name="uq_rating_app_client"),
        Index("ix_ratings_app_created", "application_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id", ondelete="CASCADE"), index=True
    )
    score: Mapped[int] = mapped_column(Integer)
    feedback: Mapped[str | None] = mapped_column(Text, nullable=True)
    client_id: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    source: Mapped[str] = mapped_column(String(30), default="app_page")
    ip_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, index=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    application: Mapped["Application"] = relationship(back_populates="ratings")


class DiscoveryJob(Base):
    __tablename__ = "discovery_jobs"

    id: Mapped[int] = mapped_column(primary_key=True)
    query: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(30), default="running", index=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    repositories_found: Mapped[int] = mapped_column(Integer, default=0)
    projects_published: Mapped[int] = mapped_column(Integer, default=0)
    projects_quarantined: Mapped[int] = mapped_column(Integer, default=0)
    projects_rejected: Mapped[int] = mapped_column(Integer, default=0)
    error_details: Mapped[str | None] = mapped_column(Text, nullable=True)

    audit_logs: Mapped[list["AuditLog"]] = relationship(back_populates="job")

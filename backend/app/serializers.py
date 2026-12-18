from __future__ import annotations

from .direct_downloads import direct_downloads_for
from .models import Application, Category, InstallerAsset, License, Release
from .services.installers import public_installers
from .services.ratings import rating_stats
from .services.trust import build_verification


def category_summary(category: Category) -> dict:
    return {
        "id": category.id,
        "name": category.name,
        "slug": category.slug,
        "icon": category.icon,
        "accent": category.accent,
    }


def license_summary(license_obj: License | None) -> dict | None:
    if license_obj is None:
        return None
    return {
        "id": license_obj.id,
        "spdx_id": license_obj.spdx_id,
        "name": license_obj.name,
        "osi_approved": license_obj.osi_approved,
        "url": license_obj.url,
    }


def release_out(release: Release) -> dict:
    return {
        "id": release.id,
        "version": release.version,
        "release_url": release.release_url,
        "published_at": release.published_at,
        "fetched_at": release.fetched_at,
        "notes": release.notes,
    }


def installer_out(asset: InstallerAsset) -> dict:
    return {
        "id": asset.id,
        "platform": asset.platform,
        "architecture": asset.architecture,
        "version": asset.version,
        "file_name": asset.file_name,
        "size_bytes": asset.size_bytes,
        "sha256": asset.sha256,
        "content_type": asset.content_type,
        "verified_at": asset.verified_at,
        "download_url": f"/api/installers/{asset.id}/download",
    }


def installer_admin_out(asset: InstallerAsset) -> dict:
    data = {
        "id": asset.id,
        "platform": asset.platform,
        "architecture": asset.architecture,
        "version": asset.version,
        "file_name": asset.file_name,
        "size_bytes": asset.size_bytes,
        "sha256": asset.sha256,
        "content_type": asset.content_type,
        "verified_at": asset.verified_at,
        "download_url": f"/api/installers/{asset.id}/download" if asset.id else None,
        "application_id": asset.application_id,
        "application_name": asset.application.name if asset.application else None,
        "application_slug": asset.application.slug if asset.application else None,
        "official_url": asset.official_url,
        "mirror_url": asset.mirror_url,
        "storage": asset.storage,
        "release_tag": asset.release_tag,
        "license_policy": asset.license_policy,
        "redistribution_approved": asset.redistribution_approved,
        "status": asset.status,
        "notes": asset.notes,
        "created_at": asset.created_at,
        "updated_at": asset.updated_at,
    }
    return data


def app_card(app: Application) -> dict:
    rating_average, rating_count = rating_stats(app.ratings or [])
    return {
        "id": app.id,
        "name": app.name,
        "slug": app.slug,
        "short_description": app.short_description,
        "category": category_summary(app.category),
        "license": license_summary(app.license),
        "platforms": [platform.name for platform in sorted(app.platforms, key=lambda p: p.sort_order)],
        "tags": [tag.tag_name for tag in sorted(app.tags, key=lambda tag: tag.tag_name)],
        "software_types": app.software_types or [],
        "health_status": app.health_status,
        "verification_status": app.verification_status,
        "latest_version": app.latest_version,
        "release_date": app.release_date,
        "stars": app.stars,
        "is_featured": app.is_featured,
        "website_url": app.website_url,
        "download_url": app.download_url,
        "repository_url": app.repository_url,
        "discovered_at": app.discovered_at,
        "last_checked": app.last_checked,
        "last_activity": app.last_activity,
        "rating_average": rating_average,
        "rating_count": rating_count,
        "trust": build_verification(app),
    }


def app_detail(app: Application, similar: list[Application] | None = None) -> dict:
    data = app_card(app)
    data.update(
        {
            "description": app.description,
            "features": app.features or [],
            "limitations": app.limitations or [],
            "install_instructions": app.install_instructions,
            "docs_url": app.docs_url,
            "license_evidence": app.license_evidence,
            "verification_note": app.verification_note,
            "forks": app.forks,
            "open_issues": app.open_issues,
            "is_archived": app.is_archived,
            "website_ok": app.website_ok,
            "source": app.source,
            "last_link_check": app.last_link_check,
            "license_checked_at": app.license_checked_at,
            "created_at": app.created_at,
            "updated_at": app.updated_at,
            "releases": [
                release_out(release)
                for release in sorted(
                    app.releases,
                    key=lambda item: item.published_at or item.fetched_at,
                    reverse=True,
                )
            ],
            "installers": [installer_out(asset) for asset in public_installers(app)],
            "direct_downloads": direct_downloads_for(app),
            "similar_apps": [app_card(item) for item in (similar or [])],
        }
    )
    return data


def compared_app(app: Application) -> dict:
    """Compact side-by-side fact sheet for the comparison view."""
    data = app_card(app)
    mirrors = public_installers(app)
    direct = direct_downloads_for(app)
    digests = [asset for asset in mirrors if asset.sha256]
    digests.extend(item for item in direct if item.get("sha256"))
    data.update(
        {
            "description": app.description,
            "features": app.features or [],
            "limitations": app.limitations or [],
            "mirror_count": len(mirrors),
            "direct_download_count": len(direct),
            "checksum_count": len(digests),
        }
    )
    return data

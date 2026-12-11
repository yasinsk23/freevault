"""Deterministic license and project-eligibility policy.

The allowlist is based on OSI-approved SPDX identifiers chosen for FreeVault.
GitHub's legacy license identifiers are normalised using its published mapping
(for example, "GPL-3.0" means "GPL-3.0-only"). Unknown or mixed evidence never
auto-publishes.
"""

from __future__ import annotations

from dataclasses import dataclass, field


SPDX_BASE = "https://spdx.org/licenses"

# SPDX ID -> (human name, OSI approved, license text URL)
LICENSE_CATALOG: dict[str, tuple[str, bool, str]] = {
    "0BSD": ("BSD Zero Clause License", True, f"{SPDX_BASE}/0BSD.html"),
    "AGPL-3.0-only": ("GNU Affero General Public License v3.0 only", True, f"{SPDX_BASE}/AGPL-3.0-only.html"),
    "AGPL-3.0-or-later": ("GNU Affero General Public License v3.0 or later", True, f"{SPDX_BASE}/AGPL-3.0-or-later.html"),
    "Apache-2.0": ("Apache License 2.0", True, f"{SPDX_BASE}/Apache-2.0.html"),
    "Artistic-2.0": ("Artistic License 2.0", True, f"{SPDX_BASE}/Artistic-2.0.html"),
    "BSD-2-Clause": ("BSD 2-Clause \"Simplified\" License", True, f"{SPDX_BASE}/BSD-2-Clause.html"),
    "BSD-3-Clause": ("BSD 3-Clause \"New\" or \"Revised\" License", True, f"{SPDX_BASE}/BSD-3-Clause.html"),
    "BSL-1.0": ("Boost Software License 1.0", True, f"{SPDX_BASE}/BSL-1.0.html"),
    "CC0-1.0": ("Creative Commons Zero v1.0 Universal", True, f"{SPDX_BASE}/CC0-1.0.html"),
    "EPL-2.0": ("Eclipse Public License 2.0", True, f"{SPDX_BASE}/EPL-2.0.html"),
    "GPL-2.0-only": ("GNU General Public License v2.0 only", True, f"{SPDX_BASE}/GPL-2.0-only.html"),
    "GPL-2.0-or-later": ("GNU General Public License v2.0 or later", True, f"{SPDX_BASE}/GPL-2.0-or-later.html"),
    "GPL-3.0-only": ("GNU General Public License v3.0 only", True, f"{SPDX_BASE}/GPL-3.0-only.html"),
    "GPL-3.0-or-later": ("GNU General Public License v3.0 or later", True, f"{SPDX_BASE}/GPL-3.0-or-later.html"),
    "ISC": ("ISC License", True, f"{SPDX_BASE}/ISC.html"),
    "LGPL-2.1-only": ("GNU Lesser General Public License v2.1 only", True, f"{SPDX_BASE}/LGPL-2.1-only.html"),
    "LGPL-2.1-or-later": ("GNU Lesser General Public License v2.1 or later", True, f"{SPDX_BASE}/LGPL-2.1-or-later.html"),
    "LGPL-3.0-only": ("GNU Lesser General Public License v3.0 only", True, f"{SPDX_BASE}/LGPL-3.0-only.html"),
    "LGPL-3.0-or-later": ("GNU Lesser General Public License v3.0 or later", True, f"{SPDX_BASE}/LGPL-3.0-or-later.html"),
    "MIT": ("MIT License", True, f"{SPDX_BASE}/MIT.html"),
    "MPL-2.0": ("Mozilla Public License 2.0", True, f"{SPDX_BASE}/MPL-2.0.html"),
    "PostgreSQL": ("PostgreSQL License", True, f"{SPDX_BASE}/PostgreSQL.html"),
    "PSF-2.0": ("Python Software Foundation License 2.0", True, f"{SPDX_BASE}/PSF-2.0.html"),
    "Unlicense": ("The Unlicense", True, f"{SPDX_BASE}/Unlicense.html"),
    "Zlib": ("zlib License", True, f"{SPDX_BASE}/Zlib.html"),
}

ALLOWED_SPDX = frozenset(LICENSE_CATALOG)

# GitHub sometimes reports SPDX's deprecated identifiers. These are the
# documented meanings used by GitHub's license API.
LICENSE_ALIASES = {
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
    "mit": "MIT",
}

PROPRIETARY_MARKERS = {
    "proprietary",
    "commercial",
    "all rights reserved",
    "eula",
    "closed source",
    "no license",
}

UNKNOWN_LICENSE_MARKERS = {"", "none", "noassertion", "other", "custom", "unknown"}


@dataclass
class LicenseDecision:
    status: str
    spdx_id: str | None
    license_name: str | None
    reason: str
    osi_approved: bool = False


@dataclass
class EligibilityResult:
    status: str
    reasons: list[str] = field(default_factory=list)
    license: LicenseDecision | None = None

    @property
    def published(self) -> bool:
        return self.status == "published"


def normalize_license(raw: str | None) -> str | None:
    if not raw:
        return None
    cleaned = raw.strip()
    if cleaned.lower() in UNKNOWN_LICENSE_MARKERS:
        return None
    return LICENSE_ALIASES.get(cleaned, LICENSE_ALIASES.get(cleaned.lower(), cleaned))


def evaluate_license(
    spdx_id: str | None,
    license_name: str | None = None,
    *,
    conflicting_evidence: bool = False,
) -> LicenseDecision:
    if conflicting_evidence:
        return LicenseDecision(
            status="quarantine",
            spdx_id=normalize_license(spdx_id),
            license_name=license_name,
            reason="License evidence conflicts between repository metadata and license text.",
        )

    raw = (spdx_id or "").strip()
    lowered = raw.lower()
    normalized = normalize_license(raw)

    if not raw or lowered in {"noassertion", "unknown", "none"}:
        return LicenseDecision(
            status="quarantine",
            spdx_id=None,
            license_name=license_name,
            reason="No machine-readable license was found. A human must review the project.",
        )

    if lowered in UNKNOWN_LICENSE_MARKERS or "other" in lowered or "custom" in lowered:
        return LicenseDecision(
            status="quarantine",
            spdx_id=normalized,
            license_name=license_name,
            reason="The license is custom or unclear. Custom terms require human review.",
        )

    if any(marker in lowered for marker in PROPRIETARY_MARKERS):
        return LicenseDecision(
            status="rejected",
            spdx_id=normalized,
            license_name=license_name,
            reason="Proprietary or restricted license terms are not eligible for FreeVault.",
        )

    if normalized not in ALLOWED_SPDX:
        return LicenseDecision(
            status="quarantine",
            spdx_id=normalized,
            license_name=license_name,
            reason="The detected license is not on FreeVault's reviewed allowlist.",
        )

    name, osi, _url = LICENSE_CATALOG[normalized]
    return LicenseDecision(
        status="eligible",
        spdx_id=normalized,
        license_name=license_name or name,
        reason="Recognized OSI-approved open-source license.",
        osi_approved=osi,
    )


def evaluate_repository(
    *,
    is_public: bool,
    archived: bool,
    fork: bool,
    description: str | None,
    spdx_id: str | None,
    license_name: str | None = None,
    has_readme: bool = True,
    has_source_url: bool = True,
    has_platform_evidence: bool = True,
    has_download_evidence: bool = True,
    conflicting_license_evidence: bool = False,
    allow_forks: bool = False,
) -> EligibilityResult:
    """Apply deterministic publishing rules after basic GitHub discovery."""
    reasons: list[str] = []
    license_decision = evaluate_license(
        spdx_id,
        license_name,
        conflicting_evidence=conflicting_license_evidence,
    )

    if not is_public:
        return EligibilityResult("rejected", ["Repository is not publicly accessible."], license_decision)
    if archived:
        return EligibilityResult(
            "rejected",
            ["Repository is archived and cannot be treated as actively maintained."],
            license_decision,
        )
    if fork and not allow_forks:
        reasons.append("Repository is a fork; fork policy requires manual review.")
    if not description or len(description.strip()) < 20:
        reasons.append("Repository description is missing or too short for a beginner-friendly listing.")
    if not has_readme:
        reasons.append("Repository README evidence is unavailable.")
    if not has_source_url:
        reasons.append("No canonical source URL could be established.")
    if not has_platform_evidence:
        reasons.append("No documented platform support could be established.")
    if not has_download_evidence:
        reasons.append("No official release or download page could be established.")

    if license_decision.status == "rejected":
        return EligibilityResult("rejected", [license_decision.reason], license_decision)
    if license_decision.status == "quarantine":
        reasons.append(license_decision.reason)

    if reasons:
        # A rejected project is one that violates a hard policy. Uncertain
        # metadata goes to quarantine instead of being silently published.
        return EligibilityResult("quarantined", reasons, license_decision)

    return EligibilityResult(
        "published",
        ["Public repository, reviewed license, and required metadata verified."],
        license_decision,
    )

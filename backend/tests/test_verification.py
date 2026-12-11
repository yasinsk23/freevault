from app.services.verification import (
    ALLOWED_SPDX,
    evaluate_license,
    evaluate_repository,
    normalize_license,
)


def test_license_aliases_map_to_canonical_spdx_identifiers():
    assert normalize_license("GPL-3.0") == "GPL-3.0-only"
    assert normalize_license("GPL-2.0+") == "GPL-2.0-or-later"
    assert normalize_license("AGPL-3.0") == "AGPL-3.0-only"
    assert normalize_license("mit") == "MIT"
    assert normalize_license("  ") is None
    assert normalize_license("NoAssertion") is None


def test_permissive_licenses_are_eligible():
    decision = evaluate_license("MIT")
    assert decision.status == "eligible"
    assert decision.osi_approved is True
    assert decision.spdx_id == "MIT"

    copyleft = evaluate_license("AGPL-3.0-or-later")
    assert copyleft.status == "eligible"


def test_custom_and_missing_licenses_are_quarantined():
    custom = evaluate_license("Custom")
    assert custom.status == "quarantine"
    assert "custom" in custom.reason.lower()

    missing = evaluate_license(None)
    assert missing.status == "quarantine"
    assert missing.spdx_id is None


def test_proprietary_licenses_are_rejected():
    decision = evaluate_license("All rights reserved")
    assert decision.status == "rejected"


def test_unrecognized_open_source_license_is_quarantined():
    decision = evaluate_license("SSPL-1.0")
    assert decision.status == "quarantine"
    assert "SSPL-1.0" not in ALLOWED_SPDX


def test_conflicting_license_evidence_never_auto_publishes():
    decision = evaluate_license("MIT", conflicting_evidence=True)
    assert decision.status == "quarantine"


def _eligible_repository(**overrides):
    values = {
        "is_public": True,
        "archived": False,
        "fork": False,
        "description": "A beginner-friendly open-source application for editing files.",
        "spdx_id": "MIT",
        "has_readme": True,
        "has_source_url": True,
        "has_platform_evidence": True,
        "has_download_evidence": True,
    }
    values.update(overrides)
    return evaluate_repository(**values)


def test_complete_open_source_repository_is_published():
    result = _eligible_repository()
    assert result.status == "published"
    assert result.published is True


def test_archived_repository_is_rejected_even_with_good_license():
    result = _eligible_repository(archived=True)
    assert result.status == "rejected"


def test_missing_description_is_quarantined_not_published():
    result = _eligible_repository(description="Tiny tool")
    assert result.status == "quarantined"
    assert any("description" in reason.lower() for reason in result.reasons)


def test_forks_require_manual_review():
    result = _eligible_repository(fork=True)
    assert result.status == "quarantined"


def test_unknown_license_metadata_quarantines_repository():
    result = _eligible_repository(spdx_id=None)
    assert result.status == "quarantined"
    assert result.license is not None
    assert result.license.status == "quarantine"


def test_proprietary_repository_is_rejected():
    result = _eligible_repository(spdx_id="Proprietary")
    assert result.status == "rejected"


def test_missing_evidence_quarantines_repository():
    result = _eligible_repository(has_readme=False, has_download_evidence=False)
    assert result.status == "quarantined"
    assert len(result.reasons) >= 2

import { ShieldAlert, ShieldCheck } from "lucide-react";

import { HEALTH_LABELS, TRUST_LABELS } from "../utils";

export function HealthBadge({ status = "unknown", withIcon = true }) {
  const label = HEALTH_LABELS[status] || "Unknown";
  return (
    <span className={`status-badge status-badge--${status}`} title={`Project health: ${label}`}>
      {withIcon && <span className="status-dot" aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
}

export function VerificationBadge({ compact = false }) {
  return (
    <span className="verification-badge">
      <ShieldCheck size={compact ? 13 : 14} aria-hidden="true" />
      <span>{compact ? "Checked" : "License checked"}</span>
    </span>
  );
}

const TRUST_DESCRIPTIONS = {
  verified: "Metadata, license, source links, and file integrity evidence are all recorded.",
  partial: "Core metadata, license, and links are recorded, but file integrity evidence is incomplete.",
  pending: "Some verification checks have not been recorded yet.",
  outdated: "One or more verification checks are older than 45 days.",
  failed: "A required metadata, license, or source check did not pass.",
};

export function TrustBadge({ trust, compact = false }) {
  if (!trust?.status) {
    return <VerificationBadge compact={compact} />;
  }
  const status = trust.status;
  const label = TRUST_LABELS[status] || trust.label || "Verification recorded";
  const Icon = status === "verified" || status === "partial" ? ShieldCheck : ShieldAlert;
  return (
    <span
      className={`trust-badge trust-badge--${status}`}
      title={TRUST_DESCRIPTIONS[status] || trust.label}
    >
      <Icon size={compact ? 13 : 14} aria-hidden="true" />
      <span>{compact && status === "partial" ? "Partial" : label}</span>
    </span>
  );
}

export function AdminStatusBadge({ status }) {
  const label = {
    published: "Published",
    quarantined: "Quarantined",
    rejected: "Rejected",
    running: "Running",
    completed: "Completed",
    completed_with_warnings: "Warnings",
    failed: "Failed",
  }[status] || status;
  return <span className={`admin-status admin-status--${status}`}>{label}</span>;
}

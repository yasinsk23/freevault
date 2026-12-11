import { ShieldCheck } from "lucide-react";

import { HEALTH_LABELS } from "../utils";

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

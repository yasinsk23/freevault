import { ArrowUpRight, Star } from "lucide-react";
import { Link } from "react-router-dom";

import { compactPlatforms } from "../utils";
import AppMark from "./AppMark";
import { HealthBadge, VerificationBadge } from "./StatusBadge";

export default function AppCard({ app, featured = false, compact = false }) {
  const accent = app.category?.accent || "#34d399";
  return (
    <article
      className={`app-card ${featured ? "app-card--featured" : ""} ${compact ? "app-card--compact" : ""}`}
      style={{ "--accent": accent }}
    >
      <Link to={`/apps/${app.slug}`} className="app-card-link" aria-label={`View ${app.name}`}>
        <div className="app-card-top">
          <AppMark app={app} size={compact ? "sm" : "md"} />
          <div className="app-card-badges">
            {app.is_featured && (
              <span className="featured-badge">
                <Star size={11} aria-hidden="true" fill="currentColor" />
                Featured
              </span>
            )}
            <span className="category-pill">{app.category?.name}</span>
          </div>
          <span className="app-card-arrow" aria-hidden="true">
            <ArrowUpRight size={17} />
          </span>
        </div>

        <div className="app-card-body">
          <h3>{app.name}</h3>
          <p>{app.short_description}</p>
        </div>

        <div className="app-card-facts">
          <span className="fact-license">{app.license?.spdx_id || "License review"}</span>
          <span className="fact-separator" aria-hidden="true" />
          <span className="fact-platforms">{compactPlatforms(app.platforms || [])}</span>
        </div>

        <div className="app-card-footer">
          <HealthBadge status={app.health_status} />
          <VerificationBadge compact />
        </div>
      </Link>
    </article>
  );
}

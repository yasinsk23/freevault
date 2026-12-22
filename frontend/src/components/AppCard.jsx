import { ArrowUpRight, Star } from "lucide-react";
import { Link } from "react-router-dom";

import { compactPlatforms, formatDate, safeExternalUrl } from "../utils";
import AppMark from "./AppMark";
import { RatingScore } from "./StarRating";
import { HealthBadge, TrustBadge } from "./StatusBadge";

function publisherLink(app) {
  const website = safeExternalUrl(app.website_url);
  if (website) return { url: website, label: "Official site" };
  const download = safeExternalUrl(app.download_url);
  if (download) return { url: download, label: "Official download" };
  const repository = safeExternalUrl(app.repository_url);
  if (repository) return { url: repository, label: "Official repository" };
  return null;
}

export default function AppCard({ app, featured = false, compact = false }) {
  const accent = app.category?.accent || "#e04a70";
  const publisher = publisherLink(app);
  const checkedDate = app.last_checked ? formatDate(app.last_checked) : "Not recorded";
  return (
    <article
      className={`app-card ${featured ? "app-card--featured" : ""} ${compact ? "app-card--compact" : ""}`}
      style={{ "--accent": accent }}
    >
      <div className="app-card-link">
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
          <h3>
            <Link to={`/apps/${app.slug}`} className="app-card-title-link">
              {app.name}
            </Link>
          </h3>
          <p>{app.short_description}</p>
        </div>

        <div className="app-card-facts">
          <span className="fact-license">{app.license?.spdx_id || "License review"}</span>
          <span className="fact-separator" aria-hidden="true" />
          <span className="fact-platforms">{compactPlatforms(app.platforms || [])}</span>
        </div>

        <div className="app-card-footer">
          <HealthBadge status={app.health_status} />
          <span className="app-card-footer-right">
            <RatingScore
              average={app.rating_average}
              count={app.rating_count}
              compact
            />
            <TrustBadge trust={app.trust} compact />
          </span>
        </div>

        <div className="app-card-meta">
          {publisher ? (
            <a
              className="app-card-publisher"
              href={publisher.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(event) => event.stopPropagation()}
            >
              {publisher.label}
              <ArrowUpRight size={11} aria-hidden="true" />
            </a>
          ) : (
            <span className="app-card-publisher app-card-publisher--missing">
              Official link pending
            </span>
          )}
          <span className="app-card-checked">Checked {checkedDate}</span>
        </div>
      </div>
    </article>
  );
}

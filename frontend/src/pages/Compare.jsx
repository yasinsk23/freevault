import { useMemo } from "react";
import {
  ArrowRight,
  Check,
  ExternalLink,
  Minus,
  Plus,
  Scale,
  ShieldCheck,
  X,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import AppMark from "../components/AppMark";
import { EmptyState, ErrorState, Spinner } from "../components/Feedback";
import { HealthBadge, TrustBadge } from "../components/StatusBadge";
import { useApiQuery, usePageMeta } from "../hooks/useApps";
import { getCompare } from "../services/api";
import { formatCount, formatDate, pluralize, safeExternalUrl } from "../utils";

function publisherLink(app) {
  const website = safeExternalUrl(app.website_url);
  if (website) return { url: website, label: "Official site" };
  const download = safeExternalUrl(app.download_url);
  if (download) return { url: download, label: "Official download" };
  const repository = safeExternalUrl(app.repository_url);
  if (repository) return { url: repository, label: "Official repository" };
  return null;
}

function FactList({ items }) {
  if (!items?.length) return <span className="compare-empty">Not recorded</span>;
  return (
    <ul className="compare-list">
      {items.slice(0, 4).map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function CompareCell({ children }) {
  return <td>{children}</td>;
}

export default function Compare() {
  usePageMeta(
    "Compare applications",
    "Compare open-source applications side by side on license, platforms, verification evidence, downloads, and trade-offs.",
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const slugs = useMemo(() => {
    const seen = new Set();
    return (searchParams.get("slugs") || "")
      .split(",")
      .map((slug) => slug.trim())
      .filter((slug) => {
        if (!slug || seen.has(slug)) return false;
        seen.add(slug);
        return true;
      })
      .slice(0, 4);
  }, [searchParams]);
  const slugKey = slugs.join(",");
  const { data, loading, error, reload } = useApiQuery(
    (signal) => getCompare(slugKey, signal),
    [slugKey],
    { enabled: slugs.length >= 2 },
  );

  const updateSlugs = (nextSlugs) => {
    const next = new URLSearchParams(searchParams);
    if (nextSlugs.length) next.set("slugs", nextSlugs.join(","));
    else next.delete("slugs");
    setSearchParams(next);
  };

  const removeSlug = (slug) => updateSlugs(slugs.filter((item) => item !== slug));
  const items = data?.items || [];

  return (
    <main id="main-content" className="app-main compare-page">
      <section className="page-hero">
        <div className="shell">
          <div className="page-kicker">
            <span className="kicker-line" />
            Side by side
          </div>
          <div className="compare-hero-row">
            <div>
              <h1>Compare before you switch.</h1>
              <p>
                Line up two to four verified applications on license, platform support,
                verification evidence, download provenance, and honest limitations.
              </p>
            </div>
            <div className="compare-hero-icon" aria-hidden="true">
              <Scale size={26} />
            </div>
          </div>
        </div>
      </section>

      <section className="shell section" aria-labelledby="compare-heading">
        {slugs.length < 2 && (
          <EmptyState
            title="Pick at least two applications to compare."
            copy="Add apps by choosing a pair from the switch list or the Similar applications section on any app page. You can compare up to four apps at once."
            showSearchIcon={false}
            action={
              <div className="compare-empty-actions">
                <Link to="/alternatives" className="button">
                  Browse alternatives <ArrowRight size={15} />
                </Link>
                <Link to="/explore" className="button button--secondary">
                  Explore catalog <ArrowRight size={15} />
                </Link>
              </div>
            }
          />
        )}

        {slugs.length >= 2 && error && (
          <div className="compare-error">
            <ErrorState error={error} onRetry={reload} />
            <div className="compare-error-actions">
              <Link to="/alternatives" className="button button--secondary">
                Choose another pair
              </Link>
              <button
                type="button"
                className="button button--ghost"
                onClick={() => updateSlugs([])}
              >
                Clear comparison
              </button>
            </div>
          </div>
        )}

        {slugs.length >= 2 && loading && !data && (
          <div className="detail-loading">
            <Spinner label="Building comparison" />
            <p>Lining up the facts…</p>
          </div>
        )}

        {slugs.length >= 2 && !error && data && (
          <>
            <div className="compare-summary">
              <div>
                <h2 id="compare-heading">
                  Comparing {pluralize(items.length, "application")}
                </h2>
                <p>
                  Shared facts are highlighted from stored catalog metadata. Every cell links
                  back to the full listing and its evidence.
                </p>
              </div>
              <Link to="/alternatives" className="text-link">
                <Plus size={14} aria-hidden="true" /> Pick a different pair
              </Link>
            </div>

            {(data.shared_platforms?.length > 0 ||
              data.shared_software_types?.length > 0 ||
              data.shared_tags?.length > 0) && (
              <div className="compare-shared" aria-label="Shared characteristics">
                <span className="compare-shared-label">
                  <Check size={13} aria-hidden="true" /> In common
                </span>
                {(data.shared_platforms || []).map((platform) => (
                  <span className="compare-shared-pill" key={`platform-${platform}`}>
                    {platform}
                  </span>
                ))}
                {(data.shared_software_types || []).map((type) => (
                  <span className="compare-shared-pill" key={`type-${type}`}>
                    {type}
                  </span>
                ))}
                {(data.shared_tags || []).slice(0, 6).map((tag) => (
                  <span className="compare-shared-pill" key={`tag-${tag}`}>
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            <div className="compare-table-wrap">
              <table className="compare-table">
                <caption className="sr-only">
                  Side-by-side comparison of {items.map((item) => item.name).join(", ")}
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className="compare-row-label">
                      Application
                    </th>
                    {items.map((app) => (
                      <th scope="col" key={app.slug}>
                        <div className="compare-app-head">
                          <AppMark app={app} size="md" />
                          <div>
                            <Link to={`/apps/${app.slug}`} className="compare-app-name">
                              {app.name}
                            </Link>
                            <span>{app.category?.name}</span>
                          </div>
                          <button
                            type="button"
                            className="compare-remove"
                            onClick={() => removeSlug(app.slug)}
                            aria-label={`Remove ${app.name} from comparison`}
                          >
                            <X size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">License</th>
                    {items.map((app) => (
                      <CompareCell key={app.slug}>
                        {app.license ? `${app.license.spdx_id}` : "Under review"}
                      </CompareCell>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Official publisher</th>
                    {items.map((app) => {
                      const publisher = publisherLink(app);
                      return (
                        <CompareCell key={app.slug}>
                          {publisher ? (
                            <a
                              href={publisher.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-link"
                            >
                              {publisher.label} <ExternalLink size={12} />
                            </a>
                          ) : (
                            "Not recorded"
                          )}
                        </CompareCell>
                      );
                    })}
                  </tr>
                  <tr>
                    <th scope="row">Last checked</th>
                    {items.map((app) => (
                      <CompareCell key={app.slug}>
                        {app.last_checked ? formatDate(app.last_checked) : "Not recorded"}
                      </CompareCell>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Platforms</th>
                    {items.map((app) => (
                      <CompareCell key={app.slug}>
                        {(app.platforms || []).join(", ") || "Not recorded"}
                      </CompareCell>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Software type</th>
                    {items.map((app) => (
                      <CompareCell key={app.slug}>
                        {(app.software_types || []).join(", ") || "Not recorded"}
                      </CompareCell>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Project health</th>
                    {items.map((app) => (
                      <CompareCell key={app.slug}>
                        <HealthBadge status={app.health_status} />
                      </CompareCell>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Verification evidence</th>
                    {items.map((app) => (
                      <CompareCell key={app.slug}>
                        <div className="compare-trust">
                          <TrustBadge trust={app.trust} />
                          <Link to={`/apps/${app.slug}`} className="text-link">
                            Inspect evidence <ArrowRight size={12} />
                          </Link>
                        </div>
                      </CompareCell>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Latest version</th>
                    {items.map((app) => (
                      <CompareCell key={app.slug}>
                        {app.latest_version || "Not recorded"}
                        {app.release_date && (
                          <small className="compare-sub">{formatDate(app.release_date)}</small>
                        )}
                      </CompareCell>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Download records</th>
                    {items.map((app) => (
                      <CompareCell key={app.slug}>
                        <div className="compare-downloads">
                          <span>{pluralize(app.mirror_count || 0, "verified mirror")}</span>
                          <span>{pluralize(app.direct_download_count || 0, "direct link")}</span>
                          <span>{pluralize(app.checksum_count || 0, "published SHA-256")}</span>
                        </div>
                      </CompareCell>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Community signal</th>
                    {items.map((app) => (
                      <CompareCell key={app.slug}>
                        {app.stars ? `${formatCount(app.stars)} GitHub stars` : "Official project"}
                      </CompareCell>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">What it does well</th>
                    {items.map((app) => (
                      <CompareCell key={app.slug}>
                        <FactList items={app.features} />
                      </CompareCell>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Honest limitations</th>
                    {items.map((app) => (
                      <CompareCell key={app.slug}>
                        <FactList items={app.limitations} />
                      </CompareCell>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">Take action</th>
                    {items.map((app) => (
                      <CompareCell key={app.slug}>
                        <div className="compare-actions">
                          <Link to={`/apps/${app.slug}`} className="button button--small">
                            Open listing <ArrowRight size={14} />
                          </Link>
                          {safeExternalUrl(app.website_url) && (
                            <a
                              className="text-link"
                              href={safeExternalUrl(app.website_url)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Website <ExternalLink size={12} />
                            </a>
                          )}
                        </div>
                      </CompareCell>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="results-note">
              <ShieldCheck size={14} aria-hidden="true" />
              Comparisons use recorded metadata only. FreeVault does not benchmark performance
              or declare one application universally better.
            </p>
          </>
        )}

        {slugs.length === 1 && !data && (
          <div className="compare-single-note">
            <Minus size={15} aria-hidden="true" />
            One application selected. Add a second from the switch list or an app page.
          </div>
        )}
      </section>
    </main>
  );
}

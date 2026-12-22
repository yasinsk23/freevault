import { AlertTriangle, ArrowRight, ArrowUpRight, Repeat2, Scale } from "lucide-react";
import { Link } from "react-router-dom";

import AppMark from "../components/AppMark";
import { AppGridSkeleton, ErrorState, SectionHeader } from "../components/Feedback";
import { TrustBadge } from "../components/StatusBadge";
import { useApiQuery, usePageMeta } from "../hooks/useApps";
import { getAlternatives } from "../services/api";
import { formatCount } from "../utils";

export default function Alternatives() {
  usePageMeta(
    "Open-source alternatives to paid software",
    "Honest, verified open-source alternatives to Photoshop, Office, Notion, Premiere Pro, and more.",
  );
  const { data, loading, error, reload } = useApiQuery(
    (signal) => getAlternatives(signal),
    [],
  );
  const groups = data || [];

  return (
    <main id="main-content" className="app-main alternatives-page">
      <section className="page-hero">
        <div className="shell">
          <div className="page-kicker">
            <span className="kicker-line" />
            The switch list
          </div>
          <div className="alternatives-hero">
            <div>
              <h1>
                Still paying for software<br />
                you could <span>own?</span>
              </h1>
              <p>
                These are honest, verified open-source alternatives to tools you may already
                pay for. Every suggestion includes the trade-offs—not just the pitch.
              </p>
            </div>
            <div className="switch-diagram" aria-hidden="true">
              <span className="switch-node switch-node--paid">Paid app</span>
              <span className="switch-arrow"><Repeat2 size={20} /></span>
              <span className="switch-node switch-node--free">Open source</span>
            </div>
          </div>
          <div className="alternatives-note">
            <AlertTriangle size={15} aria-hidden="true" />
            <p>
              An alternative is not a clone. File formats, workflows, and advanced features
              differ. FreeVault shows limitations on every listing so you can judge the fit.
            </p>
          </div>
        </div>
      </section>

      <section className="shell section" aria-labelledby="switch-list-heading">
        <SectionHeader
          id="switch-list-heading"
          eyebrow="Paid → open"
          title="Find your replacement."
          copy="Matched from real tags on verified listings across the entire catalog. If a switch is not listed yet, the catalog may not have a reviewed option for it."
          action={<Link to="/explore" className="text-link">Explore the full catalog <ArrowRight size={14} /></Link>}
        />
        {error && <ErrorState error={error} onRetry={reload} />}
        {loading && <AppGridSkeleton count={4} />}
        {!loading && !error && (
          <div className="switch-list">
            {groups.map((group) => (
              <article className="switch-row" key={group.product}>
                <div className="switch-row-from">
                  <span className="switch-from-label">Instead of</span>
                  <h2>{group.product}</h2>
                  <p>{group.summary}</p>
                  {group.apps.length >= 2 && (
                    <Link
                      to={`/compare?slugs=${encodeURIComponent(group.apps[0].slug)},${encodeURIComponent(group.apps[1].slug)}`}
                      className="text-link switch-compare-link"
                    >
                      <Scale size={14} aria-hidden="true" /> Compare{" "}
                      {group.apps[0].name} vs {group.apps[1].name}
                    </Link>
                  )}
                </div>
                <span className="switch-row-arrow" aria-hidden="true">
                  <ArrowRight size={18} />
                </span>
                <div className="switch-row-to">
                  {group.apps.length === 0 ? (
                    <p className="switch-no-match">
                      No reviewed alternative yet.{" "}
                      <Link to={`/explore?q=${encodeURIComponent(group.summary)}`} className="text-link">
                        Search the catalog
                      </Link>
                    </p>
                  ) : (
                    group.apps.slice(0, 3).map((app) => {
                      const publisherUrl =
                        app.website_url || app.download_url || app.repository_url || "";
                      return (
                        <div className="switch-app" key={app.slug}>
                          <AppMark app={app} size="sm" />
                          <div>
                            <Link to={`/apps/${app.slug}`}>
                              <strong>{app.name}</strong>
                            </Link>
                            <span>
                              {app.license?.spdx_id} · {app.platforms?.slice(0, 2).join(" · ")} ·
                              Checked {formatDate(app.last_checked)}
                            </span>
                            <TrustBadge trust={app.trust} compact />
                            {publisherUrl ? (
                              <a
                                className="switch-publisher"
                                href={publisherUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Official source <ArrowUpRight size={12} aria-hidden="true" />
                              </a>
                            ) : (
                              <span>Official link pending</span>
                            )}
                          </div>
                          {app.stars > 0 && (
                            <span className="switch-stars">{formatCount(app.stars)} stars</span>
                          )}
                          <ArrowUpRight size={15} aria-hidden="true" />
                        </div>
                      );
                    })
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="shell section">
        <div className="category-help">
          <div className="category-help-icon"><Repeat2 size={22} /></div>
          <div>
            <h2>Missing a switch you need?</h2>
            <p>
              Tell us which paid app you want to replace. Suggestions help decide which
              projects to review next, but a project still has to pass license checks.
            </p>
          </div>
          <Link to="/suggest" className="button button--secondary">
            Suggest an app <ArrowRight size={15} />
          </Link>
        </div>
      </section>
    </main>
  );
}

import { ArrowRight, CalendarDays, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";

import AppCard from "../components/AppCard";
import { AppGridSkeleton, ErrorState, SectionHeader } from "../components/Feedback";
import { useApiQuery, usePageMeta } from "../hooks/useApps";
import { getApiHealth, getRecent } from "../services/api";
import { formatDate, pluralize } from "../utils";

export default function Recent() {
  usePageMeta(
    "Recently added",
    "The newest applications to enter FreeVault after license and source verification.",
  );
  const { data, loading, error, reload } = useApiQuery(
    (signal) =>
      Promise.all([getRecent(20, signal), getApiHealth(signal)]).then(([apps, health]) => ({
        apps,
        health,
      })),
    [],
  );
  const apps = data?.apps || [];

  return (
    <main id="main-content" className="app-main recent-page">
      <section className="page-hero">
        <div className="shell">
          <div className="page-kicker">
            <span className="kicker-line" />
            Fresh in the vault
          </div>
          <div className="recent-heading-row">
            <div>
              <h1>Recently added.</h1>
              <p>
                New tools enter the catalog only after their license, official source, and
                basic project signals check out. Here is what arrived most recently.
              </p>
            </div>
            <div className="recent-hero-stat">
              <CalendarDays size={18} aria-hidden="true" />
              <strong>{loading ? "—" : apps.length}</strong>
              <span>newest listings</span>
            </div>
          </div>
        </div>
      </section>

      <section className="shell section" aria-labelledby="recent-list-heading">
        <SectionHeader
          id="recent-list-heading"
          eyebrow="New arrivals"
          title="The latest verified additions."
          copy={
            data?.health?.catalog?.published
              ? `${pluralize(data.health.catalog.published, "application")} currently published across the whole vault.`
              : "Every listing shown here passed the same eligibility checks as the rest of the catalog."
          }
          action={<Link to="/explore?sort=newest" className="text-link">Open in catalog <ArrowRight size={14} /></Link>}
        />
        {error && <ErrorState error={error} onRetry={reload} />}
        {loading && <AppGridSkeleton count={9} />}
        {!loading && !error && (
          <div className="app-grid">
            {apps.map((app, index) => (
              <div className="recent-card-wrap" key={app.slug}>
                <span className="recent-order">{String(index + 1).padStart(2, "0")}</span>
                <AppCard app={app} />
                <p className="recent-added">
                  <Sparkles size={12} aria-hidden="true" />
                  Added {formatDate(app.discovered_at)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="shell section">
        <div className="category-help">
          <div className="category-help-icon"><Sparkles size={22} /></div>
          <div>
            <h2>Discovery runs every day.</h2>
            <p>
              The automated scout looks at official repositories, but nothing is published
              without passing deterministic eligibility rules. Uncertain projects stay in
              quarantine.
            </p>
          </div>
          <Link to="/about" className="button button--secondary">
            Read the standards <ArrowRight size={15} />
          </Link>
        </div>
      </section>
    </main>
  );
}

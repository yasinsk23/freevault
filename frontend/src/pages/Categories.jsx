import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Boxes } from "lucide-react";
import { Link } from "react-router-dom";

import CategoryCard from "../components/CategoryCard";
import { AppGridSkeleton, ErrorState, SectionHeader, TextLink } from "../components/Feedback";
import { useApiQuery, usePageMeta } from "../hooks/useApps";
import { getApiHealth, getCategories } from "../services/api";
import { loadCatalogueSummary } from "../services/catalogue";
import { formatDate, pluralize } from "../utils";

export default function Categories() {
  usePageMeta(
    "Browse by category",
    "Eight focused categories of free and open-source software, from AI tools to everyday utilities.",
  );
  const categoriesQuery = useApiQuery((signal) => getCategories(signal), []);
  const healthQuery = useApiQuery((signal) => getApiHealth(signal), []);
  const [snapshot, setSnapshot] = useState(null);

  useEffect(() => {
    let active = true;
    loadCatalogueSummary()
      .then((payload) => {
        if (active) setSnapshot(payload);
      })
      .catch(() => {
        // The live API remains the primary source if the snapshot is missing.
      });
    return () => {
      active = false;
    };
  }, []);

  const categories = categoriesQuery.data || snapshot?.categories || [];
  const published =
    healthQuery.data?.catalog?.published || snapshot?.catalog?.published || 0;
  const queries = [categoriesQuery, healthQuery];
  const firstError = queries.find((query) => query.error)?.error || null;
  const reload = () => queries.forEach((query) => query.reload());
  const loading = categories.length === 0 && (categoriesQuery.loading || !snapshot);
  const usingSnapshot = Boolean(snapshot) && queries.some((query) => query.error);
  const error = firstError && !snapshot ? firstError : null;

  return (
    <main id="main-content" className="app-main categories-page">
      <section className="page-hero">
        <div className="shell">
          <div className="page-kicker">
            <span className="kicker-line" />
            Browse by need
          </div>
          <div className="categories-hero-grid">
            <div>
              <h1>Start with the thing you need to do.</h1>
              <p>
                Every category is a small, curated shelf—not a dump of everything on the
                internet. Pick a lane and we will show you tools that passed verification.
              </p>
            </div>
            <div className="categories-hero-aside">
              <div className="hero-stat-block">
                <Link to="/explore" className="hero-stat-link" aria-label="Browse all verified applications">
                  <strong>{published || "—"}</strong>
                  <span>verified applications</span>
                </Link>
              </div>
              <div className="hero-stat-block">
                <strong>{categories.length || "8"}</strong>
                <span>focused categories</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="shell section" aria-labelledby="all-categories-heading">
        <SectionHeader
          id="all-categories-heading"
          eyebrow="The shelves"
          title="What are you trying to do?"
          copy="Choose the closest match. You can always refine by platform, license, and health inside the catalog."
          action={<TextLink to="/explore">Browse everything <ArrowRight size={14} /></TextLink>}
        />
        {error && <ErrorState error={error} onRetry={reload} />}
        {usingSnapshot && (
          <div className="snapshot-notice" role="status">
            <span>
              Live catalog data is catching up. Showing the cached snapshot from{" "}
              {formatDate(snapshot.generated_at)} while categories refresh.
            </span>
            <button type="button" className="button button--ghost button--small" onClick={reload}>
              Retry live data
            </button>
          </div>
        )}
        {loading && <AppGridSkeleton count={6} />}
        {!loading && !error && (
          <div className="category-grid category-grid--page">
            {categories.map((category) => (
              <CategoryCard key={category.slug} category={category} />
            ))}
          </div>
        )}
      </section>

      <section className="shell section">
        <div className="category-help">
          <div className="category-help-icon"><Boxes size={22} /></div>
          <div>
            <h2>Not sure where something belongs?</h2>
            <p>
              Search the full catalog instead. Try a use case like “video editor” or the
              name of a paid app you want to replace.
            </p>
          </div>
          <Link to="/explore" className="button button--secondary">
            Search all apps <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      <section className="shell section section--quiet-stat">
        <p>
          {pluralize(categories.length, "category", "categories")} ·{" "}
          {pluralize(published || 0, "published application")} · 0 paid placements
          <a
            href="https://spdx.org/licenses/"
            target="_blank"
            rel="noreferrer"
            className="text-link"
          >
            SPDX license reference <ArrowUpRight size={13} />
          </a>
        </p>
      </section>
    </main>
  );
}

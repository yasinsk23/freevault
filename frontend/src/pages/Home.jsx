import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Boxes,
  Check,
  Clock3,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import AppMark from "../components/AppMark";
import AppCard from "../components/AppCard";
import CategoryCard from "../components/CategoryCard";
import {
  AppGridSkeleton,
  ErrorState,
  SectionHeader,
  TextLink,
} from "../components/Feedback";
import SearchBar from "../components/SearchBar";
import { HealthBadge } from "../components/StatusBadge";
import { useApiQuery, usePageMeta } from "../hooks/useApps";
import {
  getApiHealth,
  getCategories,
  getFeatured,
  getFilters,
  getRecent,
  getUpdated,
} from "../services/api";
import { loadCatalogueSummary } from "../services/catalogue";
import { formatDate, formatRelativeDate, pluralize } from "../utils";

const POPULAR_SEARCHES = [
  { label: "Photoshop alternative", query: "photoshop alternative" },
  { label: "Free video editor", query: "video editing" },
  { label: "Local AI", query: "local ai" },
  { label: "Password manager", query: "password manager" },
];

function HeroVisual({ apps = [] }) {
  const spotlight = apps[0];
  const miniApps = apps.slice(1, 3);
  return (
    <div className="hero-visual" aria-hidden="true">
      <div className="hero-window">
        <div className="hero-window-bar">
          <span className="window-dots">
            <i />
            <i />
            <i />
          </span>
          <span className="window-title">freevault / curated</span>
          <BadgeCheck size={15} className="window-check" />
        </div>
        <div className="hero-window-body">
          {spotlight ? (
            <>
              <div className="spotlight-card">
                <div className="spotlight-head">
                  <AppMark app={spotlight} size="lg" />
                  <div>
                    <span className="tight-label">Editor&apos;s pick</span>
                    <h3>{spotlight.name}</h3>
                    <p>{spotlight.category?.name}</p>
                  </div>
                </div>
                <p className="spotlight-copy">{spotlight.short_description}</p>
                <div className="spotlight-facts">
                  <span>{spotlight.license?.spdx_id}</span>
                  <span>{spotlight.platforms?.slice(0, 2).join(" · ")}</span>
                </div>
              </div>
              <div className="mini-stack">
                {miniApps.map((app) => (
                  <div className="mini-app" key={app.slug}>
                    <AppMark app={app} size="sm" />
                    <div>
                      <strong>{app.name}</strong>
                      <span>{app.category?.name}</span>
                    </div>
                    <BadgeCheck size={14} />
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="hero-window-skeleton">
              <span className="skeleton skeleton-mark" />
              <span className="skeleton skeleton-title" />
              <span className="skeleton skeleton-line" />
              <span className="skeleton skeleton-line skeleton-line--short" />
            </div>
          )}
        </div>
        <div className="hero-window-foot">
          <span>Every listing source-linked</span>
          <span className="live-label">
            <span className="live-dot" /> Verified
          </span>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  usePageMeta(
    "Free & Open-Source Software Catalog",
    "FreeVault is a curated, verified catalog of genuinely free and open-source software with clear licenses, official links, and beginner-friendly explanations.",
  );
  const navigate = useNavigate();
  const featuredQuery = useApiQuery((signal) => getFeatured(6, signal), []);
  const recentQuery = useApiQuery((signal) => getRecent(6, signal), []);
  const updatedQuery = useApiQuery((signal) => getUpdated(6, signal), []);
  const categoriesQuery = useApiQuery((signal) => getCategories(signal), []);
  const filtersQuery = useApiQuery((signal) => getFilters(signal), []);
  const healthQuery = useApiQuery((signal) => getApiHealth(signal), []);
  const [snapshot, setSnapshot] = useState(null);

  useEffect(() => {
    let active = true;
    loadCatalogueSummary()
      .then((payload) => {
        if (active) setSnapshot(payload);
      })
      .catch(() => {
        // The API can still populate every section if the snapshot is missing.
      });
    return () => {
      active = false;
    };
  }, []);

  const queries = [featuredQuery, recentQuery, updatedQuery, categoriesQuery, filtersQuery, healthQuery];
  const firstError = queries.find((query) => query.error)?.error || null;
  const reload = () => queries.forEach((query) => query.reload());
  const featured = featuredQuery.data || snapshot?.featured || [];
  const recent = recentQuery.data || snapshot?.recent || [];
  const updated = updatedQuery.data || snapshot?.updated || [];
  const categories = categoriesQuery.data || snapshot?.categories || [];
  const appCount =
    healthQuery.data?.catalog?.published || snapshot?.catalog?.published || 0;
  const licenseCount =
    filtersQuery.data?.licenses?.length || snapshot?.filters?.licenses?.length || 0;
  const usingSnapshot = Boolean(snapshot) && queries.some((query) => query.error);
  const error = firstError && !snapshot ? firstError : null;

  const search = (term) => {
    navigate(term ? `/explore?q=${encodeURIComponent(term)}` : "/explore");
  };

  return (
    <main id="main-content" className="app-main home-page">
      <section className="hero">
        <div className="shell hero-grid">
          <div className="hero-copy">
            <div className="eyebrow-pill">
              Open source, without the homework
            </div>
            <h1>
              Discover more.
              <br />
              Pay less. <span>Use open source.</span>
            </h1>
            <p className="hero-lede">
              FreeVault is a curated vault of genuinely free software—verified, explained in
              plain English, and linked straight to the official source.
            </p>

            <SearchBar
              size="lg"
              placeholder={
                appCount
                  ? `Search ${appCount} open-source apps…`
                  : "Search free and open-source apps…"
              }
              onSubmit={search}
              className="hero-search"
            />

            <div className="popular-searches" aria-label="Popular searches">
              <span>Popular:</span>
              {POPULAR_SEARCHES.map((item) => (
                <button
                  type="button"
                  key={item.label}
                  className="quick-search"
                  onClick={() => search(item.query)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="hero-trust">
              <span>
                <BadgeCheck size={15} aria-hidden="true" /> Metadata-verified listings
              </span>
              <span>
                <ShieldCheck size={15} aria-hidden="true" /> No account required
              </span>
              <span>
                <Clock3 size={15} aria-hidden="true" /> Continuously monitored
              </span>
            </div>
          </div>

          <HeroVisual apps={featured} />
        </div>

        <div className="shell hero-stats">
          <div className="hero-stat-block">
            <Link to="/explore" className="hero-stat-link" aria-label="Browse all curated applications">
              <strong>{appCount || "—"}</strong>
              <span>curated applications</span>
            </Link>
          </div>
          <div>
            <strong>{categories.length || "—"}</strong>
            <span>software categories</span>
          </div>
          <div>
            <strong>{licenseCount || "—"}</strong>
            <span>license types reviewed</span>
          </div>
          <div>
            <strong>0</strong>
            <span>paywalls in the way</span>
          </div>
        </div>
      </section>

      <div className="shell">
        {error && (
          <div className="home-error">
            <ErrorState error={error} onRetry={reload} />
          </div>
        )}
        {usingSnapshot && (
          <div className="snapshot-notice" role="status">
            <span>
              Live catalog data is catching up. Showing the cached snapshot from{" "}
              {formatDate(snapshot.generated_at)} while sections update.
            </span>
            <button type="button" className="button button--ghost button--small" onClick={reload}>
              Retry live data
            </button>
          </div>
        )}

        <section className="section" aria-labelledby="featured-heading">
          <SectionHeader
            id="featured-heading"
            eyebrow="The shortlist"
            title="Apps worth opening today."
            copy="A handful of standout tools our reviewers would happily install first."
            action={<TextLink to="/explore">See all applications <ArrowRight size={15} /></TextLink>}
          />
          {(featuredQuery.loading && featured.length === 0) ? (
            <AppGridSkeleton count={6} />
          ) : (
            <div className="app-grid">
              {featured.map((app) => (
                <AppCard app={app} key={app.slug} featured />
              ))}
            </div>
          )}
        </section>

        <section className="section section--categories" aria-labelledby="categories-heading">
          <SectionHeader
            id="categories-heading"
            eyebrow="Browse by need"
            title="Start with the thing you need to do."
            copy="Focused categories, no developer knowledge required."
            action={<TextLink to="/categories">All categories <ArrowRight size={15} /></TextLink>}
          />
          <div className="category-grid">
            {categories.map((category) => (
              <CategoryCard key={category.slug} category={category} />
            ))}
          </div>
        </section>

        <section className="section" aria-labelledby="recent-heading">
          <SectionHeader
            id="recent-heading"
            eyebrow="Fresh in the vault"
            title="Recently discovered."
            copy="New tools enter the catalog only after their license and source evidence check out."
            action={<TextLink to="/recent">View recently added <ArrowRight size={15} /></TextLink>}
          />
          {(recentQuery.loading && recent.length === 0) ? (
            <AppGridSkeleton count={3} />
          ) : (
            <div className="app-row">
              {recent.map((app) => (
                <AppCard app={app} compact key={app.slug} />
              ))}
            </div>
          )}
        </section>

        <section className="section section--releases" aria-labelledby="updated-heading">
          <div className="release-layout">
            <div className="release-intro">
              <p className="eyebrow">Release radar</p>
              <h2 id="updated-heading">The catalog is alive.</h2>
              <p>
                Versions and project health are checked on a schedule. Here is what moved
                recently—with the date we saw it.
              </p>
              <Link to="/explore?sort=updated" className="text-link">
                Browse recently updated <ArrowRight size={15} />
              </Link>
              <Link to="/releases" className="text-link">
                Open Release Radar <ArrowRight size={15} />
              </Link>
            </div>
            <div className="release-list">
              {updated.map((app) => {
                const publisherUrl =
                  app.website_url || app.download_url || app.repository_url || "";
                return (
                  <div className="release-item" key={app.slug}>
                    <AppMark app={app} size="sm" />
                    <div className="release-name">
                      <Link to={`/apps/${app.slug}`}>
                        <strong>{app.name}</strong>
                      </Link>
                      <span>{app.category?.name}</span>
                    </div>
                    <div className="release-version">
                      <strong>{app.latest_version ? `v${app.latest_version}` : "Tracked"}</strong>
                      <span>
                        {app.license?.spdx_id || "License review"} · Checked{" "}
                        {formatDate(app.last_checked)}
                      </span>
                    </div>
                    {publisherUrl ? (
                      <a
                        className="text-link release-publisher"
                        href={publisherUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Official source <ArrowUpRight size={13} aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="release-publisher">Official link pending</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="section section--switch" aria-labelledby="switch-heading">
          <div className="switch-card">
            <div className="switch-glow" aria-hidden="true" />
            <div className="switch-copy">
              <p className="eyebrow">The switch list</p>
              <h2 id="switch-heading">Still paying for software you could own?</h2>
              <p>
                Explore honest, evidence-backed alternatives to Photoshop, Office,
                Notion, Premiere Pro, and more. We always show the trade-offs.
              </p>
              <Link to="/alternatives" className="button">
                Browse alternatives
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <div className="switch-picks" aria-label="Example software alternatives">
              <Link to="/apps/gimp" className="switch-pick">
                <span>Photoshop</span>
                <ArrowRight size={14} aria-hidden="true" />
                <strong>GIMP</strong>
              </Link>
              <Link to="/apps/libreoffice" className="switch-pick">
                <span>Microsoft Office</span>
                <ArrowRight size={14} aria-hidden="true" />
                <strong>LibreOffice</strong>
              </Link>
              <Link to="/apps/appflowy" className="switch-pick">
                <span>Notion</span>
                <ArrowRight size={14} aria-hidden="true" />
                <strong>AppFlowy</strong>
              </Link>
              <Link to="/apps/kdenlive" className="switch-pick">
                <span>Premiere Pro</span>
                <ArrowRight size={14} aria-hidden="true" />
                <strong>Kdenlive</strong>
              </Link>
            </div>
          </div>
        </section>

        <section className="section section--verification" aria-labelledby="verification-heading">
          <div className="verification-grid">
            <div className="verification-copy">
              <p className="eyebrow">Trust, made legible</p>
              <h2 id="verification-heading">
                We don&apos;t call software safe. We show you what we checked.
              </h2>
              <p>
                FreeVault is a discovery tool, not a security guarantee. Every listing
                makes its evidence visible so you can decide for yourself.
              </p>
              <div className="promise-list">
                <span><Check size={14} /> No trial disguised as freeware</span>
                <span><Check size={14} /> No AI approval of projects</span>
                <span><Check size={14} /> No software binaries executed</span>
              </div>
              <Link to="/about" className="text-link">
                Read our verification standards <ArrowRight size={15} />
              </Link>
            </div>
            <div className="verification-steps">
              <article>
                <span className="step-number">01</span>
                <div className="step-icon"><Sparkles size={19} /></div>
                <h3>Discover</h3>
                <p>Official repositories and project sites are searched for interesting open-source applications.</p>
              </article>
              <article>
                <span className="step-number">02</span>
                <div className="step-icon"><ShieldCheck size={19} /></div>
                <h3>Verify</h3>
                <p>A recognized OSI-approved license, clear metadata, and official links must pass before publishing.</p>
              </article>
              <article>
                <span className="step-number">03</span>
                <div className="step-icon"><Activity size={19} /></div>
                <h3>Maintain</h3>
                <p>Releases, project activity, archived status, and links are checked on a recurring schedule.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="home-closing">
          <div className="closing-icon"><Boxes size={22} /></div>
          <div>
            <h2>Quality over catalog size. Always.</h2>
            <p>
              We would rather show you {appCount || "a small set of"} trustworthy tools than
              thousands of listings we cannot explain.
            </p>
          </div>
          <Link to="/explore" className="button button--secondary">
            Explore the vault <ArrowRight size={16} />
          </Link>
        </section>
      </div>
    </main>
  );
}

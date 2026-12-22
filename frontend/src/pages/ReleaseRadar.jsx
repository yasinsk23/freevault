import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Clock3,
  Radio,
  RefreshCw,
  Search,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import AppMark from "../components/AppMark";
import { EmptyState, ErrorState, Spinner } from "../components/Feedback";
import { TrustBadge } from "../components/StatusBadge";
import { useApiQuery, useDebouncedValue, usePageMeta } from "../hooks/useApps";
import { getFilters, getReleasesFeed } from "../services/api";
import { formatDate, formatRelativeDate, pluralize, safeExternalUrl } from "../utils";

const WINDOWS = [
  { value: "", label: "All time" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "365", label: "Last year" },
];

function buildParams(searchParams) {
  return {
    q: searchParams.get("q") || "",
    category: searchParams.get("category") || "",
    platform: searchParams.get("platform") || "",
    since_days: searchParams.get("since_days") || "",
    page: Math.max(1, Number(searchParams.get("page") || 1) || 1),
    page_size: 15,
  };
}

function publisherLink(app) {
  const website = safeExternalUrl(app.website_url);
  if (website) return { url: website, label: "Official site" };
  const download = safeExternalUrl(app.download_url);
  if (download) return { url: download, label: "Official download" };
  const repository = safeExternalUrl(app.repository_url);
  if (repository) return { url: repository, label: "Official repository" };
  return null;
}

function ReleaseRow({ item }) {
  const app = item.application;
  const releaseUrl = safeExternalUrl(item.release_url);
  const publisher = publisherLink(app);
  return (
    <article className="radar-item">
      <div className="radar-item-app">
        <AppMark app={app} size="md" />
        <div>
          <Link to={`/apps/${app.slug}`} className="radar-app-name">
            {app.name}
          </Link>
          <span className="radar-app-meta">
            {app.category?.name} · {app.license?.spdx_id || "License under review"} · Checked{" "}
            {formatDate(app.last_checked)}
          </span>
        </div>
      </div>
      <div className="radar-item-version">
        <span className="radar-version-pill">v{item.version}</span>
        <TrustBadge trust={app.trust} compact />
      </div>
      <div className="radar-item-dates">
        <CalendarDays size={13} aria-hidden="true" />
        <span>
          Released {formatDate(item.published_at)}
          <small>Recorded {formatDate(item.fetched_at)}</small>
        </span>
      </div>
      <div className="radar-item-copy">
        {item.notes ? <p>{item.notes}</p> : <p className="radar-no-notes">No release notes recorded.</p>}
        <div className="radar-item-links">
          <Link to={`/apps/${app.slug}`} className="text-link">
            View app <ArrowRight size={13} aria-hidden="true" />
          </Link>
          {publisher && (
            <a
              className="text-link"
              href={publisher.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {publisher.label} <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          )}
          {releaseUrl && (
            <a className="text-link" href={releaseUrl} target="_blank" rel="noopener noreferrer">
              Release page <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export default function ReleaseRadar() {
  usePageMeta(
    "Release Radar",
    "Track recent open-source releases across the FreeVault catalog with recorded check dates and version history.",
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const params = useMemo(() => buildParams(searchParams), [searchParams]);
  const [term, setTerm] = useState(params.q);
  const debouncedTerm = useDebouncedValue(term, 320);
  const { data, loading, error, reload } = useApiQuery(
    (signal) => getReleasesFeed(params, signal),
    [params],
  );
  const filtersQuery = useApiQuery((signal) => getFilters(signal), []);
  const filters = filtersQuery.data || {};

  useEffect(() => {
    setTerm(params.q);
  }, [params.q]);

  const updateParams = useCallback(
    (mutate, { replace = false } = {}) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          mutate(next);
          return next;
        },
        { replace },
      );
    },
    [setSearchParams],
  );

  useEffect(() => {
    if (debouncedTerm === params.q) return;
    updateParams(
      (next) => {
        if (debouncedTerm.trim()) next.set("q", debouncedTerm.trim());
        else next.delete("q");
        next.delete("page");
      },
      { replace: true },
    );
  }, [debouncedTerm, params.q, updateParams]);

  const setFilter = (key, value) => {
    updateParams((next) => {
      if (value) next.set(key, value);
      else next.delete(key);
      next.delete("page");
    });
  };

  const clearFilters = () => {
    setSearchParams({});
    setTerm("");
  };

  const items = data?.items || [];
  const hasFilters = Boolean(params.q || params.category || params.platform || params.since_days);

  return (
    <main id="main-content" className="app-main radar-page">
      <section className="page-hero radar-hero">
        <div className="shell">
          <div className="page-kicker">
            <span className="kicker-line" />
            Release Radar
          </div>
          <div className="radar-hero-row">
            <div>
              <h1>What shipped lately.</h1>
              <p>
                A chronological feed of releases recorded by FreeVault&apos;s release monitor.
                Every row shows both the upstream release date and when FreeVault recorded it.
              </p>
            </div>
            <div className="radar-signal">
              <Radio size={18} aria-hidden="true" />
              <strong>{loading ? "—" : data?.total ?? 0}</strong>
              <span>releases tracked in this view</span>
            </div>
          </div>
        </div>
      </section>

      <section className="shell section" aria-labelledby="radar-heading">
        <div className="radar-toolbar">
          <div className="radar-search">
            <label className="sr-only" htmlFor="radar-search-input">
              Search releases
            </label>
            <Search size={17} aria-hidden="true" />
            <input
              id="radar-search-input"
              type="search"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Search app name, version, or use case…"
              autoComplete="off"
            />
          </div>
          <label className="radar-select">
            <span>Category</span>
            <select
              value={params.category}
              onChange={(event) => setFilter("category", event.target.value)}
            >
              <option value="">All categories</option>
              {(filters.categories || []).map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="radar-select">
            <span>Platform</span>
            <select
              value={params.platform}
              onChange={(event) => setFilter("platform", event.target.value)}
            >
              <option value="">Any platform</option>
              {(filters.platforms || []).map((platform) => (
                <option key={platform.slug} value={platform.slug}>
                  {platform.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="radar-windows" role="group" aria-label="Release date range">
          {WINDOWS.map((window) => (
            <button
              key={window.label}
              type="button"
              className={`category-chip ${params.since_days === window.value ? "is-active" : ""}`}
              onClick={() => setFilter("since_days", window.value)}
            >
              {window.label}
            </button>
          ))}
          {hasFilters && (
            <button type="button" className="text-button radar-clear" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>

        <div className="radar-heading-row">
          <h2 id="radar-heading">
            {params.q ? `Releases matching “${params.q}”` : "Latest monitored releases"}
          </h2>
          <span className="catalog-subline">
            {loading
              ? "Checking the release log…"
              : pluralize(data?.total || 0, "release")}
          </span>
        </div>

        {error && <ErrorState error={error} onRetry={reload} />}
        {loading && !data && (
          <div className="radar-loading">
            <Spinner label="Loading releases" />
            <p>Reading the release log…</p>
          </div>
        )}
        {!loading && !error && items.length === 0 && (
          <EmptyState
            title="No releases match this view."
            copy="Try a wider date range, a different platform, or clear the search to see the full release log."
            action={
              <button type="button" className="button button--secondary" onClick={clearFilters}>
                Reset Release Radar <RefreshCw size={15} />
              </button>
            }
          />
        )}
        {!loading && !error && items.length > 0 && (
          <>
            <div className="radar-list">
              {items.map((item) => (
                <ReleaseRow item={item} key={item.id} />
              ))}
            </div>
            {(data?.total_pages || 0) > 1 && (
              <nav className="pagination" aria-label="Release feed pages">
                <button
                  type="button"
                  className="button button--secondary button--small"
                  disabled={params.page <= 1}
                  onClick={() => updateParams((next) => next.set("page", String(params.page - 1)))}
                >
                  <ArrowLeft size={15} /> Previous
                </button>
                <span>
                  Page <strong>{params.page}</strong> of {data?.total_pages}
                </span>
                <button
                  type="button"
                  className="button button--secondary button--small"
                  disabled={params.page >= (data?.total_pages || 1)}
                  onClick={() => updateParams((next) => next.set("page", String(params.page + 1)))}
                >
                  Next <ArrowRight size={15} />
                </button>
              </nav>
            )}
            <p className="results-note">
              <Clock3 size={14} aria-hidden="true" />
              Feed generated {formatRelativeDate(data?.generated_at)}. Release metadata is
              refreshed on a schedule and never cached indefinitely.
            </p>
          </>
        )}
      </section>
    </main>
  );
}

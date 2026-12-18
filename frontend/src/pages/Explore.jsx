import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, FilterX, Search, SlidersHorizontal } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import AppCard from "../components/AppCard";
import { AppGridSkeleton, EmptyState, ErrorState } from "../components/Feedback";
import FilterPanel from "../components/FilterPanel";
import SearchBar from "../components/SearchBar";
import { useApiQuery, useDebouncedValue, usePageMeta, useSearch } from "../hooks/useApps";
import { getFilters } from "../services/api";
import {
  loadCatalogue,
  loadCatalogueSummary,
  searchSnapshotApps,
} from "../services/catalogue";
import { pluralize } from "../utils";

const FILTER_KEYS = ["category", "platform", "software_type", "license", "health"];

function buildParams(searchParams) {
  const q = searchParams.get("q") || "";
  return {
    q,
    category: searchParams.get("category") || "",
    platform: searchParams.get("platform") || "",
    software_type: searchParams.get("software_type") || "",
    license: searchParams.get("license") || "",
    health: searchParams.get("health") || "",
    sort: searchParams.get("sort") || (q ? "relevance" : "featured"),
    page: Math.max(1, Number(searchParams.get("page") || 1) || 1),
    page_size: 12,
  };
}

export default function Explore() {
  usePageMeta(
    "Explore open-source software",
    "Search and filter FreeVault's catalog of free, open-source applications by category, platform, license, and project health.",
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const params = useMemo(() => buildParams(searchParams), [searchParams]);
  const [term, setTerm] = useState(params.q);
  const debouncedTerm = useDebouncedValue(term, 320);
  const resultsRef = useRef(null);
  const { data, loading, error, reload } = useSearch(params);
  const filtersQuery = useApiQuery((signal) => getFilters(signal), []);
  const [summary, setSummary] = useState(null);
  const [catalogue, setCatalogue] = useState(null);
  const [catalogueLoading, setCatalogueLoading] = useState(true);
  const [snapshotVersion, setSnapshotVersion] = useState(0);

  useEffect(() => {
    let active = true;
    loadCatalogueSummary()
      .then((payload) => {
        if (active) setSummary(payload);
      })
      .catch(() => {
        // The live filters endpoint remains the primary source.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setCatalogueLoading(true);
    loadCatalogue()
      .then((payload) => {
        if (!active) return;
        setCatalogue(payload);
        setCatalogueLoading(false);
      })
      .catch(() => {
        if (active) setCatalogueLoading(false);
      });
    return () => {
      active = false;
    };
  }, [snapshotVersion]);

  const filters = filtersQuery.data || summary?.filters || {};
  const fallbackData = useMemo(
    () =>
      catalogue
        ? searchSnapshotApps(
            catalogue.apps || [],
            params,
            catalogue.filters?.software_types || {},
          )
        : null,
    [catalogue, params],
  );
  const viewData = data || fallbackData;
  const results = viewData?.items || [];
  const usingSnapshot = Boolean(fallbackData) && Boolean(error);
  const showSkeleton = !viewData && (loading || catalogueLoading);
  const showError = Boolean(error) && !fallbackData && !catalogueLoading;
  const retryAll = () => {
    reload();
    filtersQuery.reload();
    setSnapshotVersion((value) => value + 1);
  };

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

  useEffect(() => {
    if (params.page > 1 && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [params.page]);

  const handleFilterChange = (key, value) => {
    updateParams((next) => {
      if (value) next.set(key, value);
      else next.delete(key);
      next.delete("page");
    });
  };

  const handleSearchSubmit = (nextTerm) => {
    updateParams((next) => {
      if (nextTerm) next.set("q", nextTerm);
      else next.delete("q");
      next.delete("page");
    });
  };

  const clearFilters = () => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      ["q", "page", ...FILTER_KEYS].forEach((key) => next.delete(key));
      next.set("sort", "featured");
      return next;
    });
    setTerm("");
  };

  const activeCategory = filters.categories?.find((category) => category.slug === params.category);
  const activeFilterTags = [];
  if (params.category) {
    activeFilterTags.push({
      key: "category",
      label: activeCategory?.name || params.category,
    });
  }
  if (params.platform) {
    activeFilterTags.push({
      key: "platform",
      label: filters.platforms?.find((item) => item.slug === params.platform)?.name || params.platform,
    });
  }
  if (params.software_type) {
    activeFilterTags.push({
      key: "software_type",
      label: filters.software_types?.[params.software_type] || params.software_type,
    });
  }
  if (params.license) activeFilterTags.push({ key: "license", label: params.license });
  if (params.health) {
    activeFilterTags.push({
      key: "health",
      label: filters.health?.find((item) => item.slug === params.health)?.name || params.health,
    });
  }
  if (params.q) activeFilterTags.push({ key: "q", label: `“${params.q}”` });

  const baseSort = params.q ? "relevance" : "featured";
  const hasFilters = activeFilterTags.length > 0 || params.sort !== baseSort;

  return (
    <main id="main-content" className="app-main explore-page">
      <section className="page-hero page-hero--explore">
        <div className="shell">
          <div className="page-kicker">
            <span className="kicker-line" />
            The complete vault
          </div>
          <div className="explore-heading-row">
            <div>
              <h1>{activeCategory ? activeCategory.name : "Find exactly what you need."}</h1>
              <p>
                {activeCategory?.description ||
                  "Search by name, use case, category, platform, license, or the paid app you want to replace."}
              </p>
            </div>
            <div className="explore-count" aria-live="polite">
              <strong>{viewData?.total ?? "—"}</strong>
              <span>{viewData?.total === 1 ? "application" : "applications"}</span>
            </div>
          </div>

          <SearchBar
            value={term}
            onChange={setTerm}
            onSubmit={handleSearchSubmit}
            placeholder="Search apps or use cases…"
            size="lg"
          />

          <div className="category-chips" aria-label="Filter by category">
            <button
              type="button"
              className={`category-chip ${!params.category ? "is-active" : ""}`}
              onClick={() => handleFilterChange("category", "")}
            >
              All apps
            </button>
            {(filters.categories || []).map((category) => (
              <button
                type="button"
                key={category.slug}
                className={`category-chip ${params.category === category.slug ? "is-active" : ""}`}
                onClick={() => handleFilterChange("category", category.slug)}
                style={{ "--chip-accent": category.accent }}
              >
                {category.name}
                <span>{category.count}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="shell explore-content" aria-labelledby="catalog-heading">
        <div className="catalog-toolbar">
          <div>
            <h2 id="catalog-heading" className="catalog-heading">
              {params.q ? `Results for “${params.q}”` : activeCategory ? activeCategory.name : "All applications"}
            </h2>
            <p className="catalog-subline">
              {showSkeleton
                ? "Looking through the vault…"
                : `${pluralize(viewData?.total || 0, "verified app")} found`}
            </p>
          </div>
          <Link to="/categories" className="text-link catalog-categories-link">
            <SlidersHorizontal size={14} /> Browse categories
          </Link>
        </div>

        <FilterPanel
          filters={filters}
          values={params}
          onChange={handleFilterChange}
          onClear={clearFilters}
        />

        {activeFilterTags.length > 0 && (
          <div className="active-filters" aria-label="Active filters">
            <span className="active-filters-label">
              <Check size={13} /> Active
            </span>
            {activeFilterTags.map((filter) => (
              <button
                key={filter.key}
                type="button"
                className="active-filter"
                onClick={() => {
                  handleFilterChange(filter.key, "");
                  if (filter.key === "q") setTerm("");
                }}
                aria-label={`Remove filter ${filter.label}`}
              >
                {filter.label} <span aria-hidden="true">×</span>
              </button>
            ))}
            <button type="button" className="active-filters-clear" onClick={clearFilters}>
              <FilterX size={13} /> Clear all
            </button>
          </div>
        )}

        {usingSnapshot && (
          <div className="snapshot-notice" role="status">
            <span>
              Live search is catching up. Showing matches from the cached catalog snapshot
              {catalogue?.generated_at ? ` from ${catalogue.generated_at.slice(0, 10)}` : ""}.
            </span>
            <button type="button" className="button button--ghost button--small" onClick={retryAll}>
              Retry live data
            </button>
          </div>
        )}

        <div id="catalog-results" ref={resultsRef} className="catalog-results" aria-live="polite">
          {showSkeleton && <AppGridSkeleton count={6} />}
          {showError && <ErrorState error={error || filtersQuery.error} onRetry={retryAll} />}
          {!showSkeleton && !showError && viewData && results.length === 0 && (
            <EmptyState
              title="Nothing matches that combination yet."
              copy="Try a broader search, remove a filter, or browse a different category. The catalog grows as new projects pass verification."
              action={
                <button type="button" className="button button--secondary" onClick={clearFilters}>
                  Clear filters <ArrowRight size={15} />
                </button>
              }
            />
          )}
          {!showSkeleton && !showError && results.length > 0 && (
            <>
              <div className="app-grid">
                {results.map((app) => (
                  <AppCard app={app} key={app.slug} />
                ))}
              </div>
              {(viewData?.total_pages || 0) > 1 && (
                <nav className="pagination" aria-label="Search result pages">
                  <button
                    type="button"
                    className="button button--secondary button--small"
                    disabled={params.page <= 1}
                    onClick={() =>
                      updateParams((next) => next.set("page", String(params.page - 1)))
                    }
                  >
                    <ArrowLeft size={15} /> Previous
                  </button>
                  <span>
                    Page <strong>{params.page}</strong> of {viewData.total_pages}
                  </span>
                  <button
                    type="button"
                    className="button button--secondary button--small"
                    disabled={params.page >= viewData.total_pages}
                    onClick={() =>
                      updateParams((next) => next.set("page", String(params.page + 1)))
                    }
                  >
                    Next <ArrowRight size={15} />
                  </button>
                </nav>
              )}
            </>
          )}
        </div>

        {hasFilters && results.length > 0 && !showSkeleton && (
          <p className="results-note">
            <Search size={14} /> Showing filtered results from the verified FreeVault catalog.
          </p>
        )}
      </section>
    </main>
  );
}

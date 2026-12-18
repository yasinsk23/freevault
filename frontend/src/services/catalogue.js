const BASE = import.meta.env.BASE_URL || "/";
const SUMMARY_URL = `${BASE}data/catalogue-summary.json`;
const CATALOGUE_URL = `${BASE}data/catalogue.json`;

let summaryCache = null;
let summaryRequest = null;
let catalogueCache = null;
let catalogueRequest = null;

async function fetchSnapshot(url, isValid, signal) {
  const response = await fetch(url, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Catalogue snapshot unavailable (${response.status}).`);
  }
  const payload = await response.json();
  if (!isValid(payload)) {
    throw new Error("Catalogue snapshot has an unexpected shape.");
  }
  return payload;
}

export function loadCatalogueSummary(signal) {
  if (summaryCache) return Promise.resolve(summaryCache);
  if (!summaryRequest) {
    summaryRequest = fetchSnapshot(
      SUMMARY_URL,
      (payload) => Boolean(payload) && Array.isArray(payload.categories),
      signal,
    )
      .then((payload) => {
        summaryCache = payload;
        return payload;
      })
      .finally(() => {
        summaryRequest = null;
      });
  }
  return summaryRequest;
}

export function loadCatalogue(signal) {
  if (catalogueCache) return Promise.resolve(catalogueCache);
  if (!catalogueRequest) {
    catalogueRequest = fetchSnapshot(
      CATALOGUE_URL,
      (payload) => Boolean(payload) && Array.isArray(payload.apps),
      signal,
    )
      .then((payload) => {
        catalogueCache = payload;
        return payload;
      })
      .finally(() => {
        catalogueRequest = null;
      });
  }
  return catalogueRequest;
}

function textIncludes(value, term) {
  return String(value || "").toLowerCase().includes(term);
}

function matchesToken(app, token) {
  const category = app.category || {};
  const license = app.license || {};
  return (
    textIncludes(app.name, token) ||
    textIncludes(app.short_description, token) ||
    textIncludes(app.description, token) ||
    textIncludes(category.name, token) ||
    textIncludes(category.slug, token) ||
    textIncludes(category.description, token) ||
    textIncludes(license.spdx_id, token) ||
    textIncludes(license.name, token) ||
    (app.tags || []).some((tag) => textIncludes(tag, token)) ||
    (app.platforms || []).some((platform) => textIncludes(platform, token)) ||
    (app.software_types || []).some((type) => textIncludes(type, token))
  );
}

function normalizePlatform(value) {
  return String(value || "").toLowerCase().replace(/\s+/g, "");
}

export function searchSnapshotApps(apps = [], params = {}, softwareTypes = {}) {
  const query = String(params.q || "").trim().toLowerCase();
  const tokens = query.split(/\s+/).filter(Boolean);
  const category = params.category || "";
  const platform = normalizePlatform(params.platform);
  const license = params.license || "";
  const health = params.health || "";
  const typeLabel = params.software_type
    ? softwareTypes[params.software_type] || params.software_type
    : "";

  let items = apps.filter((app) => {
    if (app.verification_status && app.verification_status !== "published") return false;
    if (tokens.length && !tokens.every((token) => matchesToken(app, token))) return false;
    if (category && app.category?.slug !== category) return false;
    if (platform && !(app.platforms || []).some((item) => normalizePlatform(item) === platform)) {
      return false;
    }
    if (license && app.license?.spdx_id !== license) return false;
    if (health && app.health_status !== health) return false;
    if (typeLabel && !(app.software_types || []).includes(typeLabel)) return false;
    return true;
  });

  const sort = params.sort || (query ? "relevance" : "featured");
  const byName = (a, b) => a.name.localeCompare(b.name);
  const stars = (app) => Number(app.stars || 0);
  const dateValue = (value) => (value ? Date.parse(value) || 0 : 0);
  if (sort === "popular") {
    items = items.sort((a, b) => stars(b) - stars(a) || byName(a, b));
  } else if (sort === "newest") {
    items = items.sort(
      (a, b) => dateValue(b.discovered_at) - dateValue(a.discovered_at) || byName(a, b),
    );
  } else if (sort === "updated") {
    items = items.sort(
      (a, b) =>
        dateValue(b.release_date) - dateValue(a.release_date) ||
        byName(a, b),
    );
  } else if (sort === "name") {
    items = items.sort(byName);
  } else if (sort === "relevance" && query) {
    items = items.sort((a, b) => {
      const aName = textIncludes(a.name, query) ? 0 : 1;
      const bName = textIncludes(b.name, query) ? 0 : 1;
      return (
        aName - bName ||
        Number(Boolean(b.is_featured)) - Number(Boolean(a.is_featured)) ||
        stars(b) - stars(a) ||
        byName(a, b)
      );
    });
  } else {
    items = items.sort(
      (a, b) =>
        Number(Boolean(b.is_featured)) - Number(Boolean(a.is_featured)) ||
        stars(b) - stars(a) ||
        byName(a, b),
    );
  }

  const total = items.length;
  const pageSize = Math.min(60, Math.max(1, Number(params.page_size || 12)));
  const page = Math.max(1, Number(params.page || 1));
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page,
    page_size: pageSize,
    total,
    total_pages: total ? Math.ceil(total / pageSize) : 0,
  };
}

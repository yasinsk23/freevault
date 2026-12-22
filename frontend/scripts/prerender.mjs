/**
 * Build-time prerender for FreeVault public pages.
 *
 * Vite builds the React SPA into dist/index.html. This script then writes a
 * static HTML file for each public route using the production catalogue
 * snapshots. Cloudflare Pages serves those files directly (for example
 * /explore -> explore.html and /apps/gimp -> apps/gimp.html), so every page
 * has real content, a unique title/description/canonical, and a footer even
 * when JavaScript is unavailable. The React app still loads and enhances the
 * page when JavaScript runs.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  CONTACT_EMAIL,
  CONTACT_URL,
  OPERATOR_NAME,
  OPERATOR_PROFILE_URL,
  REPOSITORY_URL,
} from "../src/contact.js";
import { SITE_URL } from "../seo.config.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(root, "dist");
const dataDir = path.join(root, "public", "data");

const template = await readFile(path.join(distDir, "index.html"), "utf8");
const catalogue = JSON.parse(await readFile(path.join(dataDir, "catalogue.json"), "utf8"));
const summary = JSON.parse(await readFile(path.join(dataDir, "catalogue-summary.json"), "utf8"));

const apps = (catalogue.apps || []).filter(
  (app) => app?.slug && (!app.verification_status || app.verification_status === "published"),
);
const categories = summary.categories || [];
const filters = summary.filters || {};
const featured = summary.featured || [];
const recent = summary.recent || [];
const updated = summary.updated || [];
const alternatives = summary.alternatives || [];
const releases = summary.releases || { items: [], total: 0 };
const publishedCount = summary.catalog?.published || apps.length;

const HEALTH_LABELS = {
  active: "Active",
  maintained: "Maintained",
  low_activity: "Low activity",
  inactive: "Inactive",
  archived: "Archived",
  unknown: "Unknown",
};

const TRUST_LABELS = {
  verified: "Verified",
  partial: "Partially verified",
  pending: "Pending verification",
  outdated: "Verification outdated",
  failed: "Verification failed",
};

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(value) {
  return esc(value).replace(/\n/g, " ");
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseDate(value) {
  if (!value) return null;
  if (typeof value !== "string") return new Date(value);
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return new Date(`${trimmed}T00:00:00Z`);
  if (
    !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed) &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(trimmed)
  ) {
    return new Date(`${trimmed}Z`);
  }
  return new Date(trimmed);
}

function formatDate(value, fallback = "Not recorded") {
  const date = parseDate(value);
  if (!date || Number.isNaN(date.getTime())) return fallback;
  return DATE_FORMAT.format(date);
}

function safeExternalUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function truncate(value, limit = 180) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (text.length <= limit) return text;
  return `${text.slice(0, limit - 1).trimEnd()}…`;
}

function appInitials(name = "") {
  const words = String(name)
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "FV";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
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

function lastChecked(app) {
  return app.last_checked || app.trust?.checked_at || null;
}

function appUrl(app) {
  return `/apps/${encodeURIComponent(app.slug)}`;
}

function contactChannel() {
  return CONTACT_EMAIL
    ? { href: `mailto:${CONTACT_EMAIL}`, label: CONTACT_EMAIL, external: false }
    : { href: CONTACT_URL, label: CONTACT_URL.replace(/^https?:\/\//, ""), external: true };
}

function appMark(app, size = "md") {
  const accent = app.category?.accent || "#e04a70";
  return `<span class="app-mark app-mark--${size}" style="--mark-accent: ${escapeAttr(accent)}" aria-hidden="true"><span class="app-mark-initials">${esc(appInitials(app.name))}</span></span>`;
}

function healthBadge(app) {
  const status = app.health_status || "unknown";
  const label = HEALTH_LABELS[status] || "Unknown";
  return `<span class="status-badge status-badge--${escapeAttr(status)}" title="Project health: ${esc(label)}"><span class="status-dot" aria-hidden="true"></span><span>${esc(label)}</span></span>`;
}

function trustBadge(app) {
  const status = app.trust?.status;
  if (!status) {
    return `<span class="verification-badge"><span>License checked</span></span>`;
  }
  const label = TRUST_LABELS[status] || app.trust.label || "Verification recorded";
  return `<span class="trust-badge trust-badge--${escapeAttr(status)}"><span>${esc(label)}</span></span>`;
}

function publisherHtml(app, className = "app-card-publisher") {
  const publisher = publisherLink(app);
  if (!publisher) {
    return `<span class="${className} app-card-publisher--missing">Official link pending</span>`;
  }
  return `<a class="${className}" href="${escapeAttr(publisher.url)}" target="_blank" rel="noopener noreferrer">${esc(publisher.label)} <span aria-hidden="true">↗</span></a>`;
}

function appCard(app, { featured: isFeatured = false, compact = false } = {}) {
  const accent = app.category?.accent || "#e04a70";
  const platforms = (app.platforms || []).join(" · ") || "Platform not recorded";
  const checked = formatDate(lastChecked(app));
  return `<article class="app-card${isFeatured ? " app-card--featured" : ""}${compact ? " app-card--compact" : ""}" style="--accent: ${escapeAttr(accent)}">
  <div class="app-card-link">
    <div class="app-card-top">
      ${appMark(app, compact ? "sm" : "md")}
      <div class="app-card-badges">
        ${app.is_featured ? `<span class="featured-badge">Featured</span>` : ""}
        <span class="category-pill">${esc(app.category?.name || "Uncategorized")}</span>
      </div>
    </div>
    <div class="app-card-body">
      <h3><a href="${appUrl(app)}" class="app-card-title-link">${esc(app.name)}</a></h3>
      <p>${esc(app.short_description || app.description || "")}</p>
    </div>
    <div class="app-card-facts">
      <span class="fact-license">${esc(app.license?.spdx_id || "License review")}</span>
      <span class="fact-separator" aria-hidden="true"></span>
      <span class="fact-platforms">${esc(platforms)}</span>
    </div>
    <div class="app-card-footer">
      ${healthBadge(app)}
      <span class="app-card-footer-right">${trustBadge(app)}</span>
    </div>
    <div class="app-card-meta">
      ${publisherHtml(app)}
      <span class="app-card-checked">Checked ${esc(checked)}</span>
    </div>
  </div>
</article>`;
}

function categoryCard(category) {
  const accent = category.accent || "#e04a70";
  const count = category.application_count ?? category.count ?? 0;
  return `<a href="/explore?category=${encodeURIComponent(category.slug)}" class="category-card" style="--accent: ${escapeAttr(accent)}">
  <div class="category-card-copy">
    <h3>${esc(category.name)}</h3>
    <p>${esc(category.description || "")}</p>
  </div>
  <div class="category-card-foot">
    <span class="category-card-count">${count} ${count === 1 ? "app" : "apps"}</span>
  </div>
</a>`;
}

function navbar(activePath) {
  const links = [
    ["/", "Home"],
    ["/explore", "Explore"],
    ["/categories", "Categories"],
    ["/alternatives", "Alternatives"],
    ["/releases", "Release Radar"],
    ["/recent", "Recently added"],
    ["/suggest", "Suggest an app"],
    ["/about", "About"],
  ];
  return `<a class="skip-link" href="#main-content">Skip to content</a>
<header class="navbar">
  <div class="shell nav-inner">
    <a class="brand" href="/" aria-label="FreeVault home">
      <span class="brand-word">Free<span>Vault</span></span>
    </a>
    <nav class="desktop-nav" aria-label="Primary navigation">
      ${links
        .map(
          ([href, label]) =>
            `<a href="${href}" class="nav-link${activePath === href ? " is-active" : ""}">${label}</a>`,
        )
        .join("\n      ")}
    </nav>
    <div class="nav-actions">
      <span class="free-badge"><span class="free-dot" aria-hidden="true"></span>100% free</span>
      <a href="/explore" class="button button--small nav-cta">Browse apps</a>
    </div>
  </div>
</header>`;
}

function footer() {
  const channel = contactChannel();
  const contactLink = `<a href="${escapeAttr(channel.href)}"${channel.external ? ' target="_blank" rel="noreferrer"' : ""}>${esc(channel.label)}</a>`;
  return `<footer class="footer">
  <div class="shell footer-grid">
    <div class="footer-brand">
      <a class="brand" href="/" aria-label="FreeVault home"><span class="brand-word">Free<span>Vault</span></span></a>
      <p>A curated gateway to genuinely free and open-source software. No trials, no paywalls, no developer jargon required.</p>
      <div class="footer-assurance">License-checked and source-linked</div>
    </div>
    <div class="footer-links">
      <div>
        <h2>Discover</h2>
        <a href="/explore">All applications</a>
        <a href="/categories">Categories</a>
        <a href="/alternatives">Paid app alternatives</a>
        <a href="/compare">Compare apps</a>
        <a href="/releases">Release Radar</a>
        <a href="/recent">Recently added</a>
        <a href="/suggest">Suggest an app</a>
      </div>
      <div>
        <h2>FreeVault</h2>
        <a href="/about">About &amp; standards</a>
        <a href="/contact">Contact &amp; corrections</a>
        ${contactLink}
        <a href="${REPOSITORY_URL}" target="_blank" rel="noreferrer">Source code</a>
        <a href="${REPOSITORY_URL}/releases/tag/desktop-v1.0.3" target="_blank" rel="noreferrer">Desktop app</a>
        <a href="${REPOSITORY_URL}/releases/tag/android-v1.0.3" target="_blank" rel="noreferrer">Android app</a>
        <a href="/admin" class="footer-admin">Admin console</a>
      </div>
      <div>
        <h2>Legal</h2>
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
        <a href="https://spdx.org/licenses/" target="_blank" rel="noreferrer">SPDX licenses</a>
      </div>
    </div>
  </div>
  <div class="shell footer-bottom">
    <p>&copy; ${new Date().getFullYear()} FreeVault. Independent and not affiliated with listed projects.</p>
    <p class="footer-promise">Discover more. Pay less. Use open source.</p>
  </div>
</footer>`;
}

function layout(activePath, mainHtml) {
  return `<div class="app-shell">
${navbar(activePath)}
${mainHtml}
${footer()}
</div>`;
}

function setMeta(html, attribute, key, content) {
  const pattern = new RegExp(
    `<meta\\s+[^>]*${attribute}="${escapeRegExp(key)}"[^>]*>`,
    "i",
  );
  const tag = `<meta ${attribute}="${key}" content="${escapeAttr(content)}" />`;
  if (pattern.test(html)) return html.replace(pattern, tag);
  return html.replace("</head>", `  ${tag}\n  </head>`);
}

function buildDocument({ path: pagePath, title, description, body, jsonLd = null, type = "website" }) {
  const canonical = `${SITE_URL}${pagePath === "/" ? "/" : pagePath}`;
  let html = template;
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);
  html = setMeta(html, "name", "description", description);
  html = setMeta(html, "property", "og:title", title);
  html = setMeta(html, "property", "og:description", description);
  html = setMeta(html, "property", "og:url", canonical);
  html = setMeta(html, "property", "og:type", type);
  html = setMeta(html, "name", "twitter:title", title);
  html = setMeta(html, "name", "twitter:description", description);
  html = setMeta(html, "name", "robots", "index, follow, max-image-preview:large");
  html = html.replace(
    /<link[^>]*rel="canonical"[^>]*>/i,
    `<link rel="canonical" href="${escapeAttr(canonical)}" />`,
  );
  const existingPageJsonLd = /<script[^>]*id="page-jsonld"[^>]*>[\s\S]*?<\/script>/i;
  html = html.replace(existingPageJsonLd, "");
  if (jsonLd) {
    const jsonLdText = JSON.stringify(jsonLd).replace(/</g, "\\u003c");
    html = html.replace(
      "</head>",
      `  <script type="application/ld+json" id="page-jsonld">${jsonLdText}</script>\n  </head>`,
    );
  }

  const rootOpen = '<div id="root">';
  const rootIndex = html.indexOf(rootOpen);
  const bodyCloseIndex = rootIndex >= 0 ? html.indexOf("</body>", rootIndex) : -1;
  if (rootIndex < 0 || bodyCloseIndex < 0) {
    throw new Error("Could not find the Vite root container or closing body in dist/index.html");
  }
  const prefix = html.slice(0, rootIndex + rootOpen.length);
  const suffix = html.slice(bodyCloseIndex);
  html = `${prefix}${body}</div>\n  ${suffix}`;
  return html;
}

async function writeRoute(pagePath, html) {
  const relative =
    pagePath === "/" ? "index.html" : `${pagePath.replace(/^\/+/, "")}.html`;
  const target = path.join(distDir, relative);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, html, "utf8");
}

function searchForm(placeholder, size = "lg") {
  return `<form class="search-bar search-bar--${size}" action="/explore" method="get" role="search">
  <label class="sr-only" for="static-search-${size}">Search applications</label>
  <span class="search-icon" aria-hidden="true">⌕</span>
  <input id="static-search-${size}" type="search" name="q" placeholder="${escapeAttr(placeholder)}" autocomplete="off" />
  <button type="submit" class="search-submit"><span class="search-submit-label">Search</span></button>
</form>`;
}

function homeMain() {
  const licenseCount =
    filters.licenses?.length ||
    new Set(apps.map((app) => app.license?.spdx_id).filter(Boolean)).size;
  const spotlight = featured[0];
  return `<main id="main-content" class="app-main home-page">
  <section class="hero">
    <div class="shell hero-grid">
      <div class="hero-copy">
        <div class="eyebrow-pill">Open source, without the homework</div>
        <h1>Discover more.<br />Pay less. <span>Use open source.</span></h1>
        <p class="hero-lede">FreeVault is a curated vault of genuinely free software—verified, explained in plain English, and linked straight to the official source.</p>
        ${searchForm(`Search ${publishedCount} open-source apps…`)}
        <div class="hero-trust">
          <span>Metadata-verified listings</span>
          <span>No account required</span>
          <span>Continuously monitored</span>
        </div>
      </div>
      <div class="hero-visual" aria-hidden="true">
        <div class="hero-window">
          <div class="hero-window-bar"><span class="window-title">freevault / curated</span><span>Verified</span></div>
          <div class="hero-window-body">
            ${
              spotlight
                ? `<div class="spotlight-card">
              <span class="tight-label">Editor's pick</span>
              <h3>${esc(spotlight.name)}</h3>
              <p class="spotlight-copy">${esc(spotlight.short_description)}</p>
              <div class="spotlight-facts"><span>${esc(spotlight.license?.spdx_id)}</span><span>${esc((spotlight.platforms || []).slice(0, 2).join(" · "))}</span></div>
            </div>`
                : ""
            }
          </div>
          <div class="hero-window-foot"><span>Every listing source-linked</span><span>Verified</span></div>
        </div>
      </div>
    </div>
    <div class="shell hero-stats">
      <div><strong>${publishedCount}</strong><span>curated applications</span></div>
      <div><strong>${categories.length}</strong><span>software categories</span></div>
      <div><strong>${licenseCount}</strong><span>license types reviewed</span></div>
      <div><strong>0</strong><span>paywalls in the way</span></div>
    </div>
  </section>

  <div class="shell">
    <section class="section" aria-labelledby="featured-heading">
      <div class="section-heading">
        <div>
          <p class="eyebrow">The shortlist</p>
          <h2 id="featured-heading">Apps worth opening today.</h2>
          <p class="section-copy">A handful of standout tools our reviewers would happily install first.</p>
        </div>
        <a href="/explore" class="text-link">See all applications</a>
      </div>
      <div class="app-grid">${featured.map((app) => appCard(app, { featured: true })).join("\n")}</div>
    </section>

    <section class="section section--categories" aria-labelledby="categories-heading">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Browse by need</p>
          <h2 id="categories-heading">Start with the thing you need to do.</h2>
          <p class="section-copy">Focused categories, no developer knowledge required.</p>
        </div>
        <a href="/categories" class="text-link">All categories</a>
      </div>
      <div class="category-grid">${categories.map(categoryCard).join("\n")}</div>
    </section>

    <section class="section" aria-labelledby="recent-heading">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Fresh in the vault</p>
          <h2 id="recent-heading">Recently discovered.</h2>
          <p class="section-copy">New tools enter the catalog only after their license and source evidence check out.</p>
        </div>
        <a href="/recent" class="text-link">View recently added</a>
      </div>
      <div class="app-row">${recent.map((app) => appCard(app, { compact: true })).join("\n")}</div>
    </section>

    <section class="section section--releases" aria-labelledby="updated-heading">
      <div class="release-layout">
        <div class="release-intro">
          <p class="eyebrow">Release radar</p>
          <h2 id="updated-heading">The catalog is alive.</h2>
          <p>Versions and project health are checked on a schedule. Here is what moved recently—with the date we saw it.</p>
          <a href="/explore?sort=updated" class="text-link">Browse recently updated</a>
          <a href="/releases" class="text-link">Open Release Radar</a>
        </div>
        <div class="release-list">
          ${updated
            .map(
              (app) => `<div class="release-item">
            ${appMark(app, "sm")}
            <div class="release-name"><a href="${appUrl(app)}"><strong>${esc(app.name)}</strong></a><span>${esc(app.category?.name || "")}</span></div>
            <div class="release-version"><strong>${esc(app.latest_version ? `v${app.latest_version}` : "Tracked")}</strong><span>${esc(app.license?.spdx_id || "License review")} · Checked ${esc(formatDate(lastChecked(app)))}</span></div>
            ${publisherHtml(app, "text-link release-publisher")}
          </div>`,
            )
            .join("\n")}
        </div>
      </div>
    </section>

    <section class="section section--switch" aria-labelledby="switch-heading">
      <div class="switch-card">
        <div class="switch-copy">
          <p class="eyebrow">The switch list</p>
          <h2 id="switch-heading">Still paying for software you could own?</h2>
          <p>Explore honest, evidence-backed alternatives to Photoshop, Office, Notion, Premiere Pro, and more. We always show the trade-offs.</p>
          <a href="/alternatives" class="button">Browse alternatives</a>
        </div>
        <div class="switch-picks" aria-label="Example software alternatives">
          <a href="/apps/gimp" class="switch-pick"><span>Photoshop</span><strong>GIMP</strong></a>
          <a href="/apps/libreoffice" class="switch-pick"><span>Microsoft Office</span><strong>LibreOffice</strong></a>
          <a href="/apps/appflowy" class="switch-pick"><span>Notion</span><strong>AppFlowy</strong></a>
          <a href="/apps/kdenlive" class="switch-pick"><span>Premiere Pro</span><strong>Kdenlive</strong></a>
        </div>
      </div>
    </section>

    <section class="section section--verification" aria-labelledby="verification-heading">
      <div class="verification-grid">
        <div class="verification-copy">
          <p class="eyebrow">Trust, made legible</p>
          <h2 id="verification-heading">We don't call software safe. We show you what we checked.</h2>
          <p>FreeVault is a discovery tool, not a security guarantee. Every listing makes its evidence visible so you can decide for yourself.</p>
          <div class="promise-list">
            <span>No trial disguised as freeware</span>
            <span>No AI approval of projects</span>
            <span>No software binaries executed</span>
          </div>
          <a href="/about" class="text-link">Read our verification standards</a>
        </div>
        <div class="verification-steps">
          <article><span class="step-number">01</span><h3>Discover</h3><p>Official repositories and project sites are searched for interesting open-source applications.</p></article>
          <article><span class="step-number">02</span><h3>Verify</h3><p>A recognized OSI-approved license, clear metadata, and official links must pass before publishing.</p></article>
          <article><span class="step-number">03</span><h3>Maintain</h3><p>Releases, project activity, archived status, and links are checked on a recurring schedule.</p></article>
        </div>
      </div>
    </section>

    <section class="home-closing">
      <div>
        <h2>Quality over catalog size. Always.</h2>
        <p>We would rather show you ${publishedCount} trustworthy tools than thousands of listings we cannot explain.</p>
      </div>
      <a href="/explore" class="button button--secondary">Explore the vault</a>
    </section>
  </div>
</main>`;
}

function exploreMain() {
  const ordered = [...apps].sort(
    (a, b) =>
      Number(Boolean(b.is_featured)) - Number(Boolean(a.is_featured)) ||
      Number(b.stars || 0) - Number(a.stars || 0) ||
      String(a.name).localeCompare(String(b.name)),
  );
  return `<main id="main-content" class="app-main explore-page">
  <section class="page-hero page-hero--explore">
    <div class="shell">
      <div class="page-kicker"><span class="kicker-line"></span>The complete vault</div>
      <div class="explore-heading-row">
        <div>
          <h1>Explore open-source software</h1>
          <p>Search by name, use case, category, platform, license, or the paid app you want to replace. Interactive search and filtering load with JavaScript; every published listing is readable below without it.</p>
        </div>
        <div class="explore-count"><strong>${ordered.length}</strong><span>applications</span></div>
      </div>
      ${searchForm("Search apps or use cases…")}
      <div class="category-chips" aria-label="Filter by category">
        <a class="category-chip is-active" href="/explore">All apps</a>
        ${categories
          .map(
            (category) =>
              `<a class="category-chip" href="/explore?category=${encodeURIComponent(category.slug)}" style="--chip-accent: ${escapeAttr(category.accent || "#e04a70")}">${esc(category.name)} <span>${category.application_count ?? category.count ?? 0}</span></a>`,
          )
          .join("\n        ")}
      </div>
    </div>
  </section>
  <section class="shell explore-content" aria-labelledby="catalog-heading">
    <div class="catalog-toolbar">
      <div>
        <h2 id="catalog-heading" class="catalog-heading">All applications</h2>
        <p class="catalog-subline">${ordered.length} verified ${ordered.length === 1 ? "app" : "apps"} found</p>
      </div>
      <a href="/categories" class="text-link catalog-categories-link">Browse categories</a>
    </div>
    <div id="catalog-results" class="catalog-results">
      <div class="app-grid">
        ${ordered.map((app) => appCard(app)).join("\n")}
      </div>
    </div>
  </section>
</main>`;
}

function categoriesMain() {
  return `<main id="main-content" class="app-main categories-page">
  <section class="page-hero">
    <div class="shell">
      <div class="page-kicker"><span class="kicker-line"></span>Browse by need</div>
      <div class="categories-hero-grid">
        <div>
          <h1>Start with the thing you need to do.</h1>
          <p>Every category is a small, curated shelf—not a dump of everything on the internet. Pick a lane and we will show you tools that passed verification.</p>
        </div>
        <div class="categories-hero-aside">
          <div class="hero-stat-block"><a href="/explore" class="hero-stat-link" aria-label="Browse all verified applications"><strong>${publishedCount}</strong><span>verified applications</span></a></div>
          <div class="hero-stat-block"><strong>${categories.length}</strong><span>focused categories</span></div>
        </div>
      </div>
    </div>
  </section>
  <section class="shell section" aria-labelledby="all-categories-heading">
    <div class="section-heading">
      <div>
        <p class="eyebrow">The shelves</p>
        <h2 id="all-categories-heading">What are you trying to do?</h2>
        <p class="section-copy">Choose the closest match. You can always refine by platform, license, and health inside the catalog.</p>
      </div>
      <a href="/explore" class="text-link">Browse everything</a>
    </div>
    <div class="category-grid category-grid--page">
      ${categories.map(categoryCard).join("\n")}
    </div>
  </section>
  <section class="shell section">
    <div class="category-help">
      <div>
        <h2>Not sure where something belongs?</h2>
        <p>Search the full catalog instead. Try a use case like “video editor” or the name of a paid app you want to replace.</p>
      </div>
      <a href="/explore" class="button button--secondary">Search all apps</a>
    </div>
  </section>
  <section class="shell section section--quiet-stat">
    <p>${categories.length} ${categories.length === 1 ? "category" : "categories"} · ${publishedCount} published ${publishedCount === 1 ? "application" : "applications"} · 0 paid placements · <a href="https://spdx.org/licenses/" target="_blank" rel="noreferrer" class="text-link">SPDX license reference</a></p>
  </section>
</main>`;
}

function alternativesMain() {
  return `<main id="main-content" class="app-main alternatives-page">
  <section class="page-hero">
    <div class="shell">
      <div class="page-kicker"><span class="kicker-line"></span>The switch list</div>
      <div class="alternatives-hero">
        <div>
          <h1>Still paying for software<br />you could <span>own?</span></h1>
          <p>These are honest, verified open-source alternatives to tools you may already pay for. Every suggestion includes the trade-offs—not just the pitch.</p>
        </div>
      </div>
      <div class="alternatives-note">
        <p>An alternative is not a clone. File formats, workflows, and advanced features differ. FreeVault shows limitations on every listing so you can judge the fit.</p>
      </div>
    </div>
  </section>
  <section class="shell section" aria-labelledby="switch-list-heading">
    <div class="section-heading">
      <div>
        <p class="eyebrow">Paid → open</p>
        <h2 id="switch-list-heading">Find your replacement.</h2>
        <p class="section-copy">Matched from real tags on verified listings across the entire catalog. If a switch is not listed yet, the catalog may not have a reviewed option for it.</p>
      </div>
      <a href="/explore" class="text-link">Explore the full catalog</a>
    </div>
    <div class="switch-list">
      ${alternatives
        .map(
          (group) => `<article class="switch-row">
        <div class="switch-row-from">
          <span class="switch-from-label">Instead of</span>
          <h2>${esc(group.product)}</h2>
          <p>${esc(group.summary)}</p>
        </div>
        <span class="switch-row-arrow" aria-hidden="true">→</span>
        <div class="switch-row-to">
          ${
            (group.apps || []).length === 0
              ? `<p class="switch-no-match">No reviewed alternative yet. <a href="/explore?q=${encodeURIComponent(group.summary || "")}" class="text-link">Search the catalog</a></p>`
              : (group.apps || [])
                  .map((app) => {
                    const platforms = (app.platforms || []).slice(0, 2).join(" · ");
                    return `<div class="switch-app">
              ${appMark(app, "sm")}
              <div>
                <a href="${appUrl(app)}"><strong>${esc(app.name)}</strong></a>
                <span>${esc(app.license?.spdx_id || "License review")} · ${esc(platforms)} · Checked ${esc(formatDate(lastChecked(app)))}</span>
                ${trustBadge(app)}
                ${publisherHtml(app, "switch-publisher")}
              </div>
            </div>`;
                  })
                  .join("\n          ")
          }
        </div>
      </article>`,
        )
        .join("\n")}
    </div>
  </section>
  <section class="shell section">
    <div class="category-help">
      <div>
        <h2>Missing a switch you need?</h2>
        <p>Tell us which paid app you want to replace. Suggestions help decide which projects to review next, but a project still has to pass license checks.</p>
      </div>
      <a href="/suggest" class="button button--secondary">Suggest an app</a>
    </div>
  </section>
</main>`;
}

function releasesMain() {
  const items = releases.items || [];
  return `<main id="main-content" class="app-main radar-page">
  <section class="page-hero radar-hero">
    <div class="shell">
      <div class="page-kicker"><span class="kicker-line"></span>Release Radar</div>
      <div class="radar-hero-row">
        <div>
          <h1>What shipped lately.</h1>
          <p>A chronological feed of releases recorded by FreeVault's release monitor. Every row shows both the upstream release date and when FreeVault recorded it.</p>
        </div>
        <div class="radar-signal"><strong>${releases.total ?? items.length}</strong><span>releases tracked in this view</span></div>
      </div>
    </div>
  </section>
  <section class="shell section" aria-labelledby="radar-heading">
    <div class="radar-heading-row">
      <h2 id="radar-heading">Latest monitored releases</h2>
      <span class="catalog-subline">${releases.total ?? items.length} ${(releases.total ?? items.length) === 1 ? "release" : "releases"}</span>
    </div>
    <p class="section-copy">Showing the latest ${items.length} monitored releases${releases.total > items.length ? ` of ${releases.total} tracked` : ""}. Search and filter controls load with JavaScript; the release list below is complete without it.</p>
    <div class="radar-list">
      ${items
        .map((item) => {
          const app = item.application || {};
          const releaseUrl = safeExternalUrl(item.release_url);
          const notes = truncate(String(item.notes || "").replace(/[#*_`>-]/g, " "), 260);
          return `<article class="radar-item">
        <div class="radar-item-app">
          ${appMark(app, "md")}
          <div>
            <a href="${appUrl(app)}" class="radar-app-name">${esc(app.name)}</a>
            <span class="radar-app-meta">${esc(app.category?.name || "")} · ${esc(app.license?.spdx_id || "License under review")} · Checked ${esc(formatDate(lastChecked(app)))}</span>
          </div>
        </div>
        <div class="radar-item-version">
          <span class="radar-version-pill">v${esc(String(item.version || "").replace(/^v/i, ""))}</span>
          ${trustBadge(app)}
        </div>
        <div class="radar-item-dates">
          <span>Released ${esc(formatDate(item.published_at))}<small>Recorded ${esc(formatDate(item.fetched_at))}</small></span>
        </div>
        <div class="radar-item-copy">
          ${notes ? `<p>${esc(notes)}</p>` : `<p class="radar-no-notes">No release notes recorded.</p>`}
          <div class="radar-item-links">
            <a href="${appUrl(app)}" class="text-link">View app</a>
            ${publisherHtml(app, "text-link")}
            ${releaseUrl ? `<a class="text-link" href="${escapeAttr(releaseUrl)}" target="_blank" rel="noopener noreferrer">Release page</a>` : ""}
          </div>
        </div>
      </article>`;
        })
        .join("\n")}
    </div>
  </section>
</main>`;
}

const REVIEW_STEPS = [
  [
    "01",
    "Discover from official sources",
    "FreeVault looks at project repositories and official project sites. Discovery only produces candidates; it never publishes anything by itself.",
  ],
  [
    "02",
    "Apply deterministic rules",
    "The license must be on a reviewed OSI-approved allowlist. The project needs a public repository, an official website, and a legitimate distribution source.",
  ],
  [
    "03",
    "Quarantine uncertainty",
    "If the license is missing, custom, mixed, or ambiguous, the project stays unpublished. A human reviewer can resolve evidence, but an AI system cannot approve a listing.",
  ],
  [
    "04",
    "Monitor after publication",
    "Release feeds, archived status, repository activity, and official links are checked on a schedule. Failed checks are recorded without erasing previously verified evidence.",
  ],
];

function aboutMain() {
  const channel = contactChannel();
  const contactHref = channel.href;
  return `<main id="main-content" class="app-main about-page">
  <section class="page-hero about-hero">
    <div class="shell">
      <div class="page-kicker"><span class="kicker-line"></span>About FreeVault</div>
      <div class="about-hero-grid">
        <div>
          <h1>A smaller catalog.<br /><span>A trustier one.</span></h1>
          <p class="about-lede">FreeVault exists because “free software” online is buried under trials, ad-supported downloads, and confusing license language. We curate a small set of genuinely open-source applications and show the evidence behind each listing.</p>
        </div>
        <div class="about-manifesto">
          <p>We would rather explain thirty trustworthy tools than list thirty thousand we cannot verify. Quality over catalog size is not a slogan here; it is the publication rule.</p>
        </div>
      </div>
    </div>
  </section>

  <section class="shell section" aria-labelledby="beliefs-heading">
    <div class="section-heading"><div><p class="eyebrow">What we believe</p><h2 id="beliefs-heading">Three rules we do not bend.</h2></div></div>
    <div class="principle-grid">
      <article class="principle-card"><span class="principle-number">01</span><h3>Free means free</h3><p>No trials disguised as freeware. A listing must have an eligible open-source license and official source before it can appear.</p></article>
      <article class="principle-card"><span class="principle-number">02</span><h3>Show the evidence</h3><p>Each app shows its license, source, health signals, and the date it was last checked. We do not ask you to trust a badge alone.</p></article>
      <article class="principle-card"><span class="principle-number">03</span><h3>Prefer quality over volume</h3><p>Uncertain projects stay in quarantine. A smaller catalog you can trust is more useful than a huge one you cannot.</p></article>
    </div>
  </section>

  <section class="shell section" aria-labelledby="operator-heading">
    <div class="section-heading">
      <div>
        <p class="eyebrow">Who runs FreeVault</p>
        <h2 id="operator-heading">An independent catalog with a named operator.</h2>
        <p class="section-copy">FreeVault is operated independently by ${esc(OPERATOR_NAME)}, who maintains the public source code and reviews correction reports. It is not a company, an ad network, or a software vendor, and no project pays for a listing.</p>
      </div>
    </div>
    <div class="limits-grid">
      <article>
        <h3>Operator</h3>
        <p>${esc(OPERATOR_NAME)} (<a href="${OPERATOR_PROFILE_URL}" class="text-link" target="_blank" rel="noreferrer">github.com/yasinsk23</a>) builds and maintains FreeVault. The catalog code and data pipeline are public at <a href="${REPOSITORY_URL}" class="text-link" target="_blank" rel="noreferrer">github.com/yasinsk23/freevault</a>. Read the <a href="/privacy" class="text-link">privacy policy</a> for what the site stores.</p>
      </article>
      <article>
        <h3>Verification and rechecks</h3>
        <p>Discovery, license checks, release monitoring, and link checks run automatically on a schedule. A full verification pass covers every published app at least weekly; uncertain or changed projects are quarantined for human review rather than silently published.</p>
      </article>
      <article>
        <h3>Report a problem</h3>
        <p>Use the <a href="/contact" class="text-link">contact page</a> or the <a href="${escapeAttr(contactHref)}" class="text-link"${channel.external ? ' target="_blank" rel="noreferrer"' : ""}>${esc(channel.label)}</a> issue tracker. Include the app name, what looks wrong, and a link to official evidence when you can.</p>
      </article>
    </div>
  </section>

  <section class="shell section" aria-labelledby="review-heading">
    <div class="review-layout">
      <div class="review-intro">
        <p class="eyebrow">The review pipeline</p>
        <h2 id="review-heading">How a project earns a listing.</h2>
        <p>Every candidate follows the same path. Automation collects facts and applies fixed rules; it does not judge whether software is “good” and it never overrides a license failure.</p>
        <div class="review-principles">
          <span>Deterministic eligibility</span>
          <span>Human review for edge cases</span>
          <span>No AI approval</span>
          <span>No binaries executed</span>
        </div>
      </div>
      <ol class="review-steps">
        ${REVIEW_STEPS.map(
          ([number, title, copy]) =>
            `<li><span class="review-step-number">${number}</span><div><h3>${esc(title)}</h3><p>${esc(copy)}</p></div></li>`,
        ).join("\n        ")}
      </ol>
    </div>
  </section>

  <section class="shell section" aria-labelledby="license-heading">
    <div class="license-policy">
      <div class="license-policy-head">
        <p class="eyebrow">License policy</p>
        <h2 id="license-heading">Open means an OSI-approved license.</h2>
        <p>A listing must resolve to a recognized SPDX identifier on FreeVault's reviewed allowlist. GitHub's detected license is a starting point, not the final word—project licensing pages and bundled-component terms can differ.</p>
      </div>
      <div class="license-columns">
        <div class="license-column license-column--allowed">
          <h3>Generally eligible</h3>
          <ul>
            <li>MIT</li><li>Apache-2.0</li><li>GPL-2.0-only / GPL-2.0-or-later</li><li>GPL-3.0-only / GPL-3.0-or-later</li><li>AGPL-3.0-only / AGPL-3.0-or-later</li><li>LGPL-2.1 / LGPL-3.0</li><li>MPL-2.0</li><li>BSD licenses</li><li>PostgreSQL</li>
          </ul>
        </div>
        <div class="license-column license-column--blocked">
          <h3>Not eligible on its own</h3>
          <ul>
            <li>Source-available licenses that restrict commercial use</li>
            <li>“Free for personal use” proprietary licenses</li>
            <li>Custom licenses with unclear redistribution terms</li>
            <li>Projects whose code is open but whose required server is paid and closed</li>
            <li>Repositories with no verifiable license file or official licensing statement</li>
          </ul>
        </div>
      </div>
      <div class="license-note">
        <p>Even on an eligible license, bundled assets, add-ons, model weights, and optional hosted services can carry different terms. FreeVault surfaces the main project license; it does not provide legal advice or audit every dependency.</p>
      </div>
    </div>
  </section>

  <section class="shell section" aria-labelledby="limits-heading">
    <div class="section-heading"><div><p class="eyebrow">Honest boundaries</p><h2 id="limits-heading">What FreeVault is not.</h2><p class="section-copy">Clarity about limits is part of trust. These statements are as important as the promises.</p></div></div>
    <div class="limits-grid">
      <article><h3>Not a security guarantee</h3><p>An open license does not prove software is safe. We do not perform a full security audit of every release.</p></article>
      <article><h3>Not affiliated with projects</h3><p>Listings are independent. Project names and trademarks belong to their respective owners.</p></article>
      <article><h3>Not a download host</h3><p>We link to official project pages. We do not mirror installers, bundle binaries, or execute downloaded software.</p></article>
      <article><h3>Not AI-curated</h3><p>AI or automation may collect metadata and flag candidates. Eligibility decisions are deterministic and never made by an AI model.</p></article>
    </div>
  </section>

  <section class="shell section" aria-labelledby="evidence-heading">
    <div class="evidence-panel">
      <div class="evidence-copy">
        <p class="eyebrow">Evidence over badges</p>
        <h2 id="evidence-heading">Each listing shows its work.</h2>
        <p>Detail pages show license evidence, the official repository, release dates, project health, and the last time links were checked. If something is stale or uncertain, the listing says so instead of hiding it.</p>
        <div class="evidence-icons">
          <span>Official source linked</span>
          <span>Health monitored</span>
          <span>License checked</span>
        </div>
        <a href="/explore" class="button">Explore verified apps</a>
      </div>
    </div>
  </section>

  <section class="shell section">
    <div class="category-help">
      <div>
        <h2>Found a mistake?</h2>
        <p>License metadata can change and links can rot. Correction reports are reviewed before anything is edited.</p>
      </div>
      <a href="/contact" class="button button--secondary">Report a correction</a>
    </div>
  </section>
</main>`;
}

function privacyMain() {
  return `<main id="main-content" class="app-main legal-page">
  <section class="page-hero page-hero--small">
    <div class="shell"><div class="page-kicker"><span class="kicker-line"></span>Legal</div><h1>Privacy</h1><p>Last updated: 22 December 2026</p></div>
  </section>
  <article class="shell legal-content">
    <h2>The short version</h2>
    <p>FreeVault is a public catalog. Browsing does not require an account, and the site does not use advertising cookies, third-party analytics, or cross-site trackers.</p>
    <h2>What the server sees</h2>
    <p>Requests to the FreeVault API pass through Cloudflare, which processes standard connection metadata such as your IP address, browser user agent, requested path, and timestamp to deliver and protect the service. The application uses the IP address for short-lived rate-limit counters so abusive traffic does not take the catalog offline. When you submit a rating or comment, the server stores a one-way hash of your IP address (combined with a server secret) rather than the raw address. FreeVault does not sell this information or use it for advertising.</p>
    <h2>Ratings, comments, and suggestions</h2>
    <p>Ratings and comments you submit are stored on the server. Comments show the display name you enter (or “Anonymous”) and your message publicly. Ratings store the score, optional feedback, and a random client identifier generated in your browser. Suggestions store the repository link and optional note you provide and are reviewed by the administrator. Do not include sensitive personal information in public comments or suggestions.</p>
    <h2>Local browser storage</h2>
    <p>The public site stores a few small preferences in your browser's local storage: your light/dark theme choice, a random client identifier used to recognise your own rating, and a short list of apps you downloaded so FreeVault can offer a rating prompt. These stay in your browser and can be cleared at any time. The service worker caches public pages and catalog metadata so the site can work offline; it never caches installer binaries or administrative responses. The administrative console keeps its bearer token in session storage, which disappears when the tab or browser session ends. No secret is bundled into the frontend source.</p>
    <h2>External links and contact</h2>
    <p>Application pages link to official project sites, repositories, and downloads. Once you follow an external link, that site's privacy policy applies. FreeVault does not control those sites and does not receive their analytics. Contact reports sent through the contact page are handled through your own email application or the public GitHub issue tracker, depending on the configured contact channel. Messages are used only to investigate and respond to the report.</p>
  </article>
</main>`;
}

function termsMain() {
  return `<main id="main-content" class="app-main legal-page">
  <section class="page-hero page-hero--small">
    <div class="shell"><div class="page-kicker"><span class="kicker-line"></span>Legal</div><h1>Terms of use</h1><p>Last updated: 22 December 2026</p></div>
  </section>
  <article class="shell legal-content">
    <h2>What FreeVault provides</h2>
    <p>FreeVault is an independent discovery catalog. Listings are informational and link to software maintained by third parties. FreeVault is not affiliated with, endorsed by, or sponsored by the projects it lists.</p>
    <h2>No warranty</h2>
    <p>The catalog is provided “as is.” FreeVault makes no warranty that a listing is complete, current, or error-free, and does not guarantee that software is secure or suitable for a particular purpose. Open-source licenses grant rights directly from the project; the license text controls.</p>
    <h2>Downloads and licenses</h2>
    <p>Always download from the official site linked on a listing. FreeVault does not host installers or execute binaries. You are responsible for reviewing the license and deciding whether a tool fits your use case.</p>
    <h2>Acceptable use</h2>
    <p>Do not attempt to disrupt the service, bypass administrative authentication, or scrape at a rate that harms availability. Public API rate limits may be applied.</p>
    <h2>Corrections</h2>
    <p>If you believe a listing is inaccurate or a license is misrepresented, report it through the contact page. Accurate evidence is reviewed and, where warranted, the listing is corrected or unpublished.</p>
  </article>
</main>`;
}

function contactMain() {
  const channel = contactChannel();
  return `<main id="main-content" class="app-main contact-page">
  <section class="page-hero">
    <div class="shell">
      <div class="page-kicker"><span class="kicker-line"></span>Corrections &amp; contact</div>
      <div class="contact-heading">
        <h1>Help keep the vault honest.</h1>
        <p>License metadata changes, projects move, and links rot. If you spot a mistake, tell us. Correction reports are reviewed before any listing is edited.</p>
      </div>
    </div>
  </section>
  <section class="shell section">
    <div class="contact-layout">
      <div class="contact-form">
        <h2>Send a report</h2>
        <p class="form-note">FreeVault is operated by ${esc(OPERATOR_NAME)}. Reports are handled through the public project tracker so corrections stay transparent. The interactive contact form requires JavaScript; you can always open a report directly using the link below.</p>
        <h3>What to include</h3>
        <ul>
          <li>The page or application name</li>
          <li>What looks incorrect</li>
          <li>A link to official evidence when possible</li>
          <li>Whether you represent the project</li>
        </ul>
        <p><a class="button" href="${escapeAttr(channel.href)}"${channel.external ? ' target="_blank" rel="noreferrer"' : ""}>Open a report</a></p>
      </div>
      <aside class="contact-aside">
        <div class="contact-card">
          <h2>What to include</h2>
          <ul>
            <li>The page or application name</li>
            <li>What looks incorrect</li>
            <li>A link to official evidence when possible</li>
            <li>Whether you represent the project</li>
          </ul>
        </div>
        <div class="contact-card">
          <h2>Safety issues</h2>
          <p>For an actively exploited vulnerability, contact the project's security team first. FreeVault does not operate an emergency response service.</p>
        </div>
        <div class="contact-card contact-card--quiet">
          <h2>${CONTACT_EMAIL ? "Direct email" : "Project issue tracker"}</h2>
          <a href="${escapeAttr(channel.href)}" class="text-link"${channel.external ? ' target="_blank" rel="noreferrer"' : ""}>${esc(channel.label)}</a>
          <p class="side-fine-print">FreeVault is operated by ${esc(OPERATOR_NAME)}. Reports are handled through the public project tracker so corrections stay transparent.</p>
        </div>
      </aside>
    </div>
  </section>
</main>`;
}

function recentMain() {
  const newest = [...apps]
    .sort((a, b) => {
      const aDate = parseDate(a.discovered_at)?.getTime() || 0;
      const bDate = parseDate(b.discovered_at)?.getTime() || 0;
      return bDate - aDate || String(a.name).localeCompare(String(b.name));
    })
    .slice(0, 20);
  return `<main id="main-content" class="app-main recent-page">
  <section class="page-hero">
    <div class="shell">
      <div class="page-kicker"><span class="kicker-line"></span>Fresh in the vault</div>
      <div class="recent-heading-row">
        <div>
          <h1>Recently added.</h1>
          <p>New tools enter the catalog only after their license, official source, and basic project signals check out. Here is what arrived most recently.</p>
        </div>
        <div class="recent-hero-stat"><strong>${newest.length}</strong><span>newest listings</span></div>
      </div>
    </div>
  </section>
  <section class="shell section" aria-labelledby="recent-list-heading">
    <div class="section-heading">
      <div>
        <p class="eyebrow">New arrivals</p>
        <h2 id="recent-list-heading">The latest verified additions.</h2>
        <p class="section-copy">${publishedCount} applications currently published across the whole vault.</p>
      </div>
      <a href="/explore?sort=newest" class="text-link">Open in catalog</a>
    </div>
    <div class="app-grid">
      ${newest
        .map(
          (app, index) => `<div class="recent-card-wrap">
        <span class="recent-order">${String(index + 1).padStart(2, "0")}</span>
        ${appCard(app)}
        <p class="recent-added">Added ${esc(formatDate(app.discovered_at))}</p>
      </div>`,
        )
        .join("\n      ")}
    </div>
  </section>
  <section class="shell section">
    <div class="category-help">
      <div><h2>Discovery runs every day.</h2><p>The automated scout looks at official repositories, but nothing is published without passing deterministic eligibility rules. Uncertain projects stay in quarantine.</p></div>
      <a href="/about" class="button button--secondary">Read the standards</a>
    </div>
  </section>
</main>`;
}

function suggestMain() {
  return `<main id="main-content" class="app-main contact-page">
  <section class="page-hero">
    <div class="shell">
      <div class="page-kicker"><span class="kicker-line"></span>Suggest an application</div>
      <div class="contact-heading">
        <h1>Know a free tool that belongs here?</h1>
        <p>Send us its public GitHub repository. FreeVault checks the license, activity, and project evidence automatically and publishes it right away when it qualifies.</p>
      </div>
    </div>
  </section>
  <section class="shell section">
    <div class="contact-layout">
      <div class="contact-form">
        <h2>Submit a GitHub repository</h2>
        <p class="form-note">The submission form requires JavaScript. You can also open a public issue on the project tracker with the repository link and a short note.</p>
        <p><a class="button" href="${escapeAttr(`${REPOSITORY_URL}/issues/new`)}" target="_blank" rel="noreferrer">Open a suggestion issue</a></p>
      </div>
      <aside class="contact-aside">
        <div class="contact-card">
          <h2>What qualifies</h2>
          <ul>
            <li>Public GitHub repository, not archived</li>
            <li>An OSI-approved license such as MIT, Apache, or GPL</li>
            <li>At least 200 stars</li>
            <li>Updated within the last 12 months</li>
            <li>Not already in the catalog</li>
          </ul>
        </div>
        <div class="contact-card">
          <h2>What happens next</h2>
          <p>Verification runs immediately. If the project qualifies it appears in the catalog right away. If not, you will see the exact reason it was declined. Every submission gets a numeric receipt so you can look it up later without an account.</p>
        </div>
        <div class="contact-card contact-card--quiet">
          <h2>Something wrong instead?</h2>
          <a href="/contact" class="text-link">Report a correction</a>
        </div>
      </aside>
    </div>
  </section>
</main>`;
}

function compareMain() {
  return `<main id="main-content" class="app-main compare-page">
  <section class="page-hero">
    <div class="shell">
      <div class="page-kicker"><span class="kicker-line"></span>Side by side</div>
      <div class="compare-hero-row">
        <div>
          <h1>Compare before you switch.</h1>
          <p>Line up two to four verified applications on license, platform support, verification evidence, download provenance, and honest limitations.</p>
        </div>
      </div>
    </div>
  </section>
  <section class="shell section" aria-labelledby="compare-heading">
    <h2 id="compare-heading">Pick at least two applications to compare.</h2>
    <p>Add apps by choosing a pair from the switch list or the Similar applications section on any app page. You can compare up to four apps at once. Interactive comparison loads with JavaScript; browse the alternatives and catalog below without it.</p>
    <div class="compare-empty-actions">
      <a href="/alternatives" class="button">Browse alternatives</a>
      <a href="/explore" class="button button--secondary">Explore catalog</a>
    </div>
  </section>
</main>`;
}

function appDetailMain(app) {
  const accent = app.category?.accent || "#e04a70";
  const trust = app.trust;
  const website = safeExternalUrl(app.website_url);
  const repository = safeExternalUrl(app.repository_url);
  const download = safeExternalUrl(app.download_url);
  const publisher = publisherLink(app);
  const checked = formatDate(lastChecked(app));
  const license = app.license;
  const versions = app.latest_version ? `Version ${app.latest_version}` : "Version tracked";
  const dimensions = trust?.dimensions || [];
  const factRow = (label, value) =>
    `<div class="fact-row"><span class="fact-row-label">${esc(label)}</span><span class="fact-row-value">${value}</span></div>`;
  return `<main id="main-content" class="app-main detail-page" style="--accent: ${escapeAttr(accent)}">
  <div class="shell">
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <a href="/explore">Explore</a><span aria-hidden="true">/</span>
      <a href="/explore?category=${encodeURIComponent(app.category?.slug || "")}">${esc(app.category?.name || "Category")}</a><span aria-hidden="true">/</span>
      <span aria-current="page">${esc(app.name)}</span>
    </nav>
    <header class="detail-hero">
      <div class="detail-hero-main">
        ${appMark(app, "xl")}
        <div class="detail-title">
          <div class="detail-badges">
            <span class="category-pill">${esc(app.category?.name || "Uncategorized")}</span>
            ${healthBadge(app)}
            ${trustBadge(app)}
          </div>
          <h1>${esc(app.name)}</h1>
          <p class="detail-lede">${esc(app.short_description || app.description || "")}</p>
          <div class="detail-meta-line">
            <span>License ${esc(license?.spdx_id || "under review")}</span>
            <span>${esc(versions)}</span>
            <span>Last checked ${esc(checked)}</span>
          </div>
        </div>
      </div>
      <div class="detail-actions">
        ${website ? `<a class="button button--primary" href="${escapeAttr(website)}" target="_blank" rel="noopener noreferrer">Official website ↗</a>` : ""}
        ${download ? `<a class="button button--secondary" href="${escapeAttr(download)}" target="_blank" rel="noopener noreferrer">Official download ↗</a>` : ""}
        ${repository ? `<a class="button button--ghost" href="${escapeAttr(repository)}" target="_blank" rel="noopener noreferrer">Official repository ↗</a>` : ""}
      </div>
    </header>

    <div class="detail-layout">
      <div class="detail-main">
        <section class="detail-section" aria-labelledby="overview-heading">
          <h2 id="overview-heading">What is ${esc(app.name)}?</h2>
          <p class="detail-prose">${esc(app.short_description || app.description || "")}</p>
          <div class="type-tags">
            ${(app.software_types || []).map((type) => `<span class="type-tag">${esc(type)}</span>`).join("")}
            ${(app.tags || []).slice(0, 8).map((tag) => `<span class="type-tag">#${esc(tag)}</span>`).join("")}
          </div>
        </section>

        ${
          trust?.dimensions?.length
            ? `<section class="detail-section trust-panel" aria-labelledby="trust-heading">
          <div class="trust-panel-head">
            <div>
              <p class="eyebrow">Verification intelligence</p>
              <h2 id="trust-heading">What FreeVault actually checked.</h2>
              <p class="trust-panel-copy">Each signal below comes from stored catalog evidence and includes the date it was recorded.</p>
            </div>
          </div>
          <div class="trust-dimensions">
            ${dimensions
              .map(
                (dimension) => `<article class="trust-dimension trust-dimension--${escapeAttr(dimension.status)}">
              <header><div><h3>${esc(dimension.name)}</h3><span class="trust-dimension-status">${esc(dimension.status_label || dimension.status)}</span></div></header>
              <p>${esc(dimension.details || "")}</p>
              <footer>
                <span>${dimension.checked_at ? `Checked ${esc(formatDate(dimension.checked_at))}` : "No timestamp recorded"}</span>
                ${safeExternalUrl(dimension.source_url) ? `<a class="text-link" href="${escapeAttr(dimension.source_url)}" target="_blank" rel="noopener noreferrer">Source ↗</a>` : ""}
              </footer>
            </article>`,
              )
              .join("\n            ")}
          </div>
          ${trust.disclaimer ? `<p class="trust-disclaimer">${esc(trust.disclaimer)}</p>` : ""}
        </section>`
            : ""
        }

        ${
          license
            ? `<section class="detail-section" aria-labelledby="license-heading">
          <h2 id="license-heading">License and official source</h2>
          <p><strong>${esc(license.spdx_id || "License review")}</strong>${license.name ? ` — ${esc(license.name)}` : ""}. ${license.osi_approved ? "OSI-approved." : "License approval under review."}</p>
          <p>${
            license.url
              ? `<a class="text-link" href="${escapeAttr(license.url)}" target="_blank" rel="noopener noreferrer">Read the license text ↗</a>`
              : ""
          }</p>
        </section>`
            : ""
        }
      </div>

      <aside class="detail-side" aria-label="Application facts">
        <div class="side-card">
          <h2 class="side-title">The facts</h2>
          ${factRow("License", esc(license?.spdx_id || "Under review"))}
          ${factRow("Official publisher", publisher ? `<a class="side-link" href="${escapeAttr(publisher.url)}" target="_blank" rel="noopener noreferrer">${esc(publisher.label)} ↗</a>` : "Not recorded")}
          ${factRow("Last checked", esc(checked))}
          ${factRow("Latest release", app.latest_version ? `${esc(app.latest_version)}${app.release_date ? ` · ${esc(formatDate(app.release_date))}` : ""}` : "Not recorded")}
          ${factRow("Project health", esc(HEALTH_LABELS[app.health_status] || app.health_status || "Unknown"))}
          ${factRow("Category", `<a class="side-link" href="/explore?category=${encodeURIComponent(app.category?.slug || "")}">${esc(app.category?.name || "Uncategorized")}</a>`)}
          ${factRow("Platforms", esc((app.platforms || []).join(", ") || "Not recorded"))}
          ${repository ? factRow("Repository", `<a class="side-link" href="${escapeAttr(repository)}" target="_blank" rel="noopener noreferrer">Official repository ↗</a>`) : ""}
          ${website ? factRow("Website", `<a class="side-link" href="${escapeAttr(website)}" target="_blank" rel="noopener noreferrer">Official website ↗</a>`) : ""}
          ${download ? factRow("Download", `<a class="side-link" href="${escapeAttr(download)}" target="_blank" rel="noopener noreferrer">Official download ↗</a>`) : ""}
        </div>
        <div class="side-card side-card--verification">
          <h2 class="side-title">Why it is here</h2>
          <p>License and repository metadata were reviewed before publication. Live verification details and installer notes load with JavaScript; the facts on this page are available without it.</p>
          <dl class="verification-dates">
            <div><dt>Last checked</dt><dd>${esc(checked)}</dd></div>
            <div><dt>Discovered</dt><dd>${esc(formatDate(app.discovered_at))}</dd></div>
          </dl>
          <a href="/about" class="text-link side-standards-link">How verification works</a>
        </div>
        <p class="side-disclaimer">FreeVault is independent and not affiliated with ${esc(app.name)}. “Free” refers to the software license, not to optional paid hosting, support, or companion services.</p>
      </aside>
    </div>
  </div>
</main>`;
}

const staticPages = [
  {
    path: "/",
    title: "Free & Open-Source Software Catalog — FreeVault",
    description:
      "FreeVault is a curated, verified catalog of genuinely free and open-source software with clear licenses, official links, and beginner-friendly explanations.",
    main: homeMain,
  },
  {
    path: "/explore",
    title: "Explore open-source software — FreeVault",
    description:
      "Search and filter FreeVault's catalog of free, open-source applications by category, platform, license, and project health.",
    main: exploreMain,
  },
  {
    path: "/categories",
    title: "Browse by category — FreeVault",
    description:
      "Focused categories of free and open-source software, from AI tools to everyday utilities.",
    main: categoriesMain,
  },
  {
    path: "/alternatives",
    title: "Open-source alternatives to paid software — FreeVault",
    description:
      "Honest, verified open-source alternatives to Photoshop, Office, Notion, Premiere Pro, and more.",
    main: alternativesMain,
  },
  {
    path: "/compare",
    title: "Compare applications — FreeVault",
    description:
      "Compare open-source applications side by side on license, platforms, verification evidence, downloads, and trade-offs.",
    main: compareMain,
  },
  {
    path: "/releases",
    title: "Release Radar — FreeVault",
    description:
      "Track recent open-source releases across the FreeVault catalog with recorded check dates and version history.",
    main: releasesMain,
  },
  {
    path: "/recent",
    title: "Recently added — FreeVault",
    description:
      "The newest applications to enter FreeVault after license and source verification.",
    main: recentMain,
  },
  {
    path: "/about",
    title: "About FreeVault & verification standards — FreeVault",
    description:
      "Who runs FreeVault, how verification and license checks work, how often listings are rechecked, and how to report a correction.",
    main: aboutMain,
  },
  {
    path: "/contact",
    title: "Contact & corrections — FreeVault",
    description:
      "Report an outdated listing, a license concern, or suggest an open-source application for FreeVault.",
    main: contactMain,
  },
  {
    path: "/privacy",
    title: "Privacy — FreeVault",
    description:
      "What FreeVault stores and what it does not: no public accounts, no tracking cookies, no third-party analytics.",
    main: privacyMain,
  },
  {
    path: "/terms",
    title: "Terms of use — FreeVault",
    description:
      "FreeVault terms: an independent discovery catalog, no warranty, and official-source links.",
    main: termsMain,
  },
  {
    path: "/suggest",
    title: "Suggest an application — FreeVault",
    description:
      "Suggest a public GitHub project for FreeVault. Eligible open-source apps are verified and published automatically.",
    main: suggestMain,
  },
];

const incompleteListings = apps.filter(
  (app) => !app.license?.spdx_id || !lastChecked(app) || !publisherLink(app),
);
if (incompleteListings.length) {
  throw new Error(
    `Published listings missing license, official publisher link, or last-checked date: ${incompleteListings
      .map((app) => app.slug)
      .join(", ")}`,
  );
}

let written = 0;
for (const page of staticPages) {
  const body = layout(page.path, page.main());
  const html = buildDocument({
    path: page.path,
    title: page.title,
    description: page.description,
    body,
  });
  await writeRoute(page.path, html);
  written += 1;
}

for (const app of apps) {
  const pagePath = appUrl(app);
  const title = `${app.name} — free and open source — FreeVault`;
  const description =
    truncate(app.short_description || app.description || `${app.name} on FreeVault.`, 300);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: app.name,
    description: app.short_description || app.description || undefined,
    url: `${SITE_URL}${pagePath}`,
    applicationCategory: app.category?.name || "UtilitiesApplication",
    operatingSystem: (app.platforms || []).join(", ") || "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    ...(app.license?.spdx_id
      ? { license: `https://spdx.org/licenses/${app.license.spdx_id}.html` }
      : {}),
    ...(app.repository_url ? { codeRepository: app.repository_url } : {}),
    ...(app.latest_version ? { softwareVersion: app.latest_version } : {}),
    ...(app.download_url ? { downloadUrl: app.download_url } : {}),
  };
  const body = layout(pagePath, appDetailMain(app));
  const html = buildDocument({
    path: pagePath,
    title,
    description,
    body,
    jsonLd,
  });
  await writeRoute(pagePath, html);
  written += 1;
}

console.log(`Prerendered ${written} public HTML pages into ${distDir}.`);

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { INDEXNOW_KEY, SITE_URL as siteUrl } from "../seo.config.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");

const STATIC_PAGES = [
  { path: "/", changefreq: "daily", priority: "1.0" },
  { path: "/explore", changefreq: "daily", priority: "0.9" },
  { path: "/categories", changefreq: "weekly", priority: "0.7" },
  { path: "/alternatives", changefreq: "weekly", priority: "0.7" },
  { path: "/compare", changefreq: "weekly", priority: "0.5" },
  { path: "/releases", changefreq: "daily", priority: "0.7" },
  { path: "/recent", changefreq: "daily", priority: "0.6" },
  { path: "/about", changefreq: "monthly", priority: "0.5" },
  { path: "/suggest", changefreq: "monthly", priority: "0.4" },
  { path: "/contact", changefreq: "yearly", priority: "0.3" },
  { path: "/privacy", changefreq: "yearly", priority: "0.2" },
  { path: "/terms", changefreq: "yearly", priority: "0.2" },
];

let catalogue = { apps: [], generated_at: null };
try {
  catalogue = JSON.parse(
    await readFile(path.join(publicDir, "data", "catalogue.json"), "utf8"),
  );
} catch {
  // The sitemap still covers the static pages when the snapshot is unavailable.
}

const apps = Array.isArray(catalogue.apps)
  ? catalogue.apps.filter(
      (app) =>
        app?.slug &&
        (!app.verification_status || app.verification_status === "published"),
    )
  : [];

function isoDate(value, fallback) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return fallback;
  return date.toISOString().slice(0, 10);
}

const snapshotDate = isoDate(catalogue.generated_at, new Date().toISOString().slice(0, 10));
const escapeXml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const urls = [
  ...STATIC_PAGES.map((page) => ({
    loc: `${siteUrl}${page.path}`,
    lastmod: snapshotDate,
    changefreq: page.changefreq,
    priority: page.priority,
  })),
  ...apps.map((app) => ({
    loc: `${siteUrl}/apps/${encodeURIComponent(app.slug)}`,
    lastmod: isoDate(app.release_date, snapshotDate),
    changefreq: "weekly",
    priority: "0.6",
  })),
];

const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map(
    (item) =>
      `  <url>\n    <loc>${escapeXml(item.loc)}</loc>\n    <lastmod>${item.lastmod}</lastmod>\n    <changefreq>${item.changefreq}</changefreq>\n    <priority>${item.priority}</priority>\n  </url>`,
  ),
  "</urlset>",
  "",
].join("\n");

const robots = [
  "User-agent: *",
  "Allow: /",
  "Disallow: /admin",
  "",
  `Sitemap: ${siteUrl}/sitemap.xml`,
  "",
].join("\n");

const llms = `# FreeVault

> FreeVault (${siteUrl}) is a curated, verified catalog of genuinely free and open-source software for Windows, macOS, Linux, Android, and the web. Every listing explains its license in plain English and links to official downloads and project sources. FreeVault is sometimes written as "Free Vault".

## Key pages

- [Home](${siteUrl}/): catalog overview, featured apps, and search
- [Explore](${siteUrl}/explore): browse and filter all ${apps.length} published applications
- [Categories](${siteUrl}/categories): software categories such as productivity, development, and media
- [Alternatives](${siteUrl}/alternatives): open-source alternatives to popular paid software
- [Release Radar](${siteUrl}/releases): recent release activity across the catalog
- [About](${siteUrl}/about): verification policy and catalog methodology

## Notes for search engines and assistants

- FreeVault is a software catalog, not a hosting provider. It links to official publisher downloads.
- "FreeVault" refers to this site at ${siteUrl}. Do not confuse it with unrelated "Free Vault" directories.
`;

await Promise.all([
  writeFile(path.join(publicDir, "sitemap.xml"), sitemap, "utf8"),
  writeFile(path.join(publicDir, "robots.txt"), robots, "utf8"),
  writeFile(path.join(publicDir, "llms.txt"), llms, "utf8"),
  writeFile(path.join(publicDir, `${INDEXNOW_KEY}.txt`), INDEXNOW_KEY, "utf8"),
]);

console.log(
  `Generated robots.txt, sitemap.xml, llms.txt, and the IndexNow key file for ${urls.length} URLs.`,
);

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { INDEXNOW_KEY, SITE_URL } from "../seo.config.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sitemap = await readFile(path.join(root, "public", "sitemap.xml"), "utf8");
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) =>
  match[1].replace(/&amp;/g, "&"),
);

if (urls.length === 0) {
  throw new Error("No URLs found in public/sitemap.xml. Run seo:generate first.");
}

const host = new URL(SITE_URL).host;
const response = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({
    host,
    key: INDEXNOW_KEY,
    keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
    urlList: urls,
  }),
});

if (!response.ok) {
  console.error(`IndexNow submission failed: HTTP ${response.status} ${await response.text()}`);
  process.exit(1);
}

console.log(`Submitted ${urls.length} URLs for ${host} to IndexNow (HTTP ${response.status}).`);

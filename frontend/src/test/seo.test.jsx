import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { INDEXNOW_KEY } from "../../seo.config.mjs";
import { usePageMeta } from "../hooks/useApps";

describe("usePageMeta", () => {
  it("updates title, canonical, social tags, robots, and JSON-LD", () => {
    const { unmount } = renderHook(() =>
      usePageMeta("BitChord — free and open source", "Open-source music app", {
        jsonLd: { "@type": "SoftwareApplication", name: "BitChord" },
      }),
    );

    expect(document.title).toBe("BitChord — free and open source — FreeVault");
    expect(document.querySelector('meta[name="description"]').getAttribute("content")).toBe(
      "Open-source music app",
    );
    expect(document.querySelector('link[rel="canonical"]').getAttribute("href")).toContain("/");
    expect(document.querySelector('meta[property="og:title"]').getAttribute("content")).toBe(
      document.title,
    );
    expect(document.querySelector('meta[name="robots"]').getAttribute("content")).toContain(
      "index, follow",
    );
    expect(JSON.parse(document.getElementById("page-jsonld").textContent).name).toBe("BitChord");

    unmount();
    expect(document.getElementById("page-jsonld")).toBeNull();
  });

  it("marks private pages noindex", () => {
    const { unmount } = renderHook(() =>
      usePageMeta("Admin console", "Protected FreeVault administration.", { noindex: true }),
    );

    expect(document.querySelector('meta[name="robots"]').getAttribute("content")).toBe(
      "noindex, nofollow",
    );
    unmount();
  });
});

describe("generated SEO files", () => {
  it("publishes robots.txt, sitemap.xml, llms.txt, and static crawlable HTML", () => {
    const robots = readFileSync(resolve(process.cwd(), "public/robots.txt"), "utf8");
    const sitemap = readFileSync(resolve(process.cwd(), "public/sitemap.xml"), "utf8");
    const llms = readFileSync(resolve(process.cwd(), "public/llms.txt"), "utf8");
    const html = readFileSync(resolve(process.cwd(), "index.html"), "utf8");
    const indexNowKey = readFileSync(
      resolve(process.cwd(), `public/${INDEXNOW_KEY}.txt`),
      "utf8",
    );

    expect(robots).toContain("Sitemap: https://freevault.pages.dev/sitemap.xml");
    expect(robots).toContain("Disallow: /admin");
    expect(sitemap).toContain("https://freevault.pages.dev/apps/bitchord");
    expect(sitemap).toContain("https://freevault.pages.dev/explore");
    expect(llms).toContain("FreeVault");
    expect(indexNowKey).toBe(INDEXNOW_KEY);
    expect(html).toContain('"@type": "WebSite"');
    expect(html).toContain("FreeVault — free and open-source software, verified.");
    expect(html).toContain("__SITE_URL__/");
  });

  it("gives every published snapshot listing a license, publisher link, and check date", () => {
    const catalogue = JSON.parse(
      readFileSync(resolve(process.cwd(), "public/data/catalogue.json"), "utf8"),
    );
    const published = catalogue.apps.filter(
      (app) => app?.slug && (!app.verification_status || app.verification_status === "published"),
    );
    expect(published.length).toBeGreaterThan(0);
    for (const app of published) {
      expect(app.license?.spdx_id, `${app.slug} license`).toBeTruthy();
      expect(app.last_checked, `${app.slug} last_checked`).toBeTruthy();
      expect(
        app.website_url || app.download_url || app.repository_url,
        `${app.slug} publisher link`,
      ).toBeTruthy();
    }
  });
});

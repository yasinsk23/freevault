import { describe, expect, it } from "vitest";

import { searchSnapshotApps } from "../services/catalogue";

const APPS = [
  {
    id: 1,
    name: "GIMP",
    slug: "gimp",
    short_description: "Photo editor",
    category: { name: "Photo & Design", slug: "photo-design" },
    license: { spdx_id: "GPL-3.0-or-later", name: "GNU GPL v3" },
    platforms: ["Windows", "Linux"],
    tags: ["photoshop alternative", "photo editor"],
    software_types: ["Desktop application"],
    health_status: "active",
    verification_status: "published",
    stars: 6000,
    is_featured: true,
    discovered_at: "2026-11-26T00:00:00Z",
    release_date: "2026-11-02T00:00:00Z",
  },
  {
    id: 2,
    name: "Krita",
    slug: "krita",
    short_description: "Digital painting",
    category: { name: "Photo & Design", slug: "photo-design" },
    license: { spdx_id: "GPL-3.0-or-later", name: "GNU GPL v3" },
    platforms: ["Windows", "macOS"],
    tags: ["painting"],
    software_types: ["Desktop application"],
    health_status: "active",
    verification_status: "published",
    stars: 3000,
    is_featured: false,
    discovered_at: "2026-12-01T00:00:00Z",
    release_date: "2026-10-01T00:00:00Z",
  },
  {
    id: 3,
    name: "Hidden Draft",
    slug: "hidden-draft",
    short_description: "Not published",
    category: { name: "Photo & Design", slug: "photo-design" },
    license: { spdx_id: "MIT", name: "MIT License" },
    platforms: ["Web"],
    tags: [],
    software_types: ["Web application"],
    health_status: "low_activity",
    verification_status: "quarantined",
    stars: 9999,
    is_featured: true,
  },
];

const TYPES = { desktop: "Desktop application", web: "Web application" };

describe("searchSnapshotApps", () => {
  it("searches published apps and excludes quarantined entries", () => {
    const result = searchSnapshotApps(APPS, { q: "photoshop alternative" }, TYPES);
    expect(result.items.map((app) => app.slug)).toEqual(["gimp"]);
    expect(result.total).toBe(1);
  });

  it("filters by category, platform, license, health, and software type", () => {
    expect(
      searchSnapshotApps(APPS, { category: "photo-design", platform: "windows" }, TYPES).total,
    ).toBe(2);
    expect(searchSnapshotApps(APPS, { platform: "macOS" }, TYPES).items[0].slug).toBe("krita");
    expect(searchSnapshotApps(APPS, { license: "MIT" }, TYPES).total).toBe(0);
    expect(searchSnapshotApps(APPS, { health: "low_activity" }, TYPES).total).toBe(0);
    expect(searchSnapshotApps(APPS, { software_type: "web" }, TYPES).total).toBe(0);
  });

  it("sorts and paginates snapshot results", () => {
    const newest = searchSnapshotApps(APPS, { sort: "newest" }, TYPES);
    expect(newest.items.map((app) => app.slug)).toEqual(["krita", "gimp"]);

    const page = searchSnapshotApps(APPS, { sort: "name", page: 2, page_size: 1 }, TYPES);
    expect(page.items.map((app) => app.slug)).toEqual(["krita"]);
    expect(page.total_pages).toBe(2);
    expect(page.page).toBe(2);
  });
});

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import App from "../App";

const APP = {
  id: 7,
  name: "GIMP",
  slug: "gimp",
  short_description: "A powerful free image editor for photo retouching.",
  category: { id: 2, name: "Photo & Design", slug: "photo-design", icon: "palette", accent: "#f472b6" },
  license: { id: 2, spdx_id: "GPL-3.0-or-later", name: "GNU GPL v3 or later", osi_approved: true },
  platforms: ["Windows", "macOS", "Linux"],
  tags: ["photoshop alternative", "photo editor"],
  software_types: ["Desktop application"],
  health_status: "active",
  verification_status: "published",
  latest_version: "3.2.8",
  release_date: "2026-11-02T00:00:00Z",
  stars: 6656,
  is_featured: true,
  website_url: "https://www.gimp.org/",
  download_url: "https://www.gimp.org/downloads/",
  repository_url: "https://github.com/GNOME/gimp",
  discovered_at: "2026-11-26T00:00:00Z",
  last_checked: "2026-12-10T00:00:00Z",
  last_activity: "2026-12-10T00:00:00Z",
};

function jsonResponse(data) {
  return Promise.resolve({
    ok: true,
    status: 200,
    headers: { get: () => "application/json" },
    json: () => Promise.resolve(data),
  });
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn((url) => {
      const target = String(url);
      if (target.includes("/api/filters")) {
        return jsonResponse({
          categories: [
            { id: 2, name: "Photo & Design", slug: "photo-design", icon: "palette", accent: "#f472b6", description: "Design tools", count: 4 },
          ],
          platforms: [{ name: "Windows", slug: "windows" }],
          licenses: [{ spdx_id: "GPL-3.0-or-later", name: "GNU GPL v3 or later", osi_approved: true }],
          software_types: { desktop: "Desktop application" },
          health: [{ slug: "active", name: "Active", description: "Active project" }],
        });
      }
      if (target.includes("/api/apps/search")) {
        return jsonResponse({
          results: [APP],
          page: 1,
          page_size: 12,
          total: 1,
          total_pages: 1,
          query: "",
        });
      }
      return jsonResponse({});
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Explore route", () => {
  it("renders the catalog heading and fetches applications", async () => {
    render(
      <MemoryRouter initialEntries={["/explore"]}>
        <App />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: "Find exactly what you need." }),
    ).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "GIMP" })).toBeInTheDocument();
    expect(screen.getAllByText("GPL-3.0-or-later").length).toBeGreaterThan(0);
    expect(screen.getByText("1 verified app found")).toBeInTheDocument();
  });

  it("shows active filters reflected from the URL", async () => {
    render(
      <MemoryRouter initialEntries={["/explore?q=photo"]}>
        <App />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: /results for “photo”/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /remove filter “photo”/i })).toBeInTheDocument();
  });
});

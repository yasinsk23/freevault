import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AppDetail from "../pages/AppDetail";

const APP = {
  id: 7,
  name: "GIMP",
  slug: "gimp",
  short_description: "A powerful free image editor for photo retouching.",
  category: { id: 2, name: "Photo & Design", slug: "photo-design", icon: "palette", accent: "#f472b6" },
  license: { id: 2, spdx_id: "GPL-3.0-or-later", name: "GNU GPL v3 or later", osi_approved: true },
  platforms: ["Android", "Windows", "macOS", "Linux"],
  tags: ["photo editor"],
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
  installers: [
    {
      id: 1,
      platform: "android",
      architecture: "arm64",
      version: "3.2.8",
      size_bytes: 1024,
      sha256: "a".repeat(64),
      verified_at: "2026-12-10T00:00:00Z",
      download_url: "/api/installers/1/download",
    },
  ],
  direct_downloads: [],
  similar_apps: [],
  releases: [],
};

function jsonResponse(data) {
  return Promise.resolve({
    ok: true,
    status: 200,
    headers: { get: () => "application/json" },
    json: () => Promise.resolve(data),
  });
}

describe("AppDetail download actions", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url) => {
        const target = String(url);
        if (target.includes("/comments")) return jsonResponse([]);
        if (target.includes("/api/apps/gimp")) return jsonResponse(APP);
        return jsonResponse({});
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("scrolls to download options without changing the route hash", async () => {
    const user = userEvent.setup();
    const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");

    render(
      <MemoryRouter initialEntries={["/apps/gimp"]}>
        <Routes>
          <Route path="/apps/:slug" element={<AppDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    const button = await screen.findByRole("button", { name: /install with freevault/i });
    expect(button).toBeInTheDocument();
    expect(document.querySelector('a[href="#installer-store"]')).toBeNull();

    await user.click(button);

    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
  });
});

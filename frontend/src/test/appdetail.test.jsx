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

  it("labels a source-only download as source code", async () => {
    const sourceApp = {
      ...APP,
      name: "PDF.js",
      slug: "mozilla-pdf-js",
      installers: [],
      direct_downloads: [
        {
          platform: "source",
          architecture: "universal",
          version: "v6.5.438",
          file_name: "pdf.js-v6.5.438.zip",
          url: "https://github.com/mozilla/pdf.js/archive/refs/tags/v6.5.438.zip",
          source: "GitHub source archive",
          artifact: "source",
        },
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn((url) => {
        const target = String(url);
        if (target.includes("/comments")) return jsonResponse([]);
        if (target.includes("/api/apps/mozilla-pdf-js")) return jsonResponse(sourceApp);
        return jsonResponse({});
      }),
    );

    render(
      <MemoryRouter initialEntries={["/apps/mozilla-pdf-js"]}>
        <Routes>
          <Route path="/apps/:slug" element={<AppDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    const button = await screen.findByRole("button", { name: /get source code/i });
    expect(button).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Source code for PDF.js" })).toBeInTheDocument();
    expect(screen.queryByText(/install pdf\\.js for source/i)).toBeNull();
  });
});

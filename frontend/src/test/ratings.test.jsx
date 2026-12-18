import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import CategoryCard from "../components/CategoryCard";
import AppRating from "../components/StarRating";
import {
  getPendingRatingDownloads,
  markAppRated,
  recordDownload,
  snoozeRatingPrompt,
} from "../services/ratings";

const DOWNLOADS_KEY = "freevault:pending-ratings:v1";

function jsonResponse(data) {
  return Promise.resolve({
    ok: true,
    status: 200,
    headers: { get: () => "application/json" },
    json: () => Promise.resolve(data),
  });
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CategoryCard app logos", () => {
  it("shows tiny real catalog app logos beside the application count", () => {
    const category = {
      id: 1,
      name: "Photo & Design",
      slug: "photo-design",
      icon: "palette",
      accent: "#f472b6",
      description: "Design tools",
      application_count: 12,
      top_apps: [
        { id: 1, name: "GIMP", slug: "gimp", repository_url: "https://github.com/GNOME/gimp" },
        { id: 2, name: "Inkscape", slug: "inkscape", repository_url: "https://github.com/inkscape/inkscape" },
        { id: 3, name: "Krita", slug: "krita", repository_url: "https://github.com/KDE/krita" },
        { id: 4, name: "Blender", slug: "blender", repository_url: "https://github.com/blender/blender" },
        { id: 5, name: "Darktable", slug: "darktable", repository_url: "https://github.com/darktable-org/darktable" },
      ],
    };
    const { container } = render(
      <MemoryRouter>
        <CategoryCard category={category} />
      </MemoryRouter>,
    );
    expect(screen.getByText("12 apps")).toBeInTheDocument();
    expect(container.querySelectorAll(".category-app-logos .app-mark")).toHaveLength(5);
  });
});

describe("download rating memory", () => {
  it("does not prompt during the same visit, prompts on a later visit, and can snooze", () => {
    recordDownload({ slug: "gimp", name: "GIMP" });
    expect(getPendingRatingDownloads()).toHaveLength(0);

    window.localStorage.setItem(
      DOWNLOADS_KEY,
      JSON.stringify([
        { slug: "gimp", name: "GIMP", downloadedAt: Date.now() - 1000, visitId: "earlier-visit" },
      ]),
    );
    expect(getPendingRatingDownloads().map((item) => item.slug)).toEqual(["gimp"]);

    snoozeRatingPrompt("gimp");
    expect(getPendingRatingDownloads()).toHaveLength(0);

    markAppRated("gimp");
    expect(JSON.parse(window.localStorage.getItem(DOWNLOADS_KEY))).toEqual([]);
  });
});

describe("AppRating", () => {
  it("submits an anonymous rating with feedback and clears the pending prompt", async () => {
    window.localStorage.setItem(
      DOWNLOADS_KEY,
      JSON.stringify([
        { slug: "gimp", name: "GIMP", downloadedAt: Date.now() - 1000, visitId: "earlier-visit" },
      ]),
    );
    const calls = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((url, options = {}) => {
        calls.push({ url: String(url), options });
        if (options.method === "POST") {
          return jsonResponse({
            average: 5,
            count: 1,
            distribution: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 1 },
            user_rating: 5,
            message: "Thanks for rating this app.",
          });
        }
        return jsonResponse({
          average: null,
          count: 0,
          distribution: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 },
          user_rating: null,
        });
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AppRating slug="gimp" appName="GIMP" />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/No ratings yet/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "5 stars" }));
    await user.type(screen.getByLabelText(/Optional note/i), "Great editor");
    await user.click(screen.getByRole("button", { name: "Submit rating" }));

    expect(await screen.findByText("Thanks for rating this app.")).toBeInTheDocument();
    const post = calls.find((call) => call.options.method === "POST");
    expect(post).toBeTruthy();
    expect(post.url).toContain("/api/apps/gimp/ratings");
    const body = JSON.parse(post.options.body);
    expect(body.score).toBe(5);
    expect(body.feedback).toBe("Great editor");
    expect(body.source).toBe("app_page");
    expect(body.client_id).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
    await waitFor(() => {
      expect(JSON.parse(window.localStorage.getItem(DOWNLOADS_KEY))).toEqual([]);
    });
  });
});

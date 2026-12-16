import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import AppCard from "../components/AppCard";
import AppMark from "../components/AppMark";
import GitHubDownloadGuide from "../components/GitHubDownloadGuide";
import Navbar from "../components/Navbar";
import SearchBar from "../components/SearchBar";
import { HealthBadge, VerificationBadge } from "../components/StatusBadge";

const APP = {
  id: 1,
  name: "Ollama",
  slug: "ollama",
  short_description: "Run open language models locally.",
  category: { id: 1, name: "AI & Machine Learning", slug: "ai-machine-learning", icon: "sparkles", accent: "#a78bfa" },
  license: { id: 1, spdx_id: "MIT", name: "MIT License", osi_approved: true },
  platforms: ["Windows", "macOS", "Linux"],
  tags: ["local ai", "llm"],
  software_types: ["Desktop application"],
  health_status: "active",
  verification_status: "published",
  latest_version: "0.40.22",
  release_date: "2026-12-08T00:00:00Z",
  stars: 189842,
  is_featured: true,
  website_url: "https://ollama.com/",
  download_url: "https://ollama.com/download",
  repository_url: "https://github.com/ollama/ollama",
  discovered_at: "2026-11-28T00:00:00Z",
  last_checked: "2026-12-10T00:00:00Z",
  last_activity: "2026-12-10T00:00:00Z",
};

function renderWithRouter(ui) {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
}

describe("AppCard", () => {
  it("renders app facts and links to the detail page", () => {
    renderWithRouter(<AppCard app={APP} />);
    expect(screen.getByRole("heading", { name: "Ollama" })).toBeInTheDocument();
    expect(screen.getByText("Run open language models locally.")).toBeInTheDocument();
    expect(screen.getByText("MIT")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("Featured")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /view ollama/i })).toHaveAttribute(
      "href",
      "/apps/ollama",
    );
  });

  it("shows low activity health distinctly", () => {
    renderWithRouter(<AppCard app={{ ...APP, name: "GPT4All", slug: "gpt4all", health_status: "low_activity", is_featured: false }} />);
    expect(screen.getByText("Low activity")).toBeInTheDocument();
  });
});

describe("AppMark", () => {
  it("renders the repository owner avatar when available", () => {
    const { container } = render(<AppMark app={APP} />);
    const image = container.querySelector("img.app-mark-logo");
    expect(image).toBeInTheDocument();
    expect(image).toHaveAttribute("src", "https://github.com/ollama.png?size=128");
    expect(image).toHaveAttribute("referrerpolicy", "no-referrer");
  });

  it("falls back to initials when no logo is available or the image fails", () => {
    render(<AppMark app={{ ...APP, name: "Local Notes", repository_url: null }} />);
    expect(screen.getByText("LN")).toBeInTheDocument();

    const { container } = render(<AppMark app={{ ...APP, name: "Zed" }} />);
    const image = container.querySelector("img.app-mark-logo");
    fireEvent.error(image);
    expect(screen.getByText("ZE")).toBeInTheDocument();
  });
});

describe("StatusBadge", () => {
  it("renders health and verification labels", () => {
    render(
      <div>
        <HealthBadge status="maintained" />
        <VerificationBadge />
      </div>,
    );
    expect(screen.getByText("Maintained")).toBeInTheDocument();
    expect(screen.getByText("License checked")).toBeInTheDocument();
  });
});

describe("GitHubDownloadGuide", () => {
  it("explains GitHub assets and switches platform tips", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const githubApp = {
      ...APP,
      download_url: "https://github.com/ollama/ollama/releases/tag/v0.40.22",
      platforms: ["Windows", "Linux"],
    };

    render(<GitHubDownloadGuide app={githubApp} onClose={onClose} />);

    expect(screen.getByRole("dialog", { name: /how to download ollama/i })).toBeInTheDocument();
    expect(screen.getByText(/Do not download/i)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /open the release page/i }),
    ).toHaveAttribute("href", githubApp.download_url);

    await user.click(screen.getByRole("tab", { name: "Linux" }));
    expect(screen.getByText(/AppImage usually runs without installing/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /close download guide/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("SearchBar", () => {
  it("submits the trimmed search term", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithRouter(<SearchBar onSubmit={onSubmit} />);

    await user.type(screen.getByRole("searchbox"), "  video editor  ");
    await user.click(screen.getByRole("button", { name: /^search$/i }));

    expect(onSubmit).toHaveBeenCalledWith("video editor");
  });

  it("clears the input with the clear button", async () => {
    const user = userEvent.setup();
    renderWithRouter(<SearchBar defaultValue="gimp" />);
    await user.click(screen.getByRole("button", { name: /clear search/i }));
    expect(screen.getByRole("searchbox")).toHaveValue("");
  });
});

const themeStorage = new Map();
const localStorageMock = {
  getItem: (key) => (themeStorage.has(key) ? themeStorage.get(key) : null),
  setItem: (key, value) => themeStorage.set(key, String(value)),
  removeItem: (key) => themeStorage.delete(key),
  clear: () => themeStorage.clear(),
};

describe("Navbar", () => {
  afterEach(() => {
    delete window.__TAURI_INTERNALS__;
    delete document.documentElement.dataset.theme;
    themeStorage.clear();
  });

  it("shows history controls inside the desktop shell", () => {
    window.__TAURI_INTERNALS__ = {};
    renderWithRouter(<Navbar />);

    expect(screen.getByRole("button", { name: "Go back" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Go forward" })).toBeInTheDocument();
  });

  it("keeps history controls out of the web build", () => {
    renderWithRouter(<Navbar />);

    expect(screen.queryByRole("button", { name: "Go back" })).not.toBeInTheDocument();
  });

  it("toggles and persists the light theme", async () => {
    const user = userEvent.setup();
    Object.defineProperty(window, "localStorage", {
      value: localStorageMock,
      configurable: true,
    });
    renderWithRouter(<Navbar />);

    await user.click(screen.getByRole("button", { name: "Switch to light theme" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(window.localStorage.getItem("freevault-theme")).toBe("light");
    expect(screen.getByRole("button", { name: "Switch to dark theme" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Switch to dark theme" }));
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(window.localStorage.getItem("freevault-theme")).toBe("dark");
  });
});

import { describe, expect, it } from "vitest";

import {
  appInitials,
  appLogoUrl,
  formatCount,
  formatDate,
  formatRelativeDate,
  licenseExplanation,
  pluralize,
  safeExternalUrl,
} from "../utils";

describe("formatCount", () => {
  it("formats small, thousands, and millions", () => {
    expect(formatCount(0)).toBe("0");
    expect(formatCount(999)).toBe("999");
    expect(formatCount(2_500)).toBe("2.5k");
    expect(formatCount(38_650)).toBe("39k");
    expect(formatCount(1_250_000)).toBe("1.3m");
  });
});

describe("date helpers", () => {
  it("handles invalid and missing dates safely", () => {
    expect(formatDate(null)).toBe("Not available");
    expect(formatDate("not-a-date")).toBe("Not available");
    expect(formatRelativeDate(null)).toBe("Not checked yet");
  });

  it("formats a valid ISO date", () => {
    expect(formatDate("2026-12-10T12:00:00Z")).toMatch(/Dec 10, 2026/);
  });

  it("treats naive SQLite timestamps as UTC", () => {
    expect(formatDate("2026-12-10T00:00:00")).toBe("Dec 10, 2026");
    expect(formatDate("2026-12-10")).toBe("Dec 10, 2026");
  });
});

describe("appInitials", () => {
  it("uses one or two letters from the name", () => {
    expect(appInitials("Ollama")).toBe("OL");
    expect(appInitials("Super Productivity")).toBe("SP");
    expect(appInitials("")).toBe("FV");
  });
});

describe("safeExternalUrl", () => {
  it("accepts only http and https links", () => {
    expect(safeExternalUrl("https://example.org/app")).toBe("https://example.org/app");
    expect(safeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(safeExternalUrl("file:///C:/app.exe")).toBeNull();
    expect(safeExternalUrl("")).toBeNull();
  });
});

describe("licenseExplanation", () => {
  it("explains major license families without legal advice", () => {
    expect(licenseExplanation("MIT")).toMatch(/permissive/i);
    expect(licenseExplanation("GPL-3.0-only")).toMatch(/copyleft/i);
    expect(licenseExplanation("AGPL-3.0-only")).toMatch(/network/i);
    expect(licenseExplanation("MPL-2.0")).toMatch(/file-level/i);
    expect(licenseExplanation(null)).toMatch(/manual review/i);
  });
});

describe("pluralize", () => {
  it("uses singular and plural forms", () => {
    expect(pluralize(1, "app")).toBe("1 app");
    expect(pluralize(2, "app")).toBe("2 apps");
    expect(pluralize(0, "category", "categories")).toBe("0 categories");
  });
});


describe("appLogoUrl", () => {
  it("derives a GitHub owner avatar from the repository URL", () => {
    expect(appLogoUrl({ repository_url: "https://github.com/ollama/ollama" })).toBe(
      "https://github.com/ollama.png?size=128",
    );
  });

  it("prefers an explicit safe logo URL", () => {
    expect(
      appLogoUrl({
        logo_url: "https://example.org/logo.png",
        repository_url: "https://github.com/ollama/ollama",
      }),
    ).toBe("https://example.org/logo.png");
  });

  it("ignores non-GitHub and unsafe repository URLs", () => {
    expect(appLogoUrl({ repository_url: "https://gitlab.com/owner/app" })).toBeNull();
    expect(appLogoUrl({ repository_url: "javascript:alert(1)" })).toBeNull();
    expect(appLogoUrl({ repository_url: "https://github.com/" })).toBeNull();
    expect(appLogoUrl({})).toBeNull();
  });
});

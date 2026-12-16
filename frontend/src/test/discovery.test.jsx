import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import TrustPanel from "../components/TrustPanel";
import { TrustBadge } from "../components/StatusBadge";

const TRUST = {
  status: "verified",
  label: "Verified",
  checked_at: "2026-12-10T10:00:00Z",
  disclaimer:
    "FreeVault records metadata, license, and link checks. These are not a malware scan or a security certification.",
  dimensions: [
    {
      key: "metadata",
      name: "Metadata",
      status: "verified",
      status_label: "Verified",
      checked_at: "2026-12-10T10:00:00Z",
      source_url: "https://github.com/example/app",
      details: "Name, description, category, version, and repository metadata recorded.",
    },
    {
      key: "integrity",
      name: "File integrity",
      status: "pending",
      status_label: "Pending verification",
      checked_at: null,
      source_url: null,
      details: "No download with a checksum on record.",
    },
  ],
};

const APP = {
  slug: "example",
  trust: TRUST,
  installers: [
    {
      id: 7,
      platform: "windows",
      architecture: "x64",
      version: "1.0.0",
      file_name: "example-setup.exe",
      size_bytes: 1024,
      sha256: "a".repeat(64),
      verified_at: "2026-12-10T10:00:00Z",
      download_url: "/api/installers/7/download",
    },
  ],
  direct_downloads: [
    {
      platform: "linux",
      architecture: "x64",
      version: "1.0.0",
      file_name: "example.AppImage",
      size_bytes: 2048,
      sha256: null,
      url: "https://example.org/example.AppImage",
      source: "GitHub release",
    },
  ],
};

describe("TrustBadge", () => {
  it("renders the overall verification label", () => {
    render(<TrustBadge trust={TRUST} />);
    expect(screen.getByText("Verified")).toBeInTheDocument();
  });

  it("renders failed states distinctly", () => {
    render(<TrustBadge trust={{ status: "failed", label: "Verification failed" }} />);
    expect(screen.getByText("Verification failed")).toBeInTheDocument();
  });
});

describe("TrustPanel", () => {
  it("shows dimensions, checksums, provenance, and disclaimer", () => {
    render(
      <MemoryRouter>
        <TrustPanel app={APP} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: /what freevault actually checked/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Metadata" })).toBeInTheDocument();
    expect(screen.getByText(/not a malware scan or a security certification/i)).toBeInTheDocument();
    expect(screen.getByText("example-setup.exe")).toBeInTheDocument();
    expect(screen.getByText("FreeVault verified mirror")).toBeInTheDocument();
    expect(screen.getByText("GitHub release direct download")).toBeInTheDocument();
    expect(screen.getByText("Not published")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /source/i })).toHaveAttribute(
      "href",
      "https://github.com/example/app",
    );
  });
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import InstallerPicker, { formatBytes } from "../components/InstallerPicker";

const APP = {
  name: "Rufus",
  latest_version: "v4.17",
  download_url: "https://rufus.ie/",
};

const INSTALLERS = [
  {
    id: 1,
    platform: "windows",
    architecture: "x64",
    version: "v4.16",
    file_name: "rufus-4.16.exe",
    size_bytes: 1985016,
    sha256: "8351a56c134aa6dd26a930d702cc3fd57f11ef90b17e55a8de960d5a73d46cfc",
    content_type: "application/vnd.microsoft.portable-executable",
    verified_at: "2026-12-14T00:00:00Z",
    download_url: "/api/installers/1/download",
  },
  {
    id: 2,
    platform: "macos",
    architecture: "arm64",
    version: "v4.16",
    file_name: "rufus-4.16.dmg",
    size_bytes: 2097152,
    sha256: "a".repeat(64),
    verified_at: "2026-12-14T00:00:00Z",
    download_url: "/api/installers/2/download",
  },
];

function useWindowsNavigator() {
  vi.stubGlobal("navigator", {
    ...window.navigator,
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    platform: "Win32",
  });
}

describe("InstallerPicker", () => {
  it("selects the build for the current platform and links to the stable download", () => {
    useWindowsNavigator();
    render(<InstallerPicker app={APP} installers={INSTALLERS} />);

    expect(
      screen.getByRole("heading", { name: "Install Rufus for Windows" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Windows · 64-bit")).toBeInTheDocument();
    expect(screen.getByText("1.9 MB")).toBeInTheDocument();
    expect(screen.getByText("8351a56c134aa6dd…")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /download v4.16/i })).toHaveAttribute(
      "href",
      "/api/installers/1/download",
    );
    expect(
      screen.getByText(/Version v4.17 is tracked upstream/i),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /official source/i })).toHaveAttribute(
      "href",
      "https://rufus.ie/",
    );
  });

  it("switches platform without losing the install action", async () => {
    useWindowsNavigator();
    const user = userEvent.setup();
    render(<InstallerPicker app={APP} installers={INSTALLERS} />);

    await user.click(screen.getByRole("button", { name: "macOS" }));

    expect(
      screen.getByRole("heading", { name: "Install Rufus for macOS" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /download v4.16/i })).toHaveAttribute(
      "href",
      "/api/installers/2/download",
    );
  });

  it("offers a build selector when one platform has multiple builds", async () => {
    useWindowsNavigator();
    const user = userEvent.setup();
    const installers = [
      ...INSTALLERS,
      {
        ...INSTALLERS[0],
        id: 3,
        architecture: "arm64",
        version: "v4.15",
        size_bytes: 1800000,
        sha256: "b".repeat(64),
        download_url: "/api/installers/3/download",
      },
    ];
    render(<InstallerPicker app={APP} installers={installers} />);

    const selector = screen.getByLabelText("Build");
    await user.selectOptions(selector, "3");
    expect(screen.getByRole("link", { name: /download v4.15/i })).toHaveAttribute(
      "href",
      "/api/installers/3/download",
    );
  });

  it("formats installer sizes defensively", () => {
    expect(formatBytes(0)).toBe("Size not recorded");
    expect(formatBytes(null)).toBe("Size not recorded");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(193809816)).toBe("185 MB");
  });
});

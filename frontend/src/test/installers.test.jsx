import { render, screen, within } from "@testing-library/react";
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
    platform: "android",
    architecture: "arm64",
    version: "v4.16",
    file_name: "rufus-4.16-arm64.apk",
    size_bytes: 20971520,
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
  it("renders separate Windows and Android install sections", () => {
    useWindowsNavigator();
    render(<InstallerPicker app={APP} installers={INSTALLERS} />);

    const windows = screen.getByRole("region", { name: "Windows download" });
    const android = screen.getByRole("region", { name: "Android download" });

    expect(
      within(windows).getByRole("heading", { name: "Install Rufus for Windows" }),
    ).toBeInTheDocument();
    expect(
      within(android).getByRole("heading", { name: "Install Rufus for Android" }),
    ).toBeInTheDocument();

    expect(within(windows).getByText("Windows · 64-bit")).toBeInTheDocument();
    expect(within(android).getByText("Android · ARM64")).toBeInTheDocument();
    expect(within(windows).getByText("1.9 MB")).toBeInTheDocument();
    expect(within(android).getByText("20 MB")).toBeInTheDocument();
    expect(within(windows).getByText("8351a56c134aa6dd…")).toBeInTheDocument();

    expect(within(windows).getByRole("link", { name: /download v4.16/i })).toHaveAttribute(
      "href",
      "/api/installers/1/download",
    );
    expect(within(android).getByRole("link", { name: /download v4.16/i })).toHaveAttribute(
      "href",
      "/api/installers/2/download",
    );
    expect(screen.getAllByText(/Version v4.17 is tracked upstream/i)).toHaveLength(2);
  });

  it("offers a labelled build selector per platform", async () => {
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

    const windows = screen.getByRole("region", { name: "Windows download" });
    const selector = within(windows).getByLabelText("Windows build");
    await user.selectOptions(selector, "3");

    expect(within(windows).getByRole("link", { name: /download v4.15/i })).toHaveAttribute(
      "href",
      "/api/installers/3/download",
    );
    expect(within(windows).getByText("Windows · ARM64")).toBeInTheDocument();
  });

  it("formats installer sizes defensively", () => {
    expect(formatBytes(0)).toBe("Size not recorded");
    expect(formatBytes(null)).toBe("Size not recorded");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(193809816)).toBe("185 MB");
  });
});

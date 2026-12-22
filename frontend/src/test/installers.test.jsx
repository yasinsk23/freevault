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

  it("renders direct publisher links when no verified mirror exists", () => {
    useWindowsNavigator();
    const directDownloads = [
      {
        platform: "windows",
        architecture: "x64",
        version: "v4.17",
        file_name: "rufus-4.17.exe",
        size_bytes: 2100000,
        sha256: "c".repeat(64),
        url: "https://github.com/pbatard/rufus/releases/download/v4.17/rufus-4.17.exe",
        release_url: "https://github.com/pbatard/rufus/releases/tag/v4.17",
      },
      {
        platform: "macos",
        architecture: "universal",
        version: "v4.17",
        file_name: "rufus-4.17.dmg",
        size_bytes: 3200000,
        sha256: null,
        url: "https://github.com/pbatard/rufus/releases/download/v4.17/rufus-4.17.dmg",
        release_url: "https://github.com/pbatard/rufus/releases/tag/v4.17",
      },
    ];

    render(<InstallerPicker app={APP} installers={[]} directDownloads={directDownloads} />);

    const windows = screen.getByRole("region", { name: "Windows direct download" });
    const macos = screen.getByRole("region", { name: "macOS direct download" });

    expect(screen.getByText("Official downloads")).toBeInTheDocument();
    expect(within(windows).getByText("Official direct download")).toBeInTheDocument();
    expect(within(windows).getByText("Windows · 64-bit")).toBeInTheDocument();
    expect(within(windows).getByText("2.0 MB")).toBeInTheDocument();
    expect(within(macos).getByText("macOS · Universal")).toBeInTheDocument();
    expect(within(macos).getByText("Not published")).toBeInTheDocument();

    const link = within(windows).getByRole("link", { name: /download v4.17/i });
    expect(link).toHaveAttribute(
      "href",
      "https://github.com/pbatard/rufus/releases/download/v4.17/rufus-4.17.exe",
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(
      within(windows).getByText(/this button downloads rufus-4.17.exe straight from the publisher/i),
    ).toBeInTheDocument();
  });

  it("shows a verified section and a direct section side by side", () => {
    useWindowsNavigator();
    const directDownloads = [
      {
        platform: "android",
        architecture: "arm64",
        version: "v4.17",
        file_name: "rufus-4.17.apk",
        size_bytes: 20000000,
        sha256: null,
        url: "https://github.com/pbatard/rufus/releases/download/v4.17/rufus-4.17.apk",
        release_url: null,
      },
    ];

    render(
      <InstallerPicker app={APP} installers={[INSTALLERS[0]]} directDownloads={directDownloads} />,
    );

    expect(screen.getByText("Verified installs")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Windows download" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Android direct download" })).toBeInTheDocument();
  });

  it("labels an official source archive without calling it an installer", () => {
    const directDownloads = [
      {
        platform: "source",
        architecture: "universal",
        version: "v6.5.438",
        file_name: "pdf.js-v6.5.438.zip",
        size_bytes: null,
        sha256: null,
        url: "https://github.com/mozilla/pdf.js/archive/refs/tags/v6.5.438.zip",
        release_url: "https://github.com/mozilla/pdf.js/releases/tag/v6.5.438",
        source: "GitHub source archive",
        artifact: "source",
      },
    ];

    render(<InstallerPicker app={{ ...APP, name: "PDF.js" }} installers={[]} directDownloads={directDownloads} />);

    const source = screen.getByRole("region", { name: "Source code download" });
    expect(
      within(source).getByRole("heading", { name: "Source code for PDF.js" }),
    ).toBeInTheDocument();
    expect(within(source).getByText("GitHub source archive")).toBeInTheDocument();
    expect(within(source).getByText("Source archive")).toBeInTheDocument();
    expect(within(source).getByRole("link", { name: /download source v6.5.438/i })).toHaveAttribute(
      "href",
      "https://github.com/mozilla/pdf.js/archive/refs/tags/v6.5.438.zip",
    );
    expect(within(source).getByText(/official source archive pdf\.js-v6\.5\.438\.zip/i)).toBeInTheDocument();
  });

  it("shows verified and official direct downloads for the same platform", () => {
    useWindowsNavigator();
    const directDownloads = [
      {
        platform: "android",
        architecture: "arm64",
        version: "v1.11.1",
        file_name: "BitChord-v1.11.1_arm64-v8a.apk",
        size_bytes: 50569645,
        sha256: "d".repeat(64),
        url: "https://github.com/kushagrasinghx/BitChord/releases/download/v1.11.1/BitChord-v1.11.1_arm64-v8a.apk",
        release_url: "https://github.com/kushagrasinghx/BitChord/releases/tag/v1.11.1",
      },
    ];

    render(
      <InstallerPicker app={APP} installers={[INSTALLERS[1]]} directDownloads={directDownloads} />,
    );

    const verified = screen.getByRole("region", { name: "Android download" });
    const direct = screen.getByRole("region", { name: "Android direct download" });
    expect(within(verified).getByRole("link", { name: /download v4.16/i })).toHaveAttribute(
      "href",
      "/api/installers/2/download",
    );
    expect(within(direct).getByRole("link", { name: /download v1.11.1/i })).toHaveAttribute(
      "href",
      directDownloads[0].url,
    );
  });

  it("lets visitors choose between official direct builds and variants", async () => {
    vi.stubGlobal("navigator", {
      ...window.navigator,
      userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 arm64",
      platform: "Linux armv8l",
    });
    const user = userEvent.setup();
    const directDownloads = [
      {
        platform: "android",
        architecture: "universal",
        version: "v1.11.1",
        file_name: "BitChord-v1.11.1.apk",
        size_bytes: 91358692,
        sha256: "e".repeat(64),
        url: "https://github.com/kushagrasinghx/BitChord/releases/download/v1.11.1/BitChord-v1.11.1.apk",
        release_url: "https://github.com/kushagrasinghx/BitChord/releases/tag/v1.11.1",
      },
      {
        platform: "android",
        architecture: "arm64",
        version: "v1.11.1",
        file_name: "BitChord-v1.11.1_arm64-v8a.apk",
        size_bytes: 50569645,
        sha256: "f".repeat(64),
        url: "https://github.com/kushagrasinghx/BitChord/releases/download/v1.11.1/BitChord-v1.11.1_arm64-v8a.apk",
        release_url: "https://github.com/kushagrasinghx/BitChord/releases/tag/v1.11.1",
      },
      {
        platform: "android",
        architecture: "arm64",
        variant: "Android TV",
        version: "v1.11.1",
        file_name: "BitChordTV-v1.11.1_arm64-v8a.apk",
        size_bytes: 39936307,
        sha256: "0".repeat(64),
        url: "https://github.com/kushagrasinghx/BitChord/releases/download/v1.11.1/BitChordTV-v1.11.1_arm64-v8a.apk",
        release_url: "https://github.com/kushagrasinghx/BitChord/releases/tag/v1.11.1",
      },
    ];

    render(
      <InstallerPicker
        app={{ ...APP, name: "BitChord" }}
        installers={[]}
        directDownloads={directDownloads}
      />,
    );

    const android = screen.getByRole("region", { name: "Android direct download" });
    expect(within(android).getByRole("link", { name: /download v1.11.1/i })).toHaveAttribute(
      "href",
      directDownloads[0].url,
    );
    expect(within(android).getByText("Android · Universal")).toBeInTheDocument();

    await user.selectOptions(
      within(android).getByLabelText("Android direct build"),
      "https://github.com/kushagrasinghx/BitChord/releases/download/v1.11.1/BitChordTV-v1.11.1_arm64-v8a.apk|Android TV|arm64",
    );

    expect(within(android).getByRole("link", { name: /download v1.11.1/i })).toHaveAttribute(
      "href",
      directDownloads[2].url,
    );
    expect(within(android).getByText("Android (Android TV) · ARM64")).toBeInTheDocument();
  });

  it("credits the build source when it is not the publisher", () => {
    const directDownloads = [
      {
        platform: "android",
        architecture: "universal",
        version: "3.13.0",
        file_name: "de.danoeh.antennapod_3130095.apk",
        size_bytes: 16592245,
        sha256: null,
        url: "https://f-droid.org/repo/de.danoeh.antennapod_3130095.apk",
        release_url: "https://github.com/AntennaPod/AntennaPod/releases/tag/3.13.0",
        source: "F-Droid",
      },
    ];

    render(<InstallerPicker app={APP} installers={[]} directDownloads={directDownloads} />);

    const android = screen.getByRole("region", { name: "Android direct download" });
    expect(within(android).getByText("F-Droid direct download")).toBeInTheDocument();
    expect(
      within(android).getByText(/from F-Droid, which builds it from the project's published source/i),
    ).toBeInTheDocument();
  });
});

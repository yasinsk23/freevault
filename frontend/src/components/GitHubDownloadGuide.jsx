import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Code2,
  Download,
  ExternalLink,
  Github,
  Globe,
  Info,
  MousePointerClick,
  X,
} from "lucide-react";

import { recordDownload } from "../services/ratings";
import { safeExternalUrl } from "../utils";

const PLATFORM_ORDER = ["Windows", "macOS", "Linux", "Android", "iOS", "Web"];

const PLATFORM_HELP = {
  Windows: {
    files: ".exe, .msi, or a portable .zip",
    tip: "Choose the normal 64-bit installer if there is one. Only pick ARM64 if you know your PC uses an ARM processor.",
  },
  macOS: {
    files: ".dmg, .pkg, or a .zip",
    tip: "Choose Apple Silicon or arm64 for M1–M4 Macs. Choose Intel or x64 for older Macs.",
  },
  Linux: {
    files: ".AppImage, .deb, .rpm, .tar.gz, or a Flatpak",
    tip: "AppImage usually runs without installing. Use .deb on Ubuntu/Debian and .rpm on Fedora. Flatpak is best when the project offers it.",
  },
  Android: {
    files: ".apk",
    tip: "Android may ask you to allow installs from your browser. Only continue if you opened the official project page. F-Droid is preferable when the project offers it.",
  },
  iOS: {
    files: "an App Store or TestFlight link",
    tip: "Most iOS apps cannot be installed from a GitHub file. Use the official store link if one is listed.",
  },
  Web: {
    files: "a hosted website or Docker instructions",
    tip: "There may be nothing to download. Use the official website, or follow the project's self-hosting documentation.",
  },
};

function guidePlatforms(platforms = []) {
  const supported = PLATFORM_ORDER.filter((platform) => platforms.includes(platform));
  return supported.length ? supported : ["Windows", "macOS", "Linux"];
}

export default function GitHubDownloadGuide({ app, onClose }) {
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const platforms = guidePlatforms(app.platforms);
  const [platform, setPlatform] = useState(platforms[0]);
  const help = PLATFORM_HELP[platform] || PLATFORM_HELP.Windows;

  const repository = safeExternalUrl(app.repository_url);
  const download = safeExternalUrl(app.download_url);
  const releaseUrl =
    download && /github\.com/i.test(download)
      ? download
      : repository
        ? `${repository.replace(/\/$/, "")}/releases/latest`
        : null;
  const website = safeExternalUrl(app.website_url);
  const showWebsite = website && website !== releaseUrl;

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = panelRef.current?.querySelectorAll(
        'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  return (
    <div
      className="download-guide-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="download-guide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="download-guide-title"
        ref={panelRef}
      >
        <div className="download-guide-head">
          <div>
            <p className="eyebrow">
              <Github size={14} aria-hidden="true" /> GitHub download guide
            </p>
            <h2 id="download-guide-title">How to download {app.name}</h2>
            <p className="download-guide-lede">
              The download button opens GitHub, which can look technical. Follow these steps and
              pick the file that matches your device.
            </p>
          </div>
          <button
            type="button"
            className="download-guide-close"
            onClick={onClose}
            aria-label="Close download guide"
            ref={closeRef}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="download-guide-glance" aria-label="What to look for">
          <span>
            <CheckCircle2 size={14} aria-hidden="true" /> Release marked <strong>Latest</strong>
          </span>
          <span>
            <Download size={14} aria-hidden="true" /> Section called <strong>Assets</strong>
          </span>
          <span>
            <Code2 size={14} aria-hidden="true" /> Skip <strong>Source code</strong>
          </span>
        </div>

        <ol className="download-guide-steps">
          <li>
            <span className="download-guide-number">1</span>
            <div>
              <h3>Open the Releases page</h3>
              <p>
                On the GitHub page, find the <strong>Releases</strong> area on the right side, or
                scroll down until you see a list of versions.
              </p>
            </div>
          </li>
          <li>
            <span className="download-guide-number">2</span>
            <div>
              <h3>Choose the newest release</h3>
              <p>
                Pick the release with the green <strong>Latest</strong> badge. Avoid anything marked{" "}
                <strong>Pre-release</strong> unless you specifically want to test an unfinished
                build.
              </p>
            </div>
          </li>
          <li>
            <span className="download-guide-number">3</span>
            <div>
              <h3>Scroll to “Assets”</h3>
              <p>
                Under the release notes you will see a box called <strong>Assets</strong>. This is
                the list of files you can download.
              </p>
            </div>
          </li>
          <li>
            <span className="download-guide-number">4</span>
            <div>
              <h3>Pick the file for your device</h3>
              <p>
                Match the file name to your operating system. You do not need every file—usually
                just one.
              </p>

              <div className="download-guide-platforms" role="tablist" aria-label="Choose your platform">
                {platforms.map((item) => (
                  <button
                    key={item}
                    type="button"
                    role="tab"
                    aria-selected={platform === item}
                    className={`download-guide-platform ${platform === item ? "is-active" : ""}`}
                    onClick={() => setPlatform(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>

              <div className="download-guide-platform-panel" role="tabpanel">
                <p>
                  <MousePointerClick size={15} aria-hidden="true" /> Look for:{" "}
                  <strong>{help.files}</strong>
                </p>
                <p>{help.tip}</p>
              </div>
            </div>
          </li>
          <li>
            <span className="download-guide-number">5</span>
            <div>
              <h3>Download and open the file</h3>
              <p>
                Click the file name to download it. When it finishes, open it and follow the normal
                installer steps. If your operating system shows a warning, confirm that you
                downloaded from the official GitHub page before continuing.
              </p>
            </div>
          </li>
        </ol>

        <div className="download-guide-warning">
          <AlertTriangle size={18} aria-hidden="true" />
          <div>
            <strong>Do not download “Source code”</strong>
            <p>
              Files ending in <strong>.zip</strong> or <strong>.tar.gz</strong> under “Source code”
              are for developers. They are not the app. The file you want is under{" "}
              <strong>Assets</strong>.
            </p>
          </div>
        </div>

        <div className="download-guide-note">
          <Info size={16} aria-hidden="true" />
          <p>
            Still unsure? Download the file with your platform name in it, or use the official
            website and look for a normal “Download” button there.
          </p>
        </div>

        <div className="download-guide-actions">
          {releaseUrl ? (
            <a
              className="button"
              href={releaseUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => recordDownload(app)}
            >
              <Download size={16} aria-hidden="true" />
              Open the release page
              <ArrowUpRight size={14} aria-hidden="true" className="button-tail" />
            </a>
          ) : (
            <span className="button button--secondary">Release page unavailable</span>
          )}
          {showWebsite && (
            <a
              className="button button--secondary"
              href={website}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Globe size={16} aria-hidden="true" />
              Official website
              <ExternalLink size={14} aria-hidden="true" className="button-tail" />
            </a>
          )}
          <button type="button" className="button button--ghost" onClick={onClose}>
            Close
          </button>
        </div>

        <p className="download-guide-footnote">
          FreeVault never hosts downloads. These steps only help you read GitHub's release page
          correctly.
        </p>
      </div>
    </div>
  );
}

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Cpu,
  Download,
  HardDrive,
  Info,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import { installerDownloadUrl } from "../services/api";
import { formatDate, safeExternalUrl } from "../utils";

const PLATFORM_LABELS = {
  windows: "Windows",
  macos: "macOS",
  linux: "Linux",
  android: "Android",
};

const ARCH_LABELS = {
  x64: "64-bit",
  x86: "32-bit",
  arm64: "ARM64",
  armv7: "ARMv7",
  universal: "Universal",
};

function detectPlatform() {
  if (typeof navigator === "undefined") return null;
  const agent = `${navigator.userAgent} ${navigator.platform || ""}`.toLowerCase();
  if (agent.includes("win")) return "windows";
  if (agent.includes("mac") || agent.includes("iphone") || agent.includes("ipad")) return "macos";
  if (agent.includes("android")) return "android";
  if (agent.includes("linux")) return "linux";
  return null;
}

function detectArchitecture() {
  if (typeof navigator === "undefined") return null;
  const agent = `${navigator.userAgent} ${navigator.platform || ""}`.toLowerCase();
  if (agent.includes("arm64") || agent.includes("aarch64")) return "arm64";
  if (agent.includes("armv7")) return "armv7";
  if (agent.includes("win64") || agent.includes("x86_64") || agent.includes("x64")) return "x64";
  return null;
}

export function formatBytes(value) {
  const bytes = Number(value);
  if (!Number.isFinite(bytes) || bytes <= 0) return "Size not recorded";
  const units = ["B", "KB", "MB", "GB"];
  let amount = bytes;
  let unit = 0;
  while (amount >= 1024 && unit < units.length - 1) {
    amount /= 1024;
    unit += 1;
  }
  return `${amount >= 10 || unit === 0 ? Math.round(amount) : amount.toFixed(1)} ${units[unit]}`;
}

function normalizedVersion(value) {
  return String(value || "").trim().replace(/^v/i, "").toLowerCase();
}

function defaultBuild(installers) {
  const platform = detectPlatform();
  const architecture = detectArchitecture();
  const byPlatform = installers.filter((item) => item.platform === platform);
  const pool = byPlatform.length ? byPlatform : installers;
  return (
    pool.find((item) => item.architecture === architecture) ||
    pool.find((item) => item.architecture === "universal") ||
    pool.find((item) => item.architecture === "x64") ||
    pool[0]
  );
}

export default function InstallerPicker({ app, installers = [] }) {
  const platforms = useMemo(
    () => [...new Set(installers.map((item) => item.platform))].sort(),
    [installers],
  );
  const initial = useMemo(() => defaultBuild(installers), [installers]);
  const [platform, setPlatform] = useState(initial?.platform || platforms[0] || "windows");
  const [buildId, setBuildId] = useState(initial?.id ?? null);

  const builds = useMemo(
    () => installers.filter((item) => item.platform === platform),
    [installers, platform],
  );
  const selected =
    builds.find((item) => item.id === buildId) ||
    builds.find((item) => item.architecture === initial?.architecture) ||
    builds[0];

  const selectPlatform = (nextPlatform) => {
    setPlatform(nextPlatform);
    const nextBuild = installers.find(
      (item) => item.platform === nextPlatform && item.architecture === "x64",
    );
    setBuildId(
      nextBuild?.id ||
        installers.find((item) => item.platform === nextPlatform)?.id ||
        null,
    );
  };

  if (!selected) return null;

  const downloadUrl = installerDownloadUrl(selected.download_url);
  const platformLabel = PLATFORM_LABELS[selected.platform] || selected.platform;
  const architectureLabel =
    ARCH_LABELS[selected.architecture] || selected.architecture || "Any";
  const newerRelease =
    app?.latest_version &&
    normalizedVersion(app.latest_version) !== normalizedVersion(selected.version);
  const officialUrl = safeExternalUrl(app?.download_url);

  return (
    <div className="installer-picker" id="installer-store">
      <div className="installer-picker-head">
        <span className="side-eyebrow">Verified install</span>
        <h2>
          Install {app?.name || "this app"} for {platformLabel}
        </h2>
      </div>

      {platforms.length > 1 && (
        <div className="installer-platforms" role="group" aria-label="Choose a platform">
          {platforms.map((item) => (
            <button
              key={item}
              type="button"
              className={`installer-platform ${item === platform ? "is-active" : ""}`}
              aria-pressed={item === platform}
              onClick={() => selectPlatform(item)}
            >
              {PLATFORM_LABELS[item] || item}
            </button>
          ))}
        </div>
      )}

      {builds.length > 1 && (
        <label className="installer-build-select">
          <span>Build</span>
          <select
            value={selected.id}
            onChange={(event) => setBuildId(Number(event.target.value))}
          >
            {builds.map((item) => (
              <option key={item.id} value={item.id}>
                {ARCH_LABELS[item.architecture] || item.architecture} · {item.version}
              </option>
            ))}
          </select>
        </label>
      )}

      <a
        className="button button--primary installer-download"
        href={downloadUrl || "#"}
        rel="noreferrer"
        aria-disabled={!downloadUrl}
      >
        <Download size={16} aria-hidden="true" />
        Download {selected.version}
      </a>

      <dl className="installer-facts">
        <div>
          <dt>
            <Cpu size={13} aria-hidden="true" /> Platform
          </dt>
          <dd>
            {platformLabel} · {architectureLabel}
          </dd>
        </div>
        <div>
          <dt>
            <HardDrive size={13} aria-hidden="true" /> Size
          </dt>
          <dd>{formatBytes(selected.size_bytes)}</dd>
        </div>
        <div>
          <dt>
            <ShieldCheck size={13} aria-hidden="true" /> SHA-256
          </dt>
          <dd className="installer-digest" title={selected.sha256 || ""}>
            <code>{selected.sha256 ? `${selected.sha256.slice(0, 16)}…` : "Not recorded"}</code>
          </dd>
        </div>
        <div>
          <dt>
            <Info size={13} aria-hidden="true" /> Verified
          </dt>
          <dd>{formatDate(selected.verified_at)}</dd>
        </div>
      </dl>

      {newerRelease && (
        <p className="installer-note">
          <RefreshCw size={13} aria-hidden="true" />
          Version {app.latest_version} is tracked upstream; this verified mirror is{" "}
          {selected.version}.
        </p>
      )}

      <p className="side-fine-print">
        FreeVault mirrors this build from the official release and re-checks its size and
        SHA-256 before serving it. You can verify the digest after downloading.
        {officialUrl && (
          <>
            {" "}
            <a className="side-link" href={officialUrl} target="_blank" rel="noreferrer">
              Official source <ArrowUpRight size={11} aria-hidden="true" />
            </a>
          </>
        )}
      </p>
    </div>
  );
}

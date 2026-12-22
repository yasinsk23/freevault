import { Fragment, useMemo, useState } from "react";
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
import { recordDownload } from "../services/ratings";
import { formatDate, safeExternalUrl } from "../utils";

const PLATFORM_LABELS = {
  windows: "Windows",
  macos: "macOS",
  linux: "Linux",
  android: "Android",
  source: "Source code",
};

const PLATFORM_ORDER = ["windows", "android", "macos", "linux", "source"];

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
  if (agent.includes("android")) return "android";
  if (agent.includes("win")) return "windows";
  if (agent.includes("mac") || agent.includes("iphone") || agent.includes("ipad")) return "macos";
  if (agent.includes("linux")) return "linux";
  return null;
}

function detectArchitecture() {
  if (typeof navigator === "undefined") return null;
  const agent = `${navigator.userAgent} ${navigator.platform || ""}`.toLowerCase();
  if (agent.includes("arm64") || agent.includes("aarch64") || agent.includes("armv8")) return "arm64";
  if (agent.includes("armv7") || agent.includes("armeabi")) return "armv7";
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

function preferredBuild(builds) {
  const architecture = detectArchitecture();
  const primary = builds.filter((item) => !item.variant);
  const pools = primary.length ? [primary, builds] : [builds];
  // Universal packages work on every device, so never default to an arm64 or
  // other architecture-specific build when a universal one is offered.
  for (const pool of pools) {
    const universal = pool.find((item) => item.architecture === "universal");
    if (universal) return universal;
  }
  if (architecture) {
    for (const pool of pools) {
      const match = pool.find((item) => item.architecture === architecture);
      if (match) return match;
    }
  }
  for (const pool of pools) {
    const x64 = pool.find((item) => item.architecture === "x64");
    if (x64) return x64;
  }
  return builds[0];
}

function directBuildKey(build) {
  return `${build.url}|${build.variant || ""}|${build.architecture}`;
}

function directBuildLabel(build) {
  const architecture = ARCH_LABELS[build.architecture] || build.architecture || "Any";
  const variant = build.variant ? `${build.variant} · ` : "";
  return `${variant}${architecture} · ${build.version || "latest"}`;
}

function platformRank(value) {
  const index = PLATFORM_ORDER.indexOf(value);
  return index === -1 ? PLATFORM_ORDER.length : index;
}

function InstallerSection({ app, platform, installers }) {
  const platformLabel = PLATFORM_LABELS[platform] || platform;
  const initial = useMemo(() => preferredBuild(installers), [installers]);
  const [buildId, setBuildId] = useState(initial?.id ?? null);
  const selected = installers.find((item) => item.id === buildId) || installers[0];

  const downloadUrl = installerDownloadUrl(selected.download_url);
  const architectureLabel =
    ARCH_LABELS[selected.architecture] || selected.architecture || "Any";
  const newerRelease =
    app?.latest_version &&
    normalizedVersion(app.latest_version) !== normalizedVersion(selected.version);
  const officialUrl = safeExternalUrl(app?.download_url);

  return (
    <section className="installer-section" aria-label={`${platformLabel} download`}>
      <h2>
        Install {app?.name || "this app"} for {platformLabel}
      </h2>

      {installers.length > 1 && (
        <label className="installer-build-select">
          <span>{platformLabel} build</span>
          <select
            aria-label={`${platformLabel} build`}
            value={selected.id}
            onChange={(event) => setBuildId(Number(event.target.value))}
          >
            {installers.map((item) => (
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
        onClick={() => downloadUrl && recordDownload(app)}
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
    </section>
  );
}

function DirectDownloadSection({ app, platform, downloads }) {
  const platformLabel = PLATFORM_LABELS[platform] || platform;
  const initial = useMemo(() => preferredBuild(downloads), [downloads]);
  const [buildKey, setBuildKey] = useState(initial ? directBuildKey(initial) : null);
  const download = downloads.find((item) => directBuildKey(item) === buildKey) || downloads[0];
  const isSource = download.artifact === "source" || platform === "source";
  const downloadUrl = safeExternalUrl(download.url);
  const architectureLabel =
    ARCH_LABELS[download.architecture] || download.architecture || "Any";
  const officialUrl = safeExternalUrl(app?.download_url);

  return (
    <section
      className="installer-section installer-section--direct"
      aria-label={isSource ? "Source code download" : `${platformLabel} direct download`}
    >
      <h2>
        {isSource
          ? `Source code for ${app?.name || "this app"}`
          : `Install ${app?.name || "this app"} for ${platformLabel}`}
      </h2>
      <span className="installer-direct-badge">
        {isSource
          ? download.source || "Official source archive"
          : download.source
            ? `${download.source} direct download`
            : "Official direct download"}
      </span>

      {downloads.length > 1 && (
        <label className="installer-build-select">
          <span>{platformLabel} direct build</span>
          <select
            aria-label={`${platformLabel} direct build`}
            value={directBuildKey(download)}
            onChange={(event) => setBuildKey(event.target.value)}
          >
            {downloads.map((item) => (
              <option key={directBuildKey(item)} value={directBuildKey(item)}>
                {directBuildLabel(item)}
              </option>
            ))}
          </select>
        </label>
      )}

      <a
        className="button button--primary installer-download"
        href={downloadUrl || "#"}
        target="_blank"
        rel="noreferrer"
        aria-disabled={!downloadUrl}
        onClick={() => downloadUrl && !isSource && recordDownload(app)}
      >
        <Download size={16} aria-hidden="true" />
        {isSource
          ? `Download source${download.version ? ` ${download.version}` : ""}`
          : `Download ${download.version || "latest"}`}
        <ArrowUpRight size={14} aria-hidden="true" className="button-tail" />
      </a>

      <dl className="installer-facts">
        <div>
          <dt>
            <Cpu size={13} aria-hidden="true" /> {isSource ? "Type" : "Platform"}
          </dt>
          <dd>
            {isSource
              ? "Source archive"
              : `${platformLabel}${download.variant ? ` (${download.variant})` : ""} · ${architectureLabel}`}
          </dd>
        </div>
        <div>
          <dt>
            <HardDrive size={13} aria-hidden="true" /> Size
          </dt>
          <dd>{formatBytes(download.size_bytes)}</dd>
        </div>
        <div>
          <dt>
            <ShieldCheck size={13} aria-hidden="true" /> SHA-256
          </dt>
          <dd className="installer-digest" title={download.sha256 || ""}>
            <code>{download.sha256 ? `${download.sha256.slice(0, 16)}…` : "Not published"}</code>
          </dd>
        </div>
        <div>
          <dt>
            <Info size={13} aria-hidden="true" /> File
          </dt>
          <dd className="installer-file-name" title={download.file_name}>
            {download.file_name}
          </dd>
        </div>
      </dl>

      <p className="side-fine-print">
        {isSource ? (
          <>
            This button downloads the publisher&apos;s official source archive{" "}
            {download.file_name}. FreeVault does not host, modify, or scan this
            file.
          </>
        ) : (
          <>
            This button downloads {download.file_name}{" "}
            {download.source
              ? `from ${download.source}, which builds it from the project's published source.`
              : "straight from the publisher's official release."}{" "}
            FreeVault does not host, modify, or scan this file.
          </>
        )}
        {officialUrl && (
          <>
            {" "}
            <a className="side-link" href={officialUrl} target="_blank" rel="noreferrer">
              Project page <ArrowUpRight size={11} aria-hidden="true" />
            </a>
          </>
        )}
      </p>
    </section>
  );
}

export default function InstallerPicker({ app, installers = [], directDownloads = [] }) {
  const mirrorPlatforms = useMemo(
    () => [...new Set(installers.map((item) => item.platform))],
    [installers],
  );
  const directByPlatform = useMemo(() => {
    const grouped = new Map();
    for (const item of directDownloads) {
      if (!grouped.has(item.platform)) grouped.set(item.platform, []);
      grouped.get(item.platform).push(item);
    }
    return grouped;
  }, [directDownloads]);

  const platforms = useMemo(() => {
    const present = [...new Set([...mirrorPlatforms, ...directByPlatform.keys()])];
    return present.sort((a, b) => platformRank(a) - platformRank(b) || a.localeCompare(b));
  }, [mirrorPlatforms, directByPlatform]);

  const currentPlatform = detectPlatform();
  const orderedPlatforms = useMemo(() => {
    if (!currentPlatform || !platforms.includes(currentPlatform)) return platforms;
    return [currentPlatform, ...platforms.filter((item) => item !== currentPlatform)];
  }, [platforms, currentPlatform]);

  if (!orderedPlatforms.length) return null;

  return (
    <div className="installer-picker" id="installer-store">
      <div className="installer-picker-head">
        <span className="side-eyebrow">
          {mirrorPlatforms.length ? "Verified installs" : "Official downloads"}
        </span>
      </div>
      {orderedPlatforms.map((platform) => {
        const builds = installers.filter((item) => item.platform === platform);
        const directs = directByPlatform.get(platform) || [];
        return (
          <Fragment key={platform}>
            {builds.length > 0 && (
              <InstallerSection app={app} platform={platform} installers={builds} />
            )}
            {directs.length > 0 && (
              <DirectDownloadSection app={app} platform={platform} downloads={directs} />
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

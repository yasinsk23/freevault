import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Download,
  ExternalLink,
  GitBranch,
  Github,
  Globe,
  Info,
  Package,
  ShieldCheck,
  Star,
  Tag,
  Users,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";

import AppMark from "../components/AppMark";
import AppCard from "../components/AppCard";
import AppRating from "../components/StarRating";
import CommentSection from "../components/CommentSection";
import GitHubDownloadGuide from "../components/GitHubDownloadGuide";
import InstallerPicker from "../components/InstallerPicker";
import {
  ErrorState,
  SectionHeader,
  Spinner,
  TextLink,
} from "../components/Feedback";
import PlatformList from "../components/PlatformList";
import TrustPanel from "../components/TrustPanel";
import { HealthBadge, TrustBadge } from "../components/StatusBadge";
import { useApiQuery, usePageMeta } from "../hooks/useApps";
import { getApp } from "../services/api";
import { loadCatalogue } from "../services/catalogue";
import { recordDownload } from "../services/ratings";
import {
  formatCount,
  formatDate,
  licenseExplanation,
  pluralize,
  safeExternalUrl,
  SOFTWARE_TYPE_LABELS,
} from "../utils";

function FactRow({ icon: Icon, label, children }) {
  return (
    <div className="fact-row">
      <span className="fact-row-icon">
        <Icon size={15} aria-hidden="true" />
      </span>
      <span className="fact-row-label">{label}</span>
      <span className="fact-row-value">{children}</span>
    </div>
  );
}

function ExternalButton({ href, children, variant = "secondary", icon: Icon = ExternalLink, onClick }) {
  const url = safeExternalUrl(href);
  if (!url) return null;
  return (
    <a
      className={`button button--${variant}`}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
    >
      <Icon size={16} aria-hidden="true" />
      {children}
      <ArrowUpRight size={14} aria-hidden="true" className="button-tail" />
    </a>
  );
}

function DownloadAction({ app, onOpenGuide, children, variant = "primary" }) {
  const url = safeExternalUrl(app.download_url);
  if (!url) return null;

  if (/github\.com/i.test(url)) {
    return (
      <button type="button" className={`button button--${variant}`} onClick={onOpenGuide}>
        <Download size={16} aria-hidden="true" />
        {children}
        <ArrowUpRight size={14} aria-hidden="true" className="button-tail" />
      </button>
    );
  }

  return (
    <ExternalButton
      href={url}
      variant={variant}
      icon={Download}
      onClick={() => recordDownload(app)}
    >
      {children}
    </ExternalButton>
  );
}

function ReleaseTimeline({ releases = [] }) {
  if (!releases.length) {
    return (
      <div className="release-history-empty">
        <Clock3 size={18} aria-hidden="true" />
        <p>No release history has been recorded yet. The release monitor will add entries as they are published.</p>
      </div>
    );
  }
  return (
    <ol className="release-history">
      {releases.map((release, index) => (
        <li key={release.id || `${release.version}-${index}`}>
          <span className="release-node" aria-hidden="true" />
          <div className="release-history-card">
            <div>
              <strong>{release.version}</strong>
              <span className="release-history-date">
                <CalendarDays size={13} aria-hidden="true" />
                Published {formatDate(release.published_at || release.fetched_at)}
                {release.fetched_at && <> · recorded {formatDate(release.fetched_at)}</>}
              </span>
              {release.notes && <p className="release-history-notes">{release.notes}</p>}
            </div>
            {safeExternalUrl(release.release_url) && (
              <a
                className="text-link"
                href={safeExternalUrl(release.release_url)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Release notes <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function AppDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const {
    data: liveApp,
    loading: liveLoading,
    error: liveError,
    reload,
  } = useApiQuery((signal) => getApp(slug, signal), [slug]);
  const [installOpen, setInstallOpen] = useState(false);
  const [showLicense, setShowLicense] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloadGuideOpen, setDownloadGuideOpen] = useState(false);
  const [fallbackApp, setFallbackApp] = useState(null);
  const [snapshotChecked, setSnapshotChecked] = useState(false);
  const [snapshotGeneratedAt, setSnapshotGeneratedAt] = useState(null);

  useEffect(() => {
    let active = true;
    setFallbackApp(null);
    setSnapshotChecked(false);
    loadCatalogue()
      .then((payload) => {
        if (!active) return;
        setFallbackApp((payload.apps || []).find((item) => item.slug === slug) || null);
        setSnapshotGeneratedAt(payload.generated_at || null);
        setSnapshotChecked(true);
      })
      .catch(() => {
        if (active) setSnapshotChecked(true);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const transientError =
    Boolean(liveError) && (liveError.status === 0 || liveError.status >= 500);
  const app = liveApp || (!liveError || transientError ? fallbackApp : null);
  const usingSnapshot = !liveApp && Boolean(app) && Boolean(liveError);
  const loading = !app && (!liveError || (!snapshotChecked && transientError));
  const error = !app && liveError ? liveError : null;

  const appJsonLd =
    app && typeof window !== "undefined"
      ? {
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: app.name,
          description: app.short_description || app.description || undefined,
          url: `${window.location.origin}/apps/${app.slug || slug}`,
          applicationCategory: app.category?.name || "UtilitiesApplication",
          operatingSystem: (app.platforms || []).join(", ") || "Any",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          ...(app.license?.spdx_id
            ? { license: `https://spdx.org/licenses/${app.license.spdx_id}.html` }
            : {}),
          ...(app.repository_url ? { codeRepository: app.repository_url } : {}),
          ...(app.latest_version ? { softwareVersion: app.latest_version } : {}),
          ...(app.download_url ? { downloadUrl: app.download_url } : {}),
          ...(Number(app.rating_count) > 0 && Number.isFinite(Number(app.rating_average))
            ? {
                aggregateRating: {
                  "@type": "AggregateRating",
                  ratingValue: Number(app.rating_average).toFixed(1),
                  ratingCount: Number(app.rating_count),
                },
              }
            : {}),
        }
      : null;

  usePageMeta(
    app ? `${app.name} — free and open source` : "Application",
    app?.short_description,
    { jsonLd: appJsonLd },
  );

  useEffect(() => {
    setInstallOpen(false);
    setShowLicense(false);
    setDownloadGuideOpen(false);
  }, [slug]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const scrollToDownloads = () => {
    const target = document.getElementById("installer-store");
    if (!target) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    target.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  if (loading) {
    return (
      <main id="main-content" className="app-main detail-page">
        <div className="shell detail-loading">
          <Spinner label="Loading application" />
          <p>Opening the vault…</p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main id="main-content" className="app-main detail-page">
        <div className="shell detail-error">
          <ErrorState error={error} onRetry={reload} />
          <Link to="/explore" className="text-link">
            <ArrowLeft size={15} /> Back to all applications
          </Link>
        </div>
      </main>
    );
  }

  if (!app) return null;

  const accent = app.category?.accent || "#e04a70";
  const latestRelease = app.releases?.[0];
  const website = safeExternalUrl(app.website_url);
  const repository = safeExternalUrl(app.repository_url);
  const publisher = website
    ? { url: website, label: "Official site" }
    : safeExternalUrl(app.download_url)
      ? { url: safeExternalUrl(app.download_url), label: "Official download" }
      : repository
        ? { url: repository, label: "Official repository" }
        : null;
  const isGitHub = repository?.includes("github.com");
  const hasAlternatives = (app.similar_apps || []).length > 0;
  const installers = app.installers || [];
  const directDownloads = app.direct_downloads || [];
  const hasDownloads = installers.length > 0 || directDownloads.length > 0;
  const onlySourceDownloads =
    installers.length === 0 &&
    directDownloads.length > 0 &&
    directDownloads.every((item) => item.artifact === "source" || item.platform === "source");

  return (
    <main id="main-content" className="app-main detail-page" style={{ "--accent": accent }}>
      <div className="detail-halo" aria-hidden="true" />

      <section className="shell">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link to="/explore">Explore</Link>
          <span aria-hidden="true">/</span>
          <Link to={`/explore?category=${app.category?.slug}`}>{app.category?.name}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{app.name}</span>
        </nav>

        {usingSnapshot && (
          <div className="snapshot-notice snapshot-notice--detail" role="status">
            <span>
              Live app details are catching up. Showing the cached catalog snapshot
              {snapshotGeneratedAt ? ` from ${formatDate(snapshotGeneratedAt)}` : ""}. Installer
              and verification details load as soon as the server responds.
            </span>
            <button type="button" className="button button--ghost button--small" onClick={reload}>
              Retry live data
            </button>
          </div>
        )}

        <header className="detail-hero">
          <div className="detail-hero-main">
            <AppMark app={app} size="xl" />
            <div className="detail-title">
              <div className="detail-badges">
                <span className="category-pill">{app.category?.name}</span>
                <HealthBadge status={app.health_status} />
                <TrustBadge trust={app.trust} />
              </div>
              <h1>{app.name}</h1>
              <p className="detail-lede">{app.short_description}</p>
              <div className="detail-meta-line">
                <span>
                  <ShieldCheck size={14} aria-hidden="true" />
                  {app.license?.spdx_id || "License under review"}
                </span>
                <span>
                  <Package size={14} aria-hidden="true" />
                  {app.latest_version ? `Version ${app.latest_version}` : "Version tracked"}
                </span>
                <span>
                  <Clock3 size={14} aria-hidden="true" />
                  Last checked {formatDate(app.last_checked)}
                </span>
              </div>
            </div>
          </div>

          <div className="detail-actions">
            {hasDownloads ? (
              <button
                type="button"
                className="button button--primary"
                onClick={scrollToDownloads}
              >
                <Download size={16} aria-hidden="true" />
                {installers.length > 0
                  ? "Install with FreeVault"
                  : onlySourceDownloads
                    ? "Get source code"
                    : "Get download links"}
              </button>
            ) : (
              <DownloadAction app={app} onOpenGuide={() => setDownloadGuideOpen(true)}>
                Official download
              </DownloadAction>
            )}
            <ExternalButton href={app.website_url} icon={Globe}>
              Visit website
            </ExternalButton>
            <button type="button" className="button button--ghost" onClick={copyLink}>
              {copied ? <Check size={16} /> : <Tag size={16} />}
              {copied ? "Link copied" : "Copy link"}
            </button>
          </div>
        </header>

        <div className="detail-layout">
          <div className="detail-main">
            <section className="detail-section" aria-labelledby="overview-heading">
              <h2 id="overview-heading">What is {app.name}?</h2>
              <p className="detail-prose">{app.description || app.short_description}</p>
              <div className="type-tags">
                {(app.software_types || []).map((type) => (
                  <span key={type} className="type-tag">
                    {SOFTWARE_TYPE_LABELS[type] || type}
                  </span>
                ))}
                {(app.tags || []).slice(0, 6).map((tag) => (
                  <button
                    type="button"
                    key={tag}
                    className="tag-chip"
                    onClick={() => {
                      navigate(`/explore?q=${encodeURIComponent(tag)}`);
                    }}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </section>

            <AppRating
              slug={app.slug}
              appName={app.name}
              average={app.rating_average}
              count={app.rating_count}
            />

            <TrustPanel app={app} />

            <section className="detail-section" aria-labelledby="install-heading">
              <button
                type="button"
                className={`install-toggle ${installOpen ? "is-open" : ""}`}
                onClick={() => setInstallOpen((open) => !open)}
                aria-expanded={installOpen}
                aria-controls="install-panel"
                id="install-heading"
              >
                <span className="install-toggle-title">
                  <span className="panel-icon panel-icon--good"><Download size={16} /></span>
                  <span>
                    <strong>How to install it</strong>
                    <small>Beginner-friendly setup notes, no terminal required on Windows or macOS</small>
                  </span>
                </span>
                <ChevronDown size={18} aria-hidden="true" className="install-chevron" />
              </button>
              {installOpen && (
                <div id="install-panel" className="install-panel">
                  <p>{app.install_instructions || "Download the application from its official site and follow the vendor's setup instructions."}</p>
                  <div className="install-caution">
                    <Info size={15} aria-hidden="true" />
                    <span>
                      {installers.length > 0
                        ? "FreeVault re-checks this build's size and SHA-256 before serving it. Installation still happens on your device; FreeVault never runs installers or applications."
                        : directDownloads.length > 0
                          ? "These links point at the publisher's official release files. FreeVault does not host or modify them, and installation still happens on your device."
                          : "FreeVault never runs installers or application binaries. Always verify you are downloading from the official site linked here."}
                    </span>
                  </div>
                </div>
              )}
            </section>

            <section className="detail-section detail-columns" aria-label="Features and limitations">
              <div className="feature-panel feature-panel--good">
                <h2>
                  <span className="panel-icon panel-icon--good"><Check size={16} /></span>
                  What it does well
                </h2>
                <ul className="check-list">
                  {(app.features || []).map((feature) => (
                    <li key={feature}>
                      <Check size={14} aria-hidden="true" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="feature-panel feature-panel--caution">
                <h2>
                  <span className="panel-icon panel-icon--caution"><AlertTriangle size={15} /></span>
                  Honest limitations
                </h2>
                <ul className="check-list check-list--caution">
                  {(app.limitations || []).map((limitation) => (
                    <li key={limitation}>
                      <AlertTriangle size={13} aria-hidden="true" />
                      {limitation}
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section className="detail-section" aria-labelledby="releases-heading">
              <SectionHeader
                id="releases-heading"
                eyebrow="Release monitoring"
                title="Version history"
                copy="Entries are pulled from the project's official release feed and checked automatically."
              />
              <ReleaseTimeline releases={app.releases} />
            </section>

            <CommentSection slug={app.slug} appName={app.name} />

            {hasAlternatives && (
              <section className="detail-section" aria-labelledby="alternatives-heading">
                <SectionHeader
                  id="alternatives-heading"
                  eyebrow="If this is not the right fit"
                  title="Similar applications"
                  copy="Other verified tools in nearby categories or with overlapping use cases."
                  action={
                    <div className="section-actions">
                      <Link
                        to={`/compare?slugs=${encodeURIComponent(app.slug)},${encodeURIComponent(app.similar_apps[0].slug)}`}
                        className="text-link"
                      >
                        Compare with {app.similar_apps[0].name} <ArrowRight size={14} />
                      </Link>
                      <TextLink to="/explore">Browse all <ArrowRight size={14} /></TextLink>
                    </div>
                  }
                />
                <div className="app-grid app-grid--three">
                  {(app.similar_apps || []).slice(0, 3).map((item) => (
                    <AppCard app={item} key={item.slug} compact />
                  ))}
                </div>
              </section>
            )}
          </div>

          <aside className="detail-side" aria-label="Application facts">
            <div className="side-card side-card--download">
              <span className="side-eyebrow">Ready to try it?</span>
              {hasDownloads ? (
                <InstallerPicker
                  app={app}
                  installers={installers}
                  directDownloads={directDownloads}
                />
              ) : (
                <>
                  <h2>Get {app.name} from the official source.</h2>
                  <DownloadAction app={app} onOpenGuide={() => setDownloadGuideOpen(true)}>
                    Download {app.name}
                  </DownloadAction>
                </>
              )}
              {website && (
                <ExternalButton href={app.website_url} icon={Globe}>
                  Official website
                </ExternalButton>
              )}
              <p className="side-fine-print">
                {installers.length > 0
                  ? "FreeVault only mirrors builds whose license permits redistribution and whose digest an administrator approved."
                  : directDownloads.length > 0
                    ? "Direct links point at the publisher's own release assets. FreeVault does not host or modify those files."
                    : "FreeVault links directly to official project pages. We never host downloads or bundle installers."}
              </p>
            </div>

            <div className="side-card">
              <h2 className="side-title">The facts</h2>
              <FactRow icon={ShieldCheck} label="License">
                {app.license ? (
                  <button type="button" className="license-button" onClick={() => setShowLicense((shown) => !shown)}>
                    {app.license.spdx_id}
                  </button>
                ) : (
                  "Under review"
                )}
              </FactRow>
              {showLicense && (
                <div className="license-pop">
                  <p>{licenseExplanation(app.license?.spdx_id)}</p>
                  {app.license?.url && (
                    <a href={safeExternalUrl(app.license.url) || "#"} target="_blank" rel="noreferrer" className="text-link">
                      Read the license text <ArrowUpRight size={13} />
                    </a>
                  )}
                </div>
              )}
              <FactRow icon={CalendarDays} label="Latest release">
                {app.latest_version ? `${app.latest_version} · ${formatDate(app.release_date)}` : "Not recorded"}
              </FactRow>
              <FactRow icon={Activity} label="Project health">
                {app.health_status === "low_activity" ? "Low activity — releases slowed" : app.health_status.replace("_", " ")}
              </FactRow>
              <FactRow icon={Globe} label="Official publisher">
                {publisher ? (
                  <a href={publisher.url} target="_blank" rel="noreferrer" className="side-link">
                    {publisher.label} <ArrowUpRight size={12} />
                  </a>
                ) : (
                  "Not recorded"
                )}
              </FactRow>
              <FactRow icon={Clock3} label="Last checked">
                {app.last_checked ? formatDate(app.last_checked) : "Not recorded"}
              </FactRow>
              <FactRow icon={BookOpen} label="Official docs">
                {app.docs_url ? (
                  <a href={safeExternalUrl(app.docs_url) || "#"} target="_blank" rel="noreferrer" className="side-link">
                    Documentation <ArrowUpRight size={12} />
                  </a>
                ) : (
                  "Not linked"
                )}
              </FactRow>
              <FactRow icon={Users} label="Community">
                {app.stars ? `${formatCount(app.stars)} GitHub stars` : "Official project"}
              </FactRow>
              <FactRow icon={Tag} label="Source">
                {repository ? (
                  <a href={repository} target="_blank" rel="noreferrer" className="side-link">
                    {isGitHub ? "GitHub repository" : "Official repository"} <ArrowUpRight size={12} />
                  </a>
                ) : (
                  "Not linked"
                )}
              </FactRow>
              <div className="side-platforms">
                <span className="fact-row-label">Platforms</span>
                <PlatformList platforms={app.platforms} />
              </div>
            </div>

            <div className="side-card side-card--verification">
              <div className="verification-side-head">
                <BadgeCheck size={20} aria-hidden="true" />
                <h2 className="side-title">Why it is here</h2>
              </div>
              <p className="side-verification-copy">
                {app.license_evidence || "License and repository metadata were reviewed before publication."}
              </p>
              <p className="side-fine-print">{app.verification_note}</p>
              <dl className="verification-dates">
                <div>
                  <dt>License checked</dt>
                  <dd>{formatDate(app.license_checked_at)}</dd>
                </div>
                <div>
                  <dt>Links checked</dt>
                  <dd>{formatDate(app.last_link_check)}</dd>
                </div>
                <div>
                  <dt>Discovered</dt>
                  <dd>{formatDate(app.discovered_at)}</dd>
                </div>
              </dl>
              <Link to="/about" className="text-link side-standards-link">
                How verification works <ArrowRight size={14} />
              </Link>
            </div>

            {latestRelease && (
              <div className="side-card side-card--quiet">
                <span className="side-eyebrow">Latest release</span>
                <p className="side-release-version">{latestRelease.version}</p>
                <p className="side-fine-print">
                  Published {formatDate(latestRelease.published_at)}.{" "}
                  {latestRelease.release_url && (
                    <a href={safeExternalUrl(latestRelease.release_url) || "#"} target="_blank" rel="noreferrer" className="side-link">
                      View release <ArrowUpRight size={12} />
                    </a>
                  )}
                </p>
              </div>
            )}

            <p className="side-disclaimer">
              FreeVault is independent and not affiliated with {app.name}. "Free" refers to the
              software license, not to optional paid hosting, support, or companion services.
            </p>
          </aside>
        </div>
      </section>

      {downloadGuideOpen && (
        <GitHubDownloadGuide app={app} onClose={() => setDownloadGuideOpen(false)} />
      )}
    </main>
  );
}

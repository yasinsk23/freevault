import { AlertTriangle, ArrowRight, ArrowUpRight, Repeat2 } from "lucide-react";
import { Link } from "react-router-dom";

import AppMark from "../components/AppMark";
import { AppGridSkeleton, ErrorState, SectionHeader } from "../components/Feedback";
import { useApiQuery, usePageMeta } from "../hooks/useApps";
import { getApps } from "../services/api";
import { formatCount } from "../utils";

const SWITCHES = [
  {
    product: "Adobe Photoshop",
    tag: "photoshop alternative",
    copy: "Layer-based photo editing and compositing.",
  },
  {
    product: "Adobe Illustrator",
    tag: "illustrator alternative",
    copy: "Vector artwork, logos, and SVG editing.",
  },
  {
    product: "Microsoft Office",
    tag: "microsoft office alternative",
    copy: "Documents, spreadsheets, and presentations.",
  },
  {
    product: "Notion",
    tag: "notion alternative",
    copy: "Notes, wikis, databases, and project pages.",
  },
  {
    product: "Adobe Premiere Pro",
    tag: "premiere pro alternative",
    copy: "Multi-track video editing for creators.",
  },
  {
    product: "Postman",
    tag: "postman alternative",
    copy: "API requests and test collections.",
  },
  {
    product: "LastPass / 1Password",
    tag: "lastpass alternative",
    copy: "Encrypted password vaults you control.",
  },
  {
    product: "WhatsApp",
    tag: "whatsapp alternative",
    copy: "Private, end-to-end encrypted messaging.",
  },
  {
    product: "Dropbox / Google Drive sync",
    tag: "dropbox alternative",
    copy: "Direct device-to-device file synchronization.",
  },
  {
    product: "AirDrop",
    tag: "airdrop alternative",
    copy: "Local file transfer across phones and computers.",
  },
  {
    product: "ChatGPT Plus",
    tag: "chatgpt alternative",
    copy: "Local models and private AI workflows.",
  },
  {
    product: "Visual Studio Code",
    tag: "vs code alternative",
    copy: "A familiar editor without telemetry.",
  },
];

function normalize(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export default function Alternatives() {
  usePageMeta(
    "Open-source alternatives to paid software",
    "Honest, verified open-source alternatives to Photoshop, Office, Notion, Premiere Pro, and more.",
  );
  const { data, loading, error, reload } = useApiQuery(
    (signal) => getApps({ page_size: 60, sort: "name" }, signal),
    [],
  );
  const apps = data?.items || [];

  const groups = SWITCHES.map((entry) => ({
    ...entry,
    apps: apps.filter((app) =>
      (app.tags || []).some((tag) => normalize(tag).includes(normalize(entry.tag))),
    ),
  }));

  return (
    <main id="main-content" className="app-main alternatives-page">
      <section className="page-hero">
        <div className="shell">
          <div className="page-kicker">
            <span className="kicker-line" />
            The switch list
          </div>
          <div className="alternatives-hero">
            <div>
              <h1>
                Still paying for software<br />
                you could <span>own?</span>
              </h1>
              <p>
                These are honest, verified open-source alternatives to tools you may already
                pay for. Every suggestion includes the trade-offs—not just the pitch.
              </p>
            </div>
            <div className="switch-diagram" aria-hidden="true">
              <span className="switch-node switch-node--paid">Paid app</span>
              <span className="switch-arrow"><Repeat2 size={20} /></span>
              <span className="switch-node switch-node--free">Open source</span>
            </div>
          </div>
          <div className="alternatives-note">
            <AlertTriangle size={15} aria-hidden="true" />
            <p>
              An alternative is not a clone. File formats, workflows, and advanced features
              differ. FreeVault shows limitations on every listing so you can judge the fit.
            </p>
          </div>
        </div>
      </section>

      <section className="shell section" aria-labelledby="switch-list-heading">
        <SectionHeader
          id="switch-list-heading"
          eyebrow="Paid → open"
          title="Find your replacement."
          copy="Matched from real tags on verified listings. If a switch is not listed yet, the catalog may not have a reviewed option for it."
          action={<Link to="/explore" className="text-link">Explore the full catalog <ArrowRight size={14} /></Link>}
        />
        {error && <ErrorState error={error} onRetry={reload} />}
        {loading && <AppGridSkeleton count={4} />}
        {!loading && !error && (
          <div className="switch-list">
            {groups.map((group) => (
              <article className="switch-row" key={group.product}>
                <div className="switch-row-from">
                  <span className="switch-from-label">Instead of</span>
                  <h2>{group.product}</h2>
                  <p>{group.copy}</p>
                </div>
                <span className="switch-row-arrow" aria-hidden="true">
                  <ArrowRight size={18} />
                </span>
                <div className="switch-row-to">
                  {group.apps.length === 0 ? (
                    <p className="switch-no-match">
                      No reviewed alternative yet.{" "}
                      <Link to={`/explore?q=${encodeURIComponent(group.copy)}`} className="text-link">
                        Search the catalog
                      </Link>
                    </p>
                  ) : (
                    group.apps.slice(0, 3).map((app) => (
                      <Link to={`/apps/${app.slug}`} className="switch-app" key={app.slug}>
                        <AppMark app={app} size="sm" />
                        <div>
                          <strong>{app.name}</strong>
                          <span>
                            {app.license?.spdx_id} · {app.platforms?.slice(0, 2).join(" · ")}
                          </span>
                        </div>
                        {app.stars > 0 && (
                          <span className="switch-stars">{formatCount(app.stars)} stars</span>
                        )}
                        <ArrowUpRight size={15} aria-hidden="true" />
                      </Link>
                    ))
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="shell section">
        <div className="category-help">
          <div className="category-help-icon"><Repeat2 size={22} /></div>
          <div>
            <h2>Missing a switch you need?</h2>
            <p>
              Tell us which paid app you want to replace. Suggestions help decide which
              projects to review next, but a project still has to pass license checks.
            </p>
          </div>
          <Link to="/contact" className="button button--secondary">
            Suggest an alternative <ArrowRight size={15} />
          </Link>
        </div>
      </section>
    </main>
  );
}

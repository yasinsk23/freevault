import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileCheck2,
  ShieldAlert,
} from "lucide-react";

import { TrustBadge } from "./StatusBadge";
import { formatDate, formatRelativeDate, safeExternalUrl } from "../utils";

function DimensionIcon({ status }) {
  if (status === "verified") return <CheckCircle2 size={16} aria-hidden="true" />;
  if (status === "failed") return <ShieldAlert size={16} aria-hidden="true" />;
  if (status === "outdated") return <Clock3 size={16} aria-hidden="true" />;
  return <AlertTriangle size={16} aria-hidden="true" />;
}

export default function TrustPanel({ app }) {
  const trust = app?.trust;
  if (!trust) return null;

  const installers = app.installers || [];
  const direct = app.direct_downloads || [];
  const checksumRows = [
    ...installers.map((item) => ({
      key: `mirror-${item.id}`,
      file: item.file_name,
      platform: item.platform,
      digest: item.sha256,
      provenance: "FreeVault verified mirror",
      checked: item.verified_at,
    })),
    ...direct.map((item, index) => ({
      key: `direct-${index}`,
      file: item.file_name,
      platform: item.platform,
      digest: item.sha256,
      provenance: item.source ? `${item.source} direct download` : "Publisher direct download",
      checked: null,
    })),
  ];

  return (
    <section className="detail-section trust-panel" aria-labelledby="trust-heading">
      <div className="trust-panel-head">
        <div>
          <p className="eyebrow">Verification intelligence</p>
          <h2 id="trust-heading">What FreeVault actually checked.</h2>
          <p className="trust-panel-copy">
            Each signal below comes from stored catalog evidence and includes the date it was
            recorded. Open a source link to inspect the project yourself.
          </p>
        </div>
        <div className="trust-panel-summary">
          <TrustBadge trust={trust} />
          <span>
            Latest evidence {formatRelativeDate(trust.checked_at)} ·{" "}
            {formatDate(trust.checked_at)}
          </span>
        </div>
      </div>

      <div className="trust-dimensions">
        {(trust.dimensions || []).map((dimension) => (
          <article
            key={dimension.key}
            className={`trust-dimension trust-dimension--${dimension.status}`}
          >
            <header>
              <span className="trust-dimension-icon">
                <DimensionIcon status={dimension.status} />
              </span>
              <div>
                <h3>{dimension.name}</h3>
                <span className="trust-dimension-status">{dimension.status_label}</span>
              </div>
            </header>
            <p>{dimension.details}</p>
            <footer>
              <span>
                <Clock3 size={12} aria-hidden="true" />
                {dimension.checked_at
                  ? `${formatDate(dimension.checked_at)} · ${formatRelativeDate(dimension.checked_at)}`
                  : "No timestamp recorded"}
              </span>
              {safeExternalUrl(dimension.source_url) && (
                <a
                  className="text-link"
                  href={safeExternalUrl(dimension.source_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Source <ExternalLink size={12} aria-hidden="true" />
                </a>
              )}
            </footer>
          </article>
        ))}
      </div>

      {checksumRows.length > 0 && (
        <div className="checksum-block">
          <h3>
            <FileCheck2 size={16} aria-hidden="true" />
            Download provenance and checksums
          </h3>
          <div className="checksum-scroll">
            <table className="checksum-table">
              <thead>
                <tr>
                  <th scope="col">File</th>
                  <th scope="col">Platform</th>
                  <th scope="col">Provenance</th>
                  <th scope="col">SHA-256</th>
                </tr>
              </thead>
              <tbody>
                {checksumRows.map((row) => (
                  <tr key={row.key}>
                    <td>{row.file}</td>
                    <td>{row.platform}</td>
                    <td>{row.provenance}</td>
                    <td>
                      {row.digest ? (
                        <code className="checksum-digest">{row.digest}</code>
                      ) : (
                        <span className="checksum-missing">Not published</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="trust-disclaimer">{trust.disclaimer}</p>
    </section>
  );
}

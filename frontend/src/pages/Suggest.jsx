import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Github,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";

import { usePageMeta } from "../hooks/useApps";
import { ApiError, suggestApp } from "../services/api";

const STATUS_COPY = {
  published: {
    title: "Published to the vault",
    tone: "ok",
  },
  duplicate: {
    title: "Already in the vault",
    tone: "info",
  },
  rejected: {
    title: "Not published",
    tone: "warn",
  },
  quarantined: {
    title: "Needs manual review",
    tone: "warn",
  },
};

function ResultIcon({ status }) {
  if (status === "published") return <CheckCircle2 size={22} aria-hidden="true" />;
  if (status === "duplicate") return <Search size={22} aria-hidden="true" />;
  return <AlertTriangle size={22} aria-hidden="true" />;
}

export default function Suggest() {
  usePageMeta(
    "Suggest an application",
    "Suggest a public GitHub project for FreeVault. Eligible open-source apps are verified and published automatically.",
  );
  const [repository, setRepository] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setError("");
    setResult(null);
    setSubmitting(true);
    try {
      const payload = await suggestApp({
        repository: repository.trim(),
        note: note.trim() || undefined,
      });
      setResult(payload);
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const statusCopy = result ? STATUS_COPY[result.status] || STATUS_COPY.rejected : null;

  return (
    <main id="main-content" className="app-main contact-page">
      <section className="page-hero">
        <div className="shell">
          <div className="page-kicker">
            <span className="kicker-line" />
            Suggest an application
          </div>
          <div className="contact-heading">
            <h1>Know a free tool that belongs here?</h1>
            <p>
              Send us its public GitHub repository. FreeVault checks the license, activity,
              and project evidence automatically and publishes it right away when it qualifies.
            </p>
          </div>
        </div>
      </section>

      <section className="shell section">
        <div className="contact-layout">
          <form className="contact-form" onSubmit={handleSubmit}>
            <h2>Submit a GitHub repository</h2>
            <p className="form-note">
              Use <strong>owner/repo</strong> or the full github.com URL. No account needed.
              Submissions are limited to five per hour from the same address.
            </p>

            <div className="field">
              <label htmlFor="suggest-repo">Repository</label>
              <input
                id="suggest-repo"
                type="text"
                value={repository}
                onChange={(event) => setRepository(event.target.value)}
                placeholder="e.g. https://github.com/obsproject/obs-studio"
                autoComplete="off"
                spellCheck="false"
                required
                maxLength={500}
              />
            </div>

            <div className="field">
              <label htmlFor="suggest-note">Why should it be listed? (optional)</label>
              <textarea
                id="suggest-note"
                rows={3}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="A short note for the catalog team."
                maxLength={500}
              />
            </div>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="button" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 size={16} className="spin" aria-hidden="true" />
                  Verifying repository…
                </>
              ) : (
                <>
                  <Sparkles size={16} aria-hidden="true" />
                  Verify and submit
                </>
              )}
            </button>

            {result && statusCopy && (
              <div
                className={`suggestion-result suggestion-result--${statusCopy.tone}`}
                role="status"
              >
                <div className="suggestion-result__head">
                  <ResultIcon status={result.status} />
                  <div>
                    <h3>{statusCopy.title}</h3>
                    {result.repository_full_name && (
                      <p className="suggestion-result__repo">
                        <Github size={13} aria-hidden="true" />
                        {result.repository_full_name}
                      </p>
                    )}
                  </div>
                </div>
                <p>{result.reason}</p>
                {result.stars != null && (
                  <p className="suggestion-result__meta">
                    {result.stars.toLocaleString()} stars
                    {result.license ? ` · ${result.license}` : ""}
                  </p>
                )}
                {result.url && result.name && (
                  <Link to={result.url} className="button button--secondary button--small">
                    View {result.name}
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                )}
              </div>
            )}
          </form>

          <aside className="contact-aside">
            <div className="contact-card">
              <ShieldCheck size={19} aria-hidden="true" />
              <h2>What qualifies</h2>
              <ul>
                <li>Public GitHub repository, not archived</li>
                <li>An OSI-approved license such as MIT, Apache, or GPL</li>
                <li>At least 200 stars</li>
                <li>Updated within the last 12 months</li>
                <li>Not already in the catalog</li>
              </ul>
            </div>
            <div className="contact-card">
              <Github size={19} aria-hidden="true" />
              <h2>What happens next</h2>
              <p>
                Verification runs immediately. If the project qualifies it appears in the
                catalog right away. If not, you will see the exact reason it was declined.
              </p>
            </div>
            <div className="contact-card contact-card--quiet">
              <h2>Something wrong instead?</h2>
              <Link to="/contact" className="text-link">
                Report a correction <ArrowRight size={14} />
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}

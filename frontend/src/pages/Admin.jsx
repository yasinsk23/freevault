import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Database,
  FileClock,
  KeyRound,
  Loader2,
  LockKeyhole,
  LogOut,
  MessageCircle,
  Play,
  RefreshCw,
  ScanSearch,
  ShieldAlert,
  TriangleAlert,
} from "lucide-react";

import { AdminStatusBadge } from "../components/StatusBadge";
import { Spinner } from "../components/Feedback";
import { useAdminSession, usePageMeta } from "../hooks/useApps";
import {
  adminAudit,
  adminDiscover,
  adminGetAuditLogs,
  adminGetComments,
  adminGetJobs,
  adminGetQuarantine,
  adminGetStats,
  adminGetSuggestions,
  adminModerateComment,
  adminRefreshReleases,
} from "../services/api";
import { formatDate, formatRelativeDate, pluralize } from "../utils";

const EMPTY_DATA = {
  stats: null,
  jobs: [],
  quarantine: [],
  logs: [],
  comments: [],
  suggestions: [],
};

function formatDuration(startedAt, finishedAt) {
  if (!startedAt || !finishedAt) return "—";
  const seconds = Math.max(0, Math.round((new Date(finishedAt) - new Date(startedAt)) / 1000));
  if (seconds < 60) return `${seconds}s`;
  return `${Math.round(seconds / 60)}m ${seconds % 60}s`;
}

function StatCard({ label, value, hint, icon: Icon, tone = "" }) {
  return (
    <div className={`admin-stat ${tone}`}>
      <div className="admin-stat-top">
        <span>{label}</span>
        <Icon size={16} aria-hidden="true" />
      </div>
      <strong>{value ?? "—"}</strong>
      {hint && <small>{hint}</small>}
    </div>
  );
}

function LoginPanel({ onSubmit, error, loading }) {
  const [value, setValue] = useState("");
  return (
    <main id="main-content" className="app-main admin-page">
      <section className="shell admin-login-wrap">
        <div className="admin-login-card">
          <div className="admin-lock"><LockKeyhole size={22} /></div>
          <p className="eyebrow">Restricted area</p>
          <h1>Administrator sign in.</h1>
          <p>
            The admin console controls discovery, release refreshes, and audits. Access
            requires the server&apos;s bearer token. It is never bundled into this page.
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              onSubmit(value.trim());
            }}
          >
            <div className="field">
              <label htmlFor="admin-token">Admin API token</label>
              <input
                id="admin-token"
                type="password"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                placeholder="Paste the ADMIN_API_TOKEN value"
                autoComplete="off"
                required
              />
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="button" disabled={loading || !value.trim()}>
              {loading ? <Loader2 size={16} className="spin" /> : <KeyRound size={16} />}
              Unlock console
            </button>
          </form>
          <p className="side-fine-print">
            The token is kept in session storage for this browser tab only. Close the tab to
            clear it. Never share an admin token in a screenshot or issue report.
          </p>
        </div>
      </section>
    </main>
  );
}

export default function Admin() {
  usePageMeta("Admin console", "Protected FreeVault administration.", { noindex: true });
  const { token, saveToken, clearToken } = useAdminSession();
  const [data, setData] = useState(EMPTY_DATA);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loginError, setLoginError] = useState(null);
  const [loginLoading, setLoginLoading] = useState(false);
  const [action, setAction] = useState(null);
  const [actionResult, setActionResult] = useState(null);
  const [tab, setTab] = useState("quarantine");

  const loadAll = useCallback(
    async (activeToken = token) => {
      if (!activeToken) return;
      setLoading(true);
      setError(null);
      try {
        const [stats, jobs, quarantine, logs, comments, suggestions] = await Promise.all([
          adminGetStats(activeToken),
          adminGetJobs(activeToken, undefined, 20),
          adminGetQuarantine(activeToken, undefined, "all"),
          adminGetAuditLogs(activeToken, undefined, 40),
          adminGetComments(activeToken, undefined, "all", 100),
          adminGetSuggestions(activeToken, undefined, 100),
        ]);
        setData({ stats, jobs, quarantine, logs, comments, suggestions });
      } catch (requestError) {
        if (requestError.status === 401) {
          clearToken();
          setLoginError("That token was rejected. Check ADMIN_API_TOKEN and try again.");
        } else {
          setError(requestError);
        }
      } finally {
        setLoading(false);
      }
    },
    [token, clearToken],
  );

  useEffect(() => {
    if (token) loadAll(token);
  }, [token, loadAll]);

  const handleLogin = async (candidate) => {
    if (!candidate) return;
    setLoginLoading(true);
    setLoginError(null);
    try {
      await adminGetStats(candidate);
      saveToken(candidate);
      setLoading(true);
      const [stats, jobs, quarantine, logs, comments, suggestions] = await Promise.all([
        adminGetStats(candidate),
        adminGetJobs(candidate, undefined, 20),
        adminGetQuarantine(candidate, undefined, "all"),
        adminGetAuditLogs(candidate, undefined, 40),
        adminGetComments(candidate, undefined, "all", 100),
        adminGetSuggestions(candidate, undefined, 100),
      ]);
      setData({ stats, jobs, quarantine, logs, comments, suggestions });
    } catch (requestError) {
      setLoginError(
        requestError.status === 401
          ? "That token was rejected. Check ADMIN_API_TOKEN and try again."
          : requestError.message,
      );
    } finally {
      setLoginLoading(false);
      setLoading(false);
    }
  };

  const runAction = async (key, operation, payload) => {
    setAction(key);
    setActionResult(null);
    setError(null);
    try {
      const result = await operation(token, payload);
      setActionResult({ key, result });
      await loadAll(token);
    } catch (requestError) {
      if (requestError.status === 401) clearToken();
      setError(requestError);
    } finally {
      setAction(null);
    }
  };

  const handleModerate = async (commentId, hidden) => {
    setAction(`comment-${commentId}`);
    setError(null);
    try {
      await adminModerateComment(token, commentId, hidden);
      await loadAll(token);
    } catch (requestError) {
      if (requestError.status === 401) clearToken();
      setError(requestError);
    } finally {
      setAction(null);
    }
  };

  const quarantined = useMemo(
    () => data.quarantine.filter((item) => item.verification_status === "quarantined"),
    [data.quarantine],
  );
  const rejected = useMemo(
    () => data.quarantine.filter((item) => item.verification_status === "rejected"),
    [data.quarantine],
  );

  if (!token) {
    return <LoginPanel onSubmit={handleLogin} error={loginError} loading={loginLoading} />;
  }

  const stats = data.stats;

  return (
    <main id="main-content" className="app-main admin-page">
      <section className="page-hero page-hero--admin">
        <div className="shell">
          <div className="admin-heading-row">
            <div>
              <div className="page-kicker"><span className="kicker-line" />Protected console</div>
              <h1>Vault operations.</h1>
              <p>
                Discovery pulls candidates; deterministic rules decide eligibility. Review
                quarantine and audit trails below.
              </p>
            </div>
            <div className="admin-heading-actions">
              <button type="button" className="button button--secondary button--small" onClick={() => loadAll()} disabled={loading}>
                <RefreshCw size={14} className={loading ? "spin" : ""} /> Refresh
              </button>
              <button type="button" className="button button--ghost button--small" onClick={clearToken}>
                <LogOut size={14} /> Sign out
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="shell admin-content">
        {error && (
          <div className="admin-alert" role="alert">
            <TriangleAlert size={16} />
            <span>{error.message}</span>
          </div>
        )}

        <section className="admin-stats" aria-label="Vault statistics">
          <StatCard label="Published" value={stats?.published} hint={`${stats?.total_catalog ?? 0} total records`} icon={CheckCircle2} />
          <StatCard label="Quarantined" value={stats?.quarantined} hint="Awaiting evidence" icon={ShieldAlert} tone="admin-stat--warn" />
          <StatCard label="Rejected" value={stats?.rejected} hint="Closed by policy" icon={TriangleAlert} tone="admin-stat--danger" />
          <StatCard label="Stale checks" value={stats?.stale_applications} hint="Older than 7 days" icon={Clock3} tone="admin-stat--warn" />
          <StatCard label="Releases" value={stats?.releases_tracked} hint="Tracked versions" icon={Activity} />
          <StatCard label="Audit events" value={stats?.audit_events} hint="Recorded checks" icon={FileClock} />
        </section>

        <section className="admin-actions" aria-labelledby="admin-actions-heading">
          <div className="admin-section-head">
            <h2 id="admin-actions-heading">Run a job</h2>
            <p>Jobs run against the live database. GitHub rate limits may apply.</p>
          </div>
          <div className="admin-action-grid">
            <button
              type="button"
              className="admin-action"
              disabled={Boolean(action)}
              onClick={() => runAction("discover", adminDiscover, { per_query: 5 })}
            >
              <span className="admin-action-icon"><ScanSearch size={19} /></span>
              <span>
                <strong>Discover repositories</strong>
                <small>Search default GitHub queries, apply eligibility rules, and quarantine uncertain projects.</small>
              </span>
              {action === "discover" ? <Loader2 size={16} className="spin" /> : <Play size={16} />}
            </button>
            <button
              type="button"
              className="admin-action"
              disabled={Boolean(action)}
              onClick={() => runAction("releases", adminRefreshReleases, { limit: 40 })}
            >
              <span className="admin-action-icon"><RefreshCw size={19} /></span>
              <span>
                <strong>Refresh releases</strong>
                <small>Fetch official release data for up to 40 published apps, preserving the previous good data on failure.</small>
              </span>
              {action === "releases" ? <Loader2 size={16} className="spin" /> : <Play size={16} />}
            </button>
            <button
              type="button"
              className="admin-action"
              disabled={Boolean(action)}
              onClick={() => runAction("audit", adminAudit, { check_links: true, limit: 20 })}
            >
              <span className="admin-action-icon"><Activity size={19} /></span>
              <span>
                <strong>Audit health &amp; links</strong>
                <small>Check official websites, license evidence, archived status, and project activity for up to 20 apps.</small>
              </span>
              {action === "audit" ? <Loader2 size={16} className="spin" /> : <Play size={16} />}
            </button>
          </div>

          {actionResult && (
            <div className="admin-result" role="status">
              <CheckCircle2 size={16} />
              <div>
                <strong>Job finished.</strong>
                <pre>{JSON.stringify(actionResult.result, null, 2)}</pre>
              </div>
            </div>
          )}
        </section>

        <section className="admin-section" aria-labelledby="admin-review-heading">
          <div className="admin-section-head admin-section-head--row">
            <div>
              <h2 id="admin-review-heading">Review queue</h2>
              <p>
                {pluralize(quarantined.length, "quarantined project")} ·{" "}
                {pluralize(rejected.length, "rejected project")}. No record here is publicly visible.
              </p>
            </div>
          </div>

          <div className="admin-tabs" role="tablist" aria-label="Admin data views">
            {[
              ["quarantine", `Quarantine (${quarantined.length})`],
              ["suggestions", `Suggestions (${data.suggestions.length})`],
              ["comments", `Comments (${data.comments.length})`],
              ["jobs", `Discovery jobs (${data.jobs.length})`],
              ["audit", `Audit log (${data.logs.length})`],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={tab === key ? "is-active" : ""}
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "quarantine" && (
            <div className="admin-table-wrap" role="tabpanel">
              {loading && <Spinner label="Loading review queue" />}
              {!loading && data.quarantine.length === 0 && (
                <p className="admin-empty">The review queue is empty. That is a good sign.</p>
              )}
              {!loading && data.quarantine.length > 0 && (
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Project</th>
                      <th>Status</th>
                      <th>Reason</th>
                      <th>Found</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.quarantine.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.name}</strong>
                          <a href={item.repository_url} target="_blank" rel="noreferrer" className="admin-repo-link">
                            {item.repository_url.replace(/^https?:\/\//, "")}
                          </a>
                        </td>
                        <td><AdminStatusBadge status={item.verification_status} /></td>
                        <td className="admin-reason">{item.verification_note || "No note recorded."}</td>
                        <td>{formatRelativeDate(item.discovered_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === "suggestions" && (
            <div className="admin-table-wrap" role="tabpanel">
              {loading && <Spinner label="Loading suggestions" />}
              {!loading && data.suggestions.length === 0 && (
                <p className="admin-empty">No app suggestions have been submitted yet.</p>
              )}
              {!loading && data.suggestions.length > 0 && (
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Repository</th>
                      <th>Status</th>
                      <th>Reason</th>
                      <th>Submitted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.suggestions.map((suggestion) => (
                      <tr key={suggestion.id}>
                        <td>
                          <strong>#{suggestion.id}</strong>{" "}
                          <a
                            href={suggestion.repository_url}
                            target="_blank"
                            rel="noreferrer"
                            className="admin-repo-link"
                          >
                            {suggestion.repository_full_name ||
                              suggestion.repository_url.replace(/^https?:\/\//, "")}
                          </a>
                          {suggestion.note && (
                            <p className="admin-reason">{suggestion.note}</p>
                          )}
                        </td>
                        <td>{suggestion.status}</td>
                        <td className="admin-reason">{suggestion.reason || "—"}</td>
                        <td>{formatRelativeDate(suggestion.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === "comments" && (
            <div className="admin-table-wrap" role="tabpanel">
              {loading && <Spinner label="Loading comments" />}
              {!loading && data.comments.length === 0 && (
                <p className="admin-empty">No comments have been posted yet.</p>
              )}
              {!loading && data.comments.length > 0 && (
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Comment</th>
                      <th>Application</th>
                      <th>Posted</th>
                      <th>Visibility</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {data.comments.map((comment) => (
                      <tr key={comment.id}>
                        <td className="admin-comment-cell">
                          <strong>{comment.author}</strong>
                          <p>{comment.body}</p>
                        </td>
                        <td>
                          <a href={`/apps/${comment.application_slug}`} className="admin-repo-link">
                            {comment.application_name || `#${comment.application_id}`}
                          </a>
                        </td>
                        <td>{formatRelativeDate(comment.created_at)}</td>
                        <td>{comment.is_hidden ? "Hidden" : "Public"}</td>
                        <td>
                          <button
                            type="button"
                            className="button button--ghost button--small"
                            disabled={Boolean(action)}
                            onClick={() => handleModerate(comment.id, !comment.is_hidden)}
                          >
                            {action === `comment-${comment.id}` ? (
                              <Loader2 size={14} className="spin" />
                            ) : comment.is_hidden ? (
                              <MessageCircle size={14} />
                            ) : (
                              <ShieldAlert size={14} />
                            )}
                            {comment.is_hidden ? "Restore" : "Hide"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === "jobs" && (
            <div className="admin-table-wrap" role="tabpanel">
              {data.jobs.length === 0 ? (
                <p className="admin-empty">No discovery jobs have run yet.</p>
              ) : (
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Query</th>
                      <th>Status</th>
                      <th>Found</th>
                      <th>Published</th>
                      <th>Quarantined</th>
                      <th>Rejected</th>
                      <th>Started</th>
                      <th>Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.jobs.map((job) => (
                      <tr key={job.id}>
                        <td><code>{job.query}</code></td>
                        <td><AdminStatusBadge status={job.status} /></td>
                        <td>{job.repositories_found}</td>
                        <td>{job.projects_published}</td>
                        <td>{job.projects_quarantined}</td>
                        <td>{job.projects_rejected}</td>
                        <td>{formatRelativeDate(job.started_at)}</td>
                        <td>{formatDuration(job.started_at, job.finished_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === "audit" && (
            <div className="admin-table-wrap" role="tabpanel">
              {data.logs.length === 0 ? (
                <p className="admin-empty">No audit events recorded yet.</p>
              ) : (
                <ul className="audit-list">
                  {data.logs.map((log) => (
                    <li key={log.id}>
                      <span className={`audit-dot audit-dot--${log.result}`} aria-hidden="true" />
                      <div className="audit-body">
                        <div>
                          <strong>{log.check_type.replace(/_/g, " ")}</strong>
                          <span className="audit-app">{log.application_name || `app #${log.application_id}`}</span>
                        </div>
                        <p>{log.result}</p>
                        {log.details && <code>{log.details}</code>}
                      </div>
                      <span className="audit-time">{formatDate(log.checked_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        <section className="admin-footnote">
          <Database size={15} />
          <p>
            Last discovery: {stats?.last_discovery ? formatDate(stats.last_discovery) : "never"}.
            Last successful check: {stats?.last_successful_check ? formatDate(stats.last_successful_check) : "never"}.
            All administrative requests require the bearer token and are rate limited.
          </p>
        </section>
      </div>
    </main>
  );
}

import { AlertTriangle, SearchX, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";

export function AppCardSkeleton() {
  return (
    <div className="app-card app-card-skeleton" aria-hidden="true">
      <div className="skeleton-row">
        <span className="skeleton skeleton-mark" />
        <span className="skeleton skeleton-pill" />
      </div>
      <span className="skeleton skeleton-title" />
      <span className="skeleton skeleton-line" />
      <span className="skeleton skeleton-line skeleton-line--short" />
      <div className="skeleton-row skeleton-row--footer">
        <span className="skeleton skeleton-pill" />
        <span className="skeleton skeleton-pill" />
      </div>
    </div>
  );
}

export function AppGridSkeleton({ count = 6 }) {
  return (
    <div className="app-grid" aria-label="Loading applications" aria-busy="true">
      {Array.from({ length: count }).map((_, index) => (
        <AppCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function Spinner({ label = "Loading" }) {
  return (
    <span className="spinner-wrap" role="status">
      <span className="spinner" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="state-card state-card--error" role="alert">
      <div className="state-icon">
        <AlertTriangle size={24} aria-hidden="true" />
      </div>
      <div>
        <h2>Something went off the rails</h2>
        <p>{error?.message || "We could not load this information right now."}</p>
      </div>
      {onRetry && (
        <button type="button" className="button button--secondary" onClick={onRetry}>
          <RotateCcw size={15} aria-hidden="true" />
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title = "No applications found",
  copy = "Try removing a filter or using a broader search term.",
  action,
  showSearchIcon = true,
}) {
  return (
    <div className="state-card">
      {showSearchIcon && (
        <div className="state-icon">
          <SearchX size={24} aria-hidden="true" />
        </div>
      )}
      <div>
        <h2>{title}</h2>
        <p>{copy}</p>
      </div>
      {action}
    </div>
  );
}

export function SectionHeader({ eyebrow, title, copy, action, id }) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 id={id}>{title}</h2>
        {copy && <p className="section-copy">{copy}</p>}
      </div>
      {action}
    </div>
  );
}

export function TextLink({ to, children }) {
  return (
    <Link to={to} className="text-link">
      {children}
    </Link>
  );
}

import { Loader2, Star } from "lucide-react";
import { useState } from "react";

import { useApiQuery } from "../hooks/useApps";
import {
  ApiError,
  getRatings,
  postRating,
} from "../services/api";
import {
  getClientId,
  markAppRated,
} from "../services/ratings";
import { pluralize } from "../utils";

export function RatingScore({ average, count, compact = false }) {
  if (!count) return null;
  return (
    <span className={`rating-score ${compact ? "rating-score--compact" : ""}`}>
      <Star size={13} aria-hidden="true" fill="currentColor" />
      <strong>{Number(average || 0).toFixed(1)}</strong>
      {!compact && <span>({pluralize(count, "rating")})</span>}
    </span>
  );
}

export function RatingStars({ value = 0, onChange, disabled = false, label = "Rating" }) {
  return (
    <div className="rating-stars" role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map((score) => (
        <button
          key={score}
          type="button"
          className={`rating-star ${score <= value ? "is-active" : ""}`}
          aria-label={`${score} ${score === 1 ? "star" : "stars"}`}
          aria-pressed={score <= value}
          disabled={disabled}
          onClick={() => onChange?.(score)}
        >
          <Star size={22} aria-hidden="true" fill={score <= value ? "currentColor" : "none"} />
        </button>
      ))}
    </div>
  );
}

export default function AppRating({ slug, appName, average: initialAverage = null, count: initialCount = 0 }) {
  const clientId = getClientId();
  const { data } = useApiQuery(
    (signal) => getRatings(slug, clientId, signal),
    [slug, clientId],
  );
  const [live, setLive] = useState(null);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [touched, setTouched] = useState(false);

  const summary = live || data || {
    average: initialAverage,
    count: initialCount,
    user_rating: null,
  };
  const selectedScore = touched ? score : score || summary.user_rating || 0;

  const chooseScore = (value) => {
    setTouched(true);
    setScore(value);
    setNotice("");
    setError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!selectedScore) {
      setError("Pick a star rating first.");
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const result = await postRating(slug, {
        score: selectedScore,
        feedback: feedback.trim() || undefined,
        client_id: clientId,
        source: "app_page",
      });
      setLive(result);
      setScore(result.user_rating || selectedScore);
      setFeedback("");
      setNotice(result.message || "Thanks for rating this app.");
      markAppRated(slug);
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Your rating could not be saved. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="detail-section app-rating" aria-labelledby="rating-heading">
      <div className="rating-head">
        <div>
          <p className="eyebrow">Your turn</p>
          <h2 id="rating-heading">Rate {appName}</h2>
        </div>
        {summary.count ? (
          <div className="rating-average" aria-label={`Average ${Number(summary.average).toFixed(1)} out of 5 from ${pluralize(summary.count, "rating")}`}>
            <strong>{Number(summary.average).toFixed(1)}</strong>
            <span className="rating-average-star" aria-hidden="true">
              <Star size={16} fill="currentColor" />
            </span>
            <span>{pluralize(summary.count, "rating")}</span>
          </div>
        ) : (
          <p className="rating-empty">No ratings yet. Be the first to share your experience.</p>
        )}
      </div>

      <form className="rating-form" onSubmit={submit}>
        <div className="rating-form-top">
          <span className="rating-form-label">
            {summary.user_rating ? "Your rating (you can update it)" : "How would you rate it?"}
          </span>
          <RatingStars
            value={selectedScore}
            onChange={chooseScore}
            disabled={submitting}
            label={`Rate ${appName}`}
          />
        </div>
        <div className="field">
          <label htmlFor="rating-feedback">Optional note about your experience</label>
          <textarea
            id="rating-feedback"
            rows={2}
            maxLength={1000}
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            placeholder={`What should someone know before trying ${appName}?`}
          />
        </div>
        {error && <p className="rating-message rating-message--error" role="alert">{error}</p>}
        {notice && <p className="rating-message rating-message--success" role="status">{notice}</p>}
        <div className="rating-form-foot">
          <span className="rating-privacy">Anonymous rating. No account needed.</span>
          <button type="submit" className="button button--small" disabled={submitting || !selectedScore}>
            {submitting ? (
              <>
                <Loader2 size={14} className="spin" aria-hidden="true" />
                Saving…
              </>
            ) : (
              "Submit rating"
            )}
          </button>
        </div>
      </form>
    </section>
  );
}

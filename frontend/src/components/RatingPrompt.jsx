import { useEffect, useRef, useState } from "react";
import { Loader2, Star, X } from "lucide-react";
import { Link } from "react-router-dom";

import { RatingStars } from "./StarRating";
import { ApiError, postRating } from "../services/api";
import {
  getClientId,
  getPendingRatingDownloads,
  markAppRated,
  snoozeRatingPrompt,
} from "../services/ratings";

export default function RatingPrompt() {
  const [queue, setQueue] = useState([]);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    setQueue(getPendingRatingDownloads());
  }, []);

  const current = queue[0] || null;

  useEffect(() => {
    if (!current) return undefined;
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        snoozeRatingPrompt(current.slug);
        setQueue((items) => items.slice(1));
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = dialogRef.current?.querySelectorAll(
        'a[href], button:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])',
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
  }, [current]);

  if (!current) return null;

  const snooze = () => {
    snoozeRatingPrompt(current.slug);
    setScore(0);
    setFeedback("");
    setError("");
    setQueue((items) => items.slice(1));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!score) {
      setError("Pick a star rating first.");
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await postRating(current.slug, {
        score,
        feedback: feedback.trim() || undefined,
        client_id: getClientId(),
        source: "download_prompt",
      });
      markAppRated(current.slug);
      setScore(0);
      setFeedback("");
      setQueue((items) => items.slice(1));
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
    <div
      className="rating-prompt-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) snooze();
      }}
    >
      <div
        className="rating-prompt"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rating-prompt-title"
        ref={dialogRef}
      >
        <button
          type="button"
          className="rating-prompt-close"
          onClick={snooze}
          aria-label="Close rating prompt"
          ref={closeRef}
        >
          <X size={17} aria-hidden="true" />
        </button>
        <p className="eyebrow">
          <Star size={13} aria-hidden="true" fill="currentColor" /> Thanks for trying it
        </p>
        <h2 id="rating-prompt-title">How was {current.name}?</h2>
        <p className="rating-prompt-copy">
          You downloaded {current.name} on a previous visit. A quick rating helps other
          people decide whether it is worth trying.
        </p>
        <form className="rating-prompt-form" onSubmit={submit}>
          <RatingStars
            value={score}
            onChange={(value) => {
              setScore(value);
              setError("");
            }}
            disabled={submitting}
            label={`Rate ${current.name}`}
          />
          <div className="field">
            <label htmlFor="rating-prompt-feedback">Optional note</label>
            <textarea
              id="rating-prompt-feedback"
              rows={3}
              maxLength={1000}
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
              placeholder="What worked well? What should others know?"
            />
          </div>
          {error && <p className="rating-message rating-message--error" role="alert">{error}</p>}
          <div className="rating-prompt-actions">
            <button type="button" className="button button--ghost button--small" onClick={snooze}>
              Maybe later
            </button>
            <button type="submit" className="button button--small" disabled={submitting || !score}>
              {submitting ? (
                <>
                  <Loader2 size={14} className="spin" aria-hidden="true" />
                  Saving…
                </>
              ) : (
                "Send rating"
              )}
            </button>
          </div>
        </form>
        <Link
          to={`/apps/${current.slug}`}
          className="text-link rating-prompt-link"
          onClick={() => {
            markAppRated(current.slug);
            setScore(0);
            setFeedback("");
            setError("");
            setQueue((items) => items.slice(1));
          }}
        >
          Open {current.name} page
        </Link>
      </div>
    </div>
  );
}

import { useState } from "react";
import { Loader2, MessageCircle, Send, ShieldCheck } from "lucide-react";

import { Spinner } from "./Feedback";
import { useApiQuery } from "../hooks/useApps";
import { ApiError, getComments, postComment } from "../services/api";
import { formatRelativeDate, pluralize } from "../utils";

function initials(name) {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() || "").join("") || "?";
}

export default function CommentSection({ slug, appName }) {
  const { data, loading, error, reload } = useApiQuery(
    (signal) => getComments(slug, signal),
    [slug],
  );
  const [author, setAuthor] = useState("");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  const comments = data || [];

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setFormError("");
    setNotice("");
    setSubmitting(true);
    try {
      await postComment(slug, {
        author: author.trim() || undefined,
        body: body.trim(),
      });
      setBody("");
      setNotice("Comment posted.");
      reload();
    } catch (requestError) {
      setFormError(
        requestError instanceof ApiError
          ? requestError.message
          : "Your comment could not be posted. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="detail-section comment-section" aria-labelledby="comments-heading">
      <div className="comment-heading">
        <div>
          <p className="eyebrow">Community notes</p>
          <h2 id="comments-heading">
            <MessageCircle size={20} aria-hidden="true" />
            Discussion
          </h2>
          <p className="comment-heading-copy">
            {loading
              ? "Loading comments…"
              : comments.length
                ? `${pluralize(comments.length, "comment")} about ${appName}.`
                : `No comments yet. Share a tip about ${appName}.`}
          </p>
        </div>
        <span className="comment-moderation">
          <ShieldCheck size={14} aria-hidden="true" />
          Public · moderated
        </span>
      </div>

      <form className="comment-form" onSubmit={handleSubmit}>
        <div className="comment-form-row">
          <div className="field comment-author">
            <label htmlFor="comment-author">Name (optional)</label>
            <input
              id="comment-author"
              type="text"
              value={author}
              onChange={(event) => setAuthor(event.target.value)}
              placeholder="Anonymous"
              maxLength={60}
              autoComplete="nickname"
            />
          </div>
        </div>
        <div className="field">
          <label htmlFor="comment-body">Add a comment</label>
          <textarea
            id="comment-body"
            rows={3}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder={`What should people know about ${appName}?`}
            minLength={2}
            maxLength={1200}
            required
          />
        </div>
        <div className="comment-form-foot">
          <span className="comment-form-hint">
            {body.length}/1200 · Be useful, no spam or personal attacks.
          </span>
          <button type="submit" className="button button--small" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 size={15} className="spin" aria-hidden="true" />
                Posting…
              </>
            ) : (
              <>
                <Send size={15} aria-hidden="true" />
                Post comment
              </>
            )}
          </button>
        </div>
        {formError && (
          <p className="form-error" role="alert">
            {formError}
          </p>
        )}
        {notice && <p className="comment-notice">{notice}</p>}
      </form>

      {loading && <Spinner label="Loading comments" />}
      {error && !loading && (
        <div className="comment-empty">
          <p>Comments could not be loaded right now.</p>
          <button type="button" className="text-button" onClick={reload}>
            Try again
          </button>
        </div>
      )}

      {!loading && !error && comments.length > 0 && (
        <ul className="comment-list">
          {comments.map((comment) => (
            <li key={comment.id} className="comment-item">
              <span className="comment-avatar" aria-hidden="true">
                {initials(comment.author)}
              </span>
              <div className="comment-body">
                <div className="comment-meta">
                  <strong>{comment.author}</strong>
                  <span>{formatRelativeDate(comment.created_at)}</span>
                </div>
                <p>{comment.body}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

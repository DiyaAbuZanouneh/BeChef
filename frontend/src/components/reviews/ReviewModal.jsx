import { useState } from "react";
import axiosClient from "../../api/axiosClient";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import "./ReviewModal.css";

export default function ReviewModal({ courseId, title, review, onClose, onSaved }) {
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [comment, setComment] = useState(review?.comment ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const historical = (review?.comment?.length ?? 0) > 1000;
  const unchanged = comment === (review?.comment ?? "");

  async function save(event) {
    event.preventDefault();
    if (busy || !rating) return;
    setBusy(true);
    setError("");
    try {
      await axiosClient.put(`/student/courses/${courseId}/review`, {
        rating, ...(!unchanged || !review ? { comment } : {}),
      });
      onSaved();
    } catch (err) {
      setError(Object.values(err.response?.data?.errors ?? {}).flat().join(" ") || err.response?.data?.message || "Could not save your review.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await axiosClient.delete(`/student/courses/${courseId}/review`);
      onSaved();
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete your review.");
    } finally {
      setBusy(false);
    }
  }

  return <Modal open title={confirmDelete ? "Delete review?" : review ? "Edit review" : "Write a review"} onClose={onClose}>
    <div className="review-editor">
      <p>{title}</p>
      {confirmDelete ? <>
        <p>Your review will be removed from this course.</p>
        <div className="review-editor__actions">
          <Button variant="secondary" disabled={busy} onClick={() => setConfirmDelete(false)}>Cancel</Button>
          <Button variant="danger" loading={busy} onClick={remove}>Delete Review</Button>
        </div>
      </> : <form onSubmit={save}>
        <fieldset>
          <legend>Rating</legend>
          <div className="review-editor__stars">
            {[1, 2, 3, 4, 5].map((value) => <button type="button" key={value}
              aria-label={`${value} ${value === 1 ? "star" : "stars"}`} aria-pressed={rating === value}
              onClick={() => setRating(value)}>{value <= rating ? "★" : "☆"}</button>)}
          </div>
        </fieldset>
        <label htmlFor="review-comment">Comment (optional)</label>
        <textarea id="review-comment" className="field__control" rows={4} value={comment}
          onChange={(event) => setComment(event.target.value)} />
        <small>{comment.length} / 1000 characters{historical && unchanged ? " · Existing comment can be kept unchanged." : ""}</small>
        <div className="review-editor__actions">
          <Button type="submit" loading={busy} disabled={!rating || (comment.length > 1000 && !unchanged)}>Save Review</Button>
          {review && <Button variant="secondary" disabled={busy} onClick={() => { setError(""); setConfirmDelete(true); }}>Delete Review</Button>}
        </div>
      </form>}
      {error && <p role="alert" className="field__error">{error}</p>}
    </div>
  </Modal>;
}

import { useEffect, useState } from "react";
import axiosClient from "../../api/axiosClient";
import Avatar from "../../components/ui/Avatar";
import Button from "../../components/ui/Button";

export default function CourseReviews({ course, student, onSaved }) {
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [rating, setRating] = useState(student.own_review?.rating ?? "");
  const [comment, setComment] = useState(student.own_review?.comment ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const key = `${page}:${attempt}`;
  const reviews = result?.key === key ? result : null;

  useEffect(() => {
    const controller = new AbortController();
    axiosClient.get(`/courses/${course.id}/reviews`, { params: { page }, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setResult({ key, ...data }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ key, error: true }); });
    return () => controller.abort();
  }, [course.id, page, key]);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await axiosClient.put(`/student/courses/${course.id}/review`, { rating: Number(rating), comment });
      const { data } = await axiosClient.get(`/courses/${course.id}`);
      onSaved(data);
      setPage(1);
      setAttempt((value) => value + 1);
      setMessage("Your review has been saved.");
    } catch (err) {
      setError(Object.values(err.response?.data?.errors ?? {}).flat().join(" ") || err.response?.data?.message || "Unable to save your review. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return <>
    <h2>Course reviews</h2>
    {course.review_count > 0 ? <div className="details-review-summary">
      <div className="details-review-score">
        <strong>{course.average_rating == null ? "—" : course.average_rating.toFixed(1)}</strong>
        <span className="details-stars" aria-label={course.average_rating == null ? "Not rated" : `${course.average_rating} out of 5`}>{course.average_rating == null ? "☆☆☆☆☆" : "★".repeat(Math.round(course.average_rating)) + "☆".repeat(5 - Math.round(course.average_rating))}</span>
        <span className="text-muted">{course.review_count} reviews</span>
      </div>
      <div className="details-distribution">
        {course.distribution.map(({ rating: stars, count }) => {
          const percentage = course.review_count ? Math.round(count / course.review_count * 100) : 0;
          return <div key={stars}><span>{stars} ★</span><progress max={100} value={percentage} aria-label={`${stars} star ratings: ${percentage}%`} /><span>{percentage}% ({count})</span></div>;
        })}
      </div>
    </div> : <div className="details-review-empty">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><path d="M4 4h16v12H9l-5 4z" /><path d="M8 8h8M8 12h5" /></svg>
      <h3>No reviews yet</h3>
      <p>Student reviews will appear here once they complete the course.</p>
    </div>}
    {student.can_review && <form className="details-review-form" onSubmit={submit}>
      <h3>{student.own_review ? "Edit your review" : "Write a review"}</h3>
      <label htmlFor="course-rating">Rating</label>
      <select id="course-rating" className="field__control" required value={rating} onChange={(event) => setRating(event.target.value)}>
        <option value="">Choose a rating</option>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} {value === 1 ? "star" : "stars"}</option>)}
      </select>
      <label htmlFor="course-review-comment">Comment (optional)</label>
      <textarea id="course-review-comment" className="field__control" rows={4} maxLength={5000} value={comment} onChange={(event) => setComment(event.target.value)} />
      <Button type="submit" loading={saving}>Save Review</Button>
      {error && <p className="field__error" role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </form>}
    {student.enrolled && !student.can_review && <p className="text-muted">Complete all lessons to review this course.</p>}
    {course.review_count > 0 && <h3>Student reviews</h3>}
    {!reviews && course.review_count > 0 && <p role="status">Loading reviews…</p>}
    {reviews?.error && <div role="alert">Could not load reviews. <Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>Retry</Button></div>}
    {reviews?.reviews?.map((review) => <article key={review.id} className="details-review">
      <div className="details-review__author"><Avatar user={review.user} /><div><strong>{review.user.name}</strong><p className="details-stars" aria-label={`${review.rating} out of 5`}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</p></div><time dateTime={review.created_at}>{new Date(review.created_at).toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" })}</time></div>
      {review.comment && <p>{review.comment}</p>}
    </article>)}
    {reviews?.pagination?.last_page > 1 && <nav className="details-review-pagination" aria-label="Review pages">
      <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
      <span>Page {page} of {reviews.pagination.last_page}</span>
      <Button variant="secondary" disabled={page >= reviews.pagination.last_page} onClick={() => setPage((value) => value + 1)}>Next</Button>
    </nav>}
  </>;
}

import { useEffect, useState } from "react";
import axiosClient from "../../api/axiosClient";
import Avatar from "../../components/ui/Avatar";
import Button from "../../components/ui/Button";
import ReviewAction from "../../components/reviews/ReviewAction";

export default function CourseReviews({ course, student, onSaved }) {
  const [page, setPage] = useState(1);
  const [rating, setRating] = useState("");
  const [sort, setSort] = useState("newest");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const key = `${course.id}:${page}:${rating}:${sort}:${attempt}`;
  const reviews = result?.key === key ? result : null;

  useEffect(() => {
    const controller = new AbortController();
    axiosClient.get(`/courses/${course.id}/reviews`, {
      params: { page, ...(rating ? { rating } : {}), sort }, signal: controller.signal,
    }).then(({ data }) => { if (!controller.signal.aborted) setResult({ key, ...data }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ key, error: true }); });
    return () => controller.abort();
  }, [course.id, page, rating, sort, key]);

  return <>
    <h2>Course reviews</h2>
    {course.review_count > 0 ? <div className="details-review-summary">
      <div className="details-review-score">
        <strong>{course.average_rating == null ? "—" : Number(course.average_rating).toFixed(1)}</strong>
        {course.average_rating != null && <span className="details-stars" aria-label={`${course.average_rating} out of 5`}>{"★".repeat(Math.round(course.average_rating))}{"☆".repeat(5 - Math.round(course.average_rating))}</span>}
        <span className="text-muted">{course.review_count} reviews</span>
      </div>
      <div className="details-distribution">
        {course.distribution.map(({ rating: stars, count }) => {
          const percentage = Math.round(count / course.review_count * 100);
          return <div key={stars}><span>{stars} ★</span><progress max={100} value={percentage} aria-label={`${stars} star ratings: ${percentage}%`} /><span>{percentage}% ({count})</span></div>;
        })}
      </div>
    </div> : <div className="details-review-empty"><h3>No reviews yet</h3><p>Student reviews will appear here once they complete the course.</p></div>}
    {student.can_review && <ReviewAction courseId={course.id} title={course.title} student={student} onChanged={onSaved} />}
    {student.enrolled && !student.can_review && <p className="text-muted">Complete this course to leave a review.</p>}
    {course.review_count > 0 && <>
      <h3>Student reviews</h3>
      <div className="details-review-filters">
        <label>Rating <select className="field__control" value={rating} onChange={(event) => { setRating(event.target.value); setPage(1); }}>
          <option value="">All ratings</option>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} stars</option>)}
        </select></label>
        <label>Sort <select className="field__control" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>
          <option value="newest">Most Recent</option><option value="oldest">Oldest</option>
        </select></label>
      </div>
    </>}
    {!reviews && course.review_count > 0 && <p role="status">Loading reviews…</p>}
    {reviews?.error && <div role="alert">Could not load reviews. <Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>Retry</Button></div>}
    {reviews?.reviews?.length === 0 && course.review_count > 0 && <p>No reviews match this rating.</p>}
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

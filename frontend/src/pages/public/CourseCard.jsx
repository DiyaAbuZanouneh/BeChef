import { useState } from "react";
import { Link } from "react-router-dom";
import placeholder from "../../assets/home/category-placeholder.svg";
import Avatar from "../../components/ui/Avatar";

const currency = new Intl.NumberFormat("en", { style: "currency", currency: "USD" });

export default function CourseCard({ course }) {
  const [failed, setFailed] = useState([]);
  const cover = [course.image_url, course.category.image_url].find((url) => url && !failed.includes(url));
  const minutes = Math.ceil(course.duration_seconds / 60);
  const hours = Math.floor(minutes / 60);
  const duration = hours ? `${hours}h ${minutes % 60}m` : `${minutes} min`;

  return (
    <article className="catalog-card">
      <Link to={`/courses/${course.id}`} className="catalog-card__cover" aria-label={`Explore ${course.title}`}>
        <img src={cover || placeholder} alt="" loading="lazy" onError={() => {
          if (cover) setFailed((previous) => [...previous, cover]);
        }} />
      </Link>
      <div className="catalog-card__body">
        <p className="catalog-card__category">{course.category.name}</p>
        <h2 title={course.title}>{course.title}</h2>
        <p className="catalog-card__chef"><Avatar user={course.chef} /><span>{course.chef.name}</span></p>
        <p className="catalog-card__rating">
          <span aria-hidden="true">★</span>
          {course.average_rating === null
            ? "Not rated yet"
            : `${course.average_rating.toFixed(1)} / 5 (${course.review_count} ${course.review_count === 1 ? "review" : "reviews"})`}
        </p>
        <p className="catalog-card__meta">
          <span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m10 9 5 3-5 3z" />
            </svg>
            {course.lessons_count} {course.lessons_count === 1 ? "lesson" : "lessons"}
          </span>
          <span aria-label={`Duration: ${duration}`}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
            {duration}
          </span>
        </p>
        <footer className="catalog-card__footer">
          <p className="catalog-card__price">{course.price === 0 ? "Free" : currency.format(course.price)}</p>
          <Link to={`/courses/${course.id}`} className="btn btn--primary btn--sm catalog-card__action">Explore Course <span aria-hidden="true">→</span></Link>
        </footer>
      </div>
    </article>
  );
}

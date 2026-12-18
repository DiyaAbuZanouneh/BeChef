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
      <p className="catalog-card__category">{course.category.name}</p>
      <h2 title={course.title}>{course.title}</h2>
      <p className="catalog-card__chef"><Avatar user={course.chef} /><span>{course.chef.name}</span></p>
      <p className="catalog-card__rating">
        {course.average_rating === null
          ? "Not rated yet"
          : <><span aria-hidden="true">★ </span>{course.average_rating.toFixed(1)} / 5 ({course.review_count} {course.review_count === 1 ? "review" : "reviews"})</>}
      </p>
      <p className="catalog-card__meta">{course.lessons_count} {course.lessons_count === 1 ? "lesson" : "lessons"} · {duration}</p>
      <p className="catalog-card__price">{course.price === 0 ? "Free" : currency.format(course.price)}</p>
      <Link to={`/courses/${course.id}`} className="btn btn--primary catalog-card__action">Explore Course <span aria-hidden="true">→</span></Link>
    </article>
  );
}

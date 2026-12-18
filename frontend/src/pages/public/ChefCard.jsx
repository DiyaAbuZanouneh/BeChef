import { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Users } from "lucide-react";
import Avatar from "../../components/ui/Avatar";

export default function ChefCard({ chef }) {
  const [failed, setFailed] = useState(false);
  return (
    <Link className="chef-directory-card" to={`/chefs/${chef.id}`} aria-label={`View profile of ${chef.name}`}>
      <div className="chef-directory-card__portrait">
        {chef.avatar_url && !failed
          ? <img src={chef.avatar_url} alt={chef.name} loading="lazy" onError={() => setFailed(true)} />
          : <Avatar user={{ name: chef.name }} size="lg" />}
      </div>
      <div className="chef-directory-card__body">
        <h2>{chef.name}</h2>
        {chef.specialty && <p className="chef-directory-card__specialty">{chef.specialty}</p>}
        <p className="chef-directory-card__rating"><span aria-hidden="true">★</span> {chef.average_rating === null ? "Not rated yet" : `${chef.average_rating.toFixed(1)} (${chef.review_count} ${chef.review_count === 1 ? "review" : "reviews"})`}</p>
        <div className="chef-directory-card__stats">
          <span><BookOpen size={16} strokeWidth={1.8} aria-hidden="true" />{chef.courses_count} {chef.courses_count === 1 ? "course" : "courses"}</span>
          <span><Users size={16} strokeWidth={1.8} aria-hidden="true" />{chef.students_count} {chef.students_count === 1 ? "student" : "students"}</span>
        </div>
        <span className="chef-directory-card__action">View Profile <span aria-hidden="true">→</span></span>
      </div>
    </Link>
  );
}

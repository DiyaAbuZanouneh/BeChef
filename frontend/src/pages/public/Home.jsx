import { Link } from "react-router-dom";
import "../../components/ui/Button.css";

// Placeholder: the real landing page is built in Phase 3 (Course browsing).
export default function Home() {
  return (
    <div className="page stack">
      <h1>Learn to cook with chefs, one lesson at a time.</h1>
      <p className="text-muted">
        Video lessons, recipes, quizzes and badges, all in one place.
      </p>
      <div className="row">
        <Link to="/register" className="btn btn--primary">
          Get started
        </Link>
        <Link to="/login" className="btn btn--secondary">
          Log in
        </Link>
      </div>
    </div>
  );
}

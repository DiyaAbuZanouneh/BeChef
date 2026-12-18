import { Link } from "react-router-dom";
import { ArrowRight, ChefHat, CircleHelp, GraduationCap, Mail, UtensilsCrossed } from "lucide-react";
import "./NotFound.css";

const SUGGESTIONS = [
  { to: "/courses", label: "Courses", text: "Find a lesson to cook along with.", icon: GraduationCap },
  { to: "/chefs", label: "Chefs", text: "Meet the people who teach.", icon: ChefHat },
  { to: "/faq", label: "FAQ", text: "Quick answers to common questions.", icon: CircleHelp },
  { to: "/contact", label: "Contact us", text: "Tell us what you were looking for.", icon: Mail },
];

/** Shown for any address the app does not know. The "0" of 404 is a plate: this page is off the menu. */
export default function NotFound() {
  return (
    <main className="nf">
      <div className="nf__inner">
        <p className="nf__code" aria-hidden="true">
          <span>4</span>
          <span className="nf__plate">
            <UtensilsCrossed className="nf__plate-icon" strokeWidth={1.75} />
          </span>
          <span>4</span>
        </p>

        <h1 className="nf__title">This page is off the menu</h1>
        <p className="nf__text">
          The link may be broken, or the page may have moved. Head back to the kitchen, or pick something below.
        </p>

        <div className="nf__actions">
          <Link className="btn btn--primary" to="/">Back to home</Link>
          <Link className="btn btn--secondary" to="/courses">
            Browse courses <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <ul className="nf__links" aria-label="Pages you might want">
          {SUGGESTIONS.map(({ to, label, text, icon: Icon }) => (
            <li key={to}>
              <Link to={to} className="nf__link">
                <span className="nf__link-icon"><Icon size={18} aria-hidden="true" /></span>
                <span>
                  <strong>{label}</strong>
                  <small>{text}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

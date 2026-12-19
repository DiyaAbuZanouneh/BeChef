import { Link } from "react-router-dom";
import { useAppSelector } from "../app/hooks";
import { selectUser } from "../features/auth/authSelectors";
import { dashboardPath, ROLES } from "../features/auth/roles";
import "../components/ui/Button.css";
import "./PublicFooter.css";

export default function PublicFooter() {
  const user = useAppSelector(selectUser);
  const isStudent = user?.role === ROLES.STUDENT;
  const isChef = user?.role === ROLES.CHEF;

  return (
    <footer className="public-footer">
      <div className="public-footer__inner">
        <div className="public-footer__columns">
          <div className="public-footer__column">
            <Link to="/" className="public-footer__brand">Be<span>Chef</span></Link>
            <p>Discover your passion for cooking and learn from professional chefs.</p>
          </div>

          <nav className="public-footer__column" aria-labelledby="footer-explore">
            <h2 id="footer-explore">Explore</h2>
            <ul>
              <li><Link to="/">Home</Link></li>
              <li><Link to="/courses">Courses</Link></li>
              <li><Link to="/chefs">Our Chefs</Link></li>
              <li><Link to={isStudent ? "/student/analyze" : "/analyze"}>AI Food Analyzer</Link></li>
            </ul>
          </nav>

          <nav className="public-footer__column" aria-labelledby="footer-company">
            <h2 id="footer-company">Company</h2>
            <ul>
              <li><Link to="/about">About Us</Link></li>
              <li><Link to="/faq">FAQ</Link></li>
              {!user && <li><Link to="/register">Become a Chef</Link></li>}
              <li><Link to="/contact">Contact Us</Link></li>
            </ul>
          </nav>

          <div className="public-footer__column">
            {user ? (
              <>
                <h2>{isChef ? "Your Workspace" : isStudent ? "Keep Learning" : "Your Dashboard"}</h2>
                {isStudent && <p>Continue your culinary journey.</p>}
                <Link to={dashboardPath(user.role)} className="btn btn--primary public-footer__action">
                  {isChef ? "My workspace" : isStudent ? "My Learning" : "My dashboard"}
                </Link>
              </>
            ) : (
              <>
                <h2>Get Started</h2>
                <p>Start your culinary journey today.</p>
                <Link to="/register" className="btn btn--primary public-footer__action">Join BeChef</Link>
                <p className="public-footer__login">Already a member? <Link to="/login">Log in</Link></p>
              </>
            )}
          </div>
        </div>

        <div className="public-footer__bottom">
          <p>© {new Date().getFullYear()} BeChef. All rights reserved.</p>
          <p>Made for food lovers.</p>
        </div>
      </div>
    </footer>
  );
}

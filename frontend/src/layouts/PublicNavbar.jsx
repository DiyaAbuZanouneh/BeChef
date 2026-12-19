import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import Avatar from "../components/ui/Avatar";
import NotificationBell from "../components/notifications/NotificationBell";
import Button from "../components/ui/Button";
import { PUBLIC_LINKS } from "../config/navigation";
import { selectUser } from "../features/auth/authSelectors";
import { logout } from "../features/auth/authSlice";
import { dashboardPath, ROLES } from "../features/auth/roles";
import useChefPublicId from "../features/chefCourses/useChefPublicId";
import "./PublicNavbar.css";

export default function PublicNavbar() {
  const user = useAppSelector(selectUser);
  const dispatch = useAppDispatch();
  const location = useLocation();
  const [disclosure, setDisclosure] = useState(null);
  const header = useRef(null);
  const mobileToggle = useRef(null);
  const accountToggle = useRef(null);
  const account = useRef(null);
  const isStudent = user?.role === ROLES.STUDENT;
  const isChef = user?.role === ROLES.CHEF;
  const openMenu = disclosure?.location === location ? disclosure.menu : null;
  const mobileOpen = openMenu === "mobile";
  const accountOpen = (isStudent || isChef) && openMenu === "account";
  const publicId = useChefPublicId(isChef ? user.id : null, accountOpen || mobileOpen);
  const close = () => setDisclosure(null);

  function toggle(menu) {
    setDisclosure(openMenu === menu ? null : { menu, location });
  }

  useEffect(() => {
    if (!mobileOpen && !accountOpen) return;

    function handleOutside(event) {
      const inside = accountOpen
        ? account.current?.contains(event.target) ||
          accountToggle.current?.contains(event.target)
        : header.current?.contains(event.target);
      if (!inside) setDisclosure(null);
    }

    function handleEscape(event) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setDisclosure(null);
      (accountOpen ? accountToggle : mobileToggle).current?.focus();
    }

    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnResize = () => setDisclosure(null);
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    desktop.addEventListener("change", closeOnResize);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
      desktop.removeEventListener("change", closeOnResize);
    };
  }, [mobileOpen, accountOpen]);

  return (
    <header className="public-navbar" ref={header}>
      <div className={`public-navbar__bar${user ? " public-navbar__bar--bell" : ""}`}>
        <Link to="/" className="public-navbar__brand" onClick={close}>
          Be<span>Chef</span>
        </Link>

        <NavLink
          to={isStudent ? "/student/analyze" : "/analyze"}
          className="btn public-navbar__analyzer"
          onClick={close}
        >
          <span aria-hidden="true">✦</span>
          <span className="public-navbar__full-label">AI Food Analyzer</span>
          <span className="public-navbar__short-label">AI Analyzer</span>
        </NavLink>

        {user && (
          <div className="public-navbar__bell">
            <NotificationBell />
          </div>
        )}

        <button
          type="button"
          ref={mobileToggle}
          className="public-navbar__toggle"
          aria-label="Navigation menu"
          aria-expanded={mobileOpen}
          aria-controls="public-navbar-menu"
          onClick={() => toggle("mobile")}
        >
          <span className="public-navbar__hamburger" aria-hidden="true" />
        </button>

        <div
          id="public-navbar-menu"
          className={`public-navbar__menu${mobileOpen ? " public-navbar__menu--open" : ""}`}
        >
          <nav className="public-navbar__links" aria-label="Main navigation">
            {PUBLIC_LINKS.map(({ label, to, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={
                  to === "/"
                    ? "public-navbar__link"
                    : "public-navbar__link public-navbar__link--muted"
                }
                onClick={close}
              >
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="public-navbar__actions">
            {user ? (
              <Link
                to={dashboardPath(user.role)}
                className="btn btn--primary public-navbar__dashboard"
                onClick={close}
              >
                {isChef ? "My workspace" : isStudent ? "My Learning" : "My dashboard"}
              </Link>
            ) : (
              <>
                <NavLink
                  to="/login"
                  className="public-navbar__link"
                  onClick={close}
                >
                  Log in
                </NavLink>
                <NavLink
                  to="/register"
                  className="btn btn--primary"
                  onClick={close}
                >
                  Sign up
                </NavLink>
              </>
            )}
            {(isStudent || isChef) && (
              <>
                <button
                  type="button"
                  ref={accountToggle}
                  className="public-navbar__account-toggle"
                  aria-label={`Account menu for ${user.name}`}
                  aria-expanded={accountOpen}
                  aria-controls="public-navbar-account"
                  onClick={() => toggle("account")}
                >
                  <Avatar user={user} />
                  <span className="public-navbar__chevron" aria-hidden="true" />
                </button>
                <div
                  ref={account}
                  id="public-navbar-account"
                  className={`public-navbar__account${accountOpen ? " public-navbar__account--open" : ""}`}
                >
                  <div className="public-navbar__identity">
                    <Avatar user={user} />
                    <div>
                      <strong>{user.name}</strong>
                      <p>{isChef ? "Chef Account" : "Student Account"}</p>
                    </div>
                  </div>
                  <nav
                    className="public-navbar__account-links"
                    aria-label="Account navigation"
                  >
                    <Link
                      to={dashboardPath(user.role)}
                      className="public-navbar__desktop-account-link"
                      onClick={close}
                    >
                      {isChef ? "Overview" : "Dashboard"}
                    </Link>
                    <Link
                      to={isChef ? "/chef/courses" : "/student/courses"}
                      className="public-navbar__desktop-account-link public-navbar__link--muted"
                      onClick={close}
                    >
                      My Courses
                    </Link>
                    <Link
                      to={isChef ? "/chef/profile" : "/student/profile"}
                      className="public-navbar__link--muted"
                      onClick={close}
                    >
                      My Profile
                    </Link>
                    {isChef && publicId && (
                      <Link to={`/chefs/${publicId}`} onClick={close}>
                        View public profile
                      </Link>
                    )}
                  </nav>
                  <Button
                    variant="ghost"
                    className="public-navbar__logout"
                    onClick={() => {
                      close();
                      dispatch(logout());
                    }}
                  >
                    Log out
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

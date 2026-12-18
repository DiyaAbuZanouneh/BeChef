import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import Avatar from "../components/ui/Avatar";
import Button from "../components/ui/Button";
import NotificationBell from "../components/notifications/NotificationBell";
import { SIDEBAR_LINKS } from "../config/navigation";
import { selectUser } from "../features/auth/authSelectors";
import { logout } from "../features/auth/authSlice";
import "./DashboardLayout.css";

/** Shell for /admin, /chef and /student. Pages render inside <Outlet />. Sidebar links come from config/navigation.js. */
export default function DashboardLayout() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const [menuOpen, setMenuOpen] = useState(false);
  const links = SIDEBAR_LINKS[user?.role] ?? [];
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="dash">
      <aside
        className={`dash__sidebar${menuOpen ? " dash__sidebar--open" : ""}`}
        aria-label="Main navigation"
      >
        <Link to="/" className="dash__brand">
          BeChef
        </Link>
        <nav className="dash__nav">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className="dash__link"
              onClick={closeMenu}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      {menuOpen && <div className="dash__backdrop" onClick={closeMenu} />}

      <div className="dash__main">
        <header className="dash__topbar">
          <button
            type="button"
            className="dash__menu"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
          >
            ☰
          </button>
          <span className="dash__spacer" />
          <NotificationBell />
          <div className="dash__user">
            <Avatar user={user} />
            <span className="dash__user-name">{user?.name}</span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => dispatch(logout())}
          >
            Log out
          </Button>
        </header>
        <div className="dash__content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

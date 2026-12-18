import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { ChefHat, LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import NotificationBell from "../components/notifications/NotificationBell";
import Avatar from "../components/ui/Avatar";
import Button from "../components/ui/Button";
import { selectUser } from "../features/auth/authSelectors";
import { logout } from "../features/auth/authSlice";
// Same sidebar and top bar styles as the chef shell, repainted orange in BrandShell.css.
import "./ChefLayout.css";
import "./BrandShell.css";

function readCollapsed(key) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false; // storage blocked: start expanded
  }
}

/**
 * Orange collapsible shell shared by /student and /admin. Pages render inside <Outlet />.
 * Sidebar: navGroups only. Account (notifications, profile, log out) lives in the top bar.
 * Props: rootPath ("/student"), navGroups, accountPages (reachable from the top bar, kept for the breadcrumb),
 * collapsedKey (localStorage key), menuId (unique per shell), roleLabel (for screen readers).
 */
export default function BrandShell({ rootPath, navGroups, accountPages, collapsedKey, menuId, roleLabel }) {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(() => readCollapsed(collapsedKey));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = () => setDrawerOpen(false);
  const pages = useMemo(
    () => Object.fromEntries([...navGroups.flatMap((group) => group.links), ...accountPages].map((link) => [link.to, link])),
    [navGroups, accountPages],
  );
  // Breadcrumb for the current route: one level, the page itself.
  const { label: pageLabel, icon: PageIcon } = pages[pathname.replace(/\/+$/, "")] ?? pages[rootPath];

  useEffect(() => {
    try {
      localStorage.setItem(collapsedKey, collapsed ? "1" : "0");
    } catch {
      // storage blocked: the choice just won't be remembered
    }
  }, [collapsed, collapsedKey]);

  // Mobile drawer: close on Escape and stop the page behind it from scrolling.
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  const handleLogout = () => dispatch(logout());

  return (
    <div className={`chef-shell chef-shell--brand${collapsed ? " chef-shell--collapsed" : ""}`}>
      <aside id={menuId} className={`chef-side${drawerOpen ? " chef-side--open" : ""}`} aria-label="Main navigation">
        <div className="chef-side__head">
          <Link to="/" className="chef-brand" onClick={closeDrawer} aria-label="BeChef home">
            <span className="chef-brand__mark"><ChefHat size={20} aria-hidden="true" /></span>
            <span className="chef-brand__name">Be<span className="chef-brand__accent">Chef</span></span>
          </Link>
          <button type="button" className="chef-icon-btn chef-side__close" onClick={closeDrawer} aria-label="Close menu">
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <nav className="chef-side__nav">
          {navGroups.map((group) => (
            <div key={group.label} className="chef-side__group">
              <p className="chef-side__label">{group.label}</p>
              {group.links.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className="chef-side__link" data-tip={label} onClick={closeDrawer}>
                  <Icon size={20} aria-hidden="true" />
                  <span className="chef-side__text">{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="chef-side__foot">
          <button
            type="button"
            className="chef-side__action chef-side__collapse"
            onClick={() => setCollapsed(!collapsed)}
            aria-expanded={!collapsed}
            data-tip={collapsed ? "Expand sidebar" : undefined}
          >
            {collapsed ? <PanelLeftOpen size={20} aria-hidden="true" /> : <PanelLeftClose size={20} aria-hidden="true" />}
            <span className="chef-side__text">Collapse sidebar</span>
          </button>
        </div>
      </aside>
      <div className={`chef-scrim${drawerOpen ? " chef-scrim--open" : ""}`} onClick={closeDrawer} aria-hidden="true" />

      <div className="chef-main">
        <header className="chef-top">
          <button
            type="button"
            className="chef-icon-btn chef-top__menu"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            aria-expanded={drawerOpen}
            aria-controls={menuId}
          >
            <Menu size={22} aria-hidden="true" />
          </button>
          <nav className="chef-crumbs" aria-label="Breadcrumb">
            <ol>
              <li className="chef-crumbs__item">
                <span className="chef-crumbs__current" aria-current="page">
                  <PageIcon size={16} aria-hidden="true" />
                  <span>{pageLabel}</span>
                </span>
              </li>
            </ol>
          </nav>
          <NotificationBell />
          <NavLink to={`${rootPath}/profile`} className="chef-chip" aria-label={`${user?.name ?? roleLabel}, view your profile`}>
            <Avatar user={user} />
            <span className="chef-chip__text">
              <span className="chef-chip__name">{user?.name}</span>
              <span className="chef-chip__hint">View profile</span>
            </span>
          </NavLink>
          <Button size="sm" variant="secondary" className="brand-top__logout" onClick={handleLogout} aria-label="Log out">
            <LogOut size={16} aria-hidden="true" />
            <span className="brand-top__logout-text">Log out</span>
          </Button>
        </header>
        <div className="chef-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Award, Bell, BookOpen, Camera, ChefHat, History, LayoutDashboard, LogOut, Menu, PanelLeftClose, PanelLeftOpen, UserRound, X } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import NotificationBell from "../components/notifications/NotificationBell";
import Avatar from "../components/ui/Avatar";
import Button from "../components/ui/Button";
import { selectUser } from "../features/auth/authSelectors";
import { logout } from "../features/auth/authSlice";
// The student shell uses the same sidebar and top bar styles as the chef shell.
import "./ChefLayout.css";
import "./StudentLayout.css";

const COLLAPSED_KEY = "student-sidebar-collapsed";

const NAV_GROUPS = [
  {
    label: "Learning",
    links: [
      { to: "/student", label: "Dashboard", icon: LayoutDashboard, end: true },
      { to: "/student/courses", label: "My courses", icon: BookOpen },
      { to: "/student/badges", label: "My badges", icon: Award },
    ],
  },
  {
    label: "AI Food Analyzer",
    links: [
      { to: "/student/analyze", label: "Analyze food", icon: Camera },
      { to: "/student/history", label: "Analysis history", icon: History },
    ],
  },
  {
    label: "Account",
    links: [
      { to: "/student/notifications", label: "Notifications", icon: Bell },
      { to: "/student/profile", label: "My profile", icon: UserRound },
    ],
  },
];

const PAGES = Object.fromEntries(NAV_GROUPS.flatMap((group) => group.links).map((link) => [link.to, link]));

// Breadcrumb for the current route: one level, the page itself.
const pageFor = (pathname) => PAGES[pathname.replace(/\/+$/, "")] ?? PAGES["/student"];

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === "1";
  } catch {
    return false; // storage blocked: start expanded
  }
}

/** Shell for /student. Pages render inside <Outlet />. */
export default function StudentLayout() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = () => setDrawerOpen(false);
  const { label: pageLabel, icon: PageIcon } = pageFor(pathname);

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSED_KEY, collapsed ? "1" : "0");
    } catch {
      // storage blocked: the choice just won't be remembered
    }
  }, [collapsed]);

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
    <div className={`chef-shell chef-shell--student${collapsed ? " chef-shell--collapsed" : ""}`}>
      <aside id="student-sidebar" className={`chef-side${drawerOpen ? " chef-side--open" : ""}`} aria-label="Main navigation">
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
          {NAV_GROUPS.map((group) => (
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
          <button type="button" className="chef-side__action chef-side__logout" onClick={handleLogout} data-tip="Log out">
            <LogOut size={20} aria-hidden="true" />
            <span className="chef-side__text">Log out</span>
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
            aria-controls="student-sidebar"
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
          <NavLink to="/student/profile" className="chef-chip" aria-label={`${user?.name ?? "Student"}, view your profile`}>
            <Avatar user={user} />
            <span className="chef-chip__text">
              <span className="chef-chip__name">{user?.name}</span>
              <span className="chef-chip__hint">View profile</span>
            </span>
          </NavLink>
          <Button size="sm" variant="secondary" onClick={handleLogout}>
            <LogOut size={16} aria-hidden="true" />
            Log out
          </Button>
        </header>
        <div className="chef-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

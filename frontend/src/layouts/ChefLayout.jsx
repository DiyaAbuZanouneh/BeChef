import { Fragment, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { BookOpen, Bell, ChefHat, ChevronRight, LayoutDashboard, ListVideo, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Pencil, Plus, UserRound, UtensilsCrossed, X } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import NotificationBell from "../components/notifications/NotificationBell";
import Avatar from "../components/ui/Avatar";
import Button from "../components/ui/Button";
import { selectUser } from "../features/auth/authSelectors";
import { logout } from "../features/auth/authSlice";
import "./ChefLayout.css";

const COLLAPSED_KEY = "chef-sidebar-collapsed";

// Only pages that exist. Lessons and Recipes belong to one course, so they appear under "My courses"
// while a course is open (subLinks gets that course's id). Analytics and Reviews have no page yet.
const NAV_GROUPS = [
  {
    label: "Workspace",
    links: [
      { to: "/chef", label: "Overview", icon: LayoutDashboard, end: true },
      {
        to: "/chef/courses",
        label: "My courses",
        icon: BookOpen,
        subLinks: (courseId) => [
          { to: `/chef/courses/${courseId}/lessons`, label: "Lessons", icon: ListVideo },
          { to: `/chef/courses/${courseId}/recipes`, label: "Recipes", icon: UtensilsCrossed },
        ],
      },
    ],
  },
  {
    label: "Account",
    links: [
      { to: "/chef/notifications", label: "Notifications", icon: Bell },
      { to: "/chef/profile", label: "My profile", icon: UserRound },
    ],
  },
];

const CRUMB_DASHBOARD = { label: "Overview", icon: LayoutDashboard, to: "/chef" };
const CRUMB_COURSES = { label: "My courses", icon: BookOpen, to: "/chef/courses" };

// Breadcrumb trail for the current route. The last item is the current page (no link).
// Nested course pages sit under "My courses"; the page itself already shows the course title.
function breadcrumbsFor(pathname) {
  const parts = pathname.replace(/\/+$/, "").split("/").filter(Boolean); // ["chef", "courses", "12", "lessons"]
  const section = parts[1];
  const last = parts[parts.length - 1];

  if (section === "notifications") return [{ label: "Notifications", icon: Bell }];
  if (section === "profile") return [{ label: "My profile", icon: UserRound }];
  if (section !== "courses") return [{ ...CRUMB_DASHBOARD, to: undefined }];
  if (parts.length === 2) return [{ ...CRUMB_COURSES, to: undefined }];

  const pages = {
    new: { label: "New course", icon: Plus },
    edit: { label: "Edit course", icon: Pencil },
    lessons: { label: "Lessons", icon: ListVideo },
    recipes: { label: "Recipes", icon: UtensilsCrossed },
  };
  return pages[last] ? [CRUMB_COURSES, pages[last]] : [CRUMB_COURSES];
}

// The course the chef is working in, taken from /chef/courses/12/lessons. Not set on /chef/courses/new.
const courseIdFrom = (pathname) => pathname.match(/^\/chef\/courses\/(\d+)(\/|$)/)?.[1];

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === "1";
  } catch {
    return false; // storage blocked: start expanded
  }
}

/** Shell for /chef. Pages render inside <Outlet />. Admin and student keep DashboardLayout. */
export default function ChefLayout() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = () => setDrawerOpen(false);
  const crumbs = breadcrumbsFor(pathname);
  const courseId = courseIdFrom(pathname);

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
    <div className={`chef-shell${collapsed ? " chef-shell--collapsed" : ""}`}>
      <aside
        id="chef-sidebar"
        className={`chef-side${drawerOpen ? " chef-side--open" : ""}`}
        aria-label="Main navigation"
      >
        <div className="chef-side__head">
          <Link to="/" className="chef-brand" onClick={closeDrawer} aria-label="BeChef home">
            <span className="chef-brand__mark"><ChefHat size={20} aria-hidden="true" /></span>
            <span className="chef-brand__name">BeChef</span>
          </Link>
          <button type="button" className="chef-icon-btn chef-side__close" onClick={closeDrawer} aria-label="Close menu">
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <nav className="chef-side__nav">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="chef-side__group">
              <p className="chef-side__label">{group.label}</p>
              {group.links.map(({ to, label, icon: Icon, end, subLinks }) => (
                <Fragment key={to}>
                  <NavLink to={to} end={end} className="chef-side__link" data-tip={label} onClick={closeDrawer}>
                    <Icon size={20} aria-hidden="true" />
                    <span className="chef-side__text">{label}</span>
                  </NavLink>
                  {subLinks && courseId && (
                    <div className="chef-side__sub">
                      {subLinks(courseId).map(({ to: subTo, label: subLabel, icon: SubIcon }) => (
                        <NavLink key={subTo} to={subTo} className="chef-side__link chef-side__link--sub" data-tip={subLabel} onClick={closeDrawer}>
                          <SubIcon size={18} aria-hidden="true" />
                          <span className="chef-side__text">{subLabel}</span>
                        </NavLink>
                      ))}
                    </div>
                  )}
                </Fragment>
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
            aria-controls="chef-sidebar"
          >
            <Menu size={22} aria-hidden="true" />
          </button>
          <nav className="chef-crumbs" aria-label="Breadcrumb">
            <ol>
              {crumbs.map(({ label, icon: Icon, to }, index) => (
                <li key={label} className="chef-crumbs__item">
                  {index > 0 && <ChevronRight className="chef-crumbs__sep" size={14} aria-hidden="true" />}
                  {to ? (
                    <Link to={to} className="chef-crumbs__link" aria-label={label}>
                      <Icon size={16} aria-hidden="true" />
                      <span className="chef-crumbs__label">{label}</span>
                    </Link>
                  ) : (
                    <span className="chef-crumbs__current" aria-current="page">
                      <Icon size={16} aria-hidden="true" />
                      <span>{label}</span>
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
          <NotificationBell />
          <NavLink to="/chef/profile" className="chef-chip" aria-label={`${user?.name ?? "Chef"}, view your profile`}>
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

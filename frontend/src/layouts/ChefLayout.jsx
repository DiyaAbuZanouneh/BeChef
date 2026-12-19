import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { BookOpen, ChevronDown, ChevronRight, ExternalLink, LayoutDashboard, ListVideo, LogOut, Pencil, Plus, UserRound, UtensilsCrossed } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import Avatar from "../components/ui/Avatar";
import NotificationBell from "../components/notifications/NotificationBell";
import { selectUser } from "../features/auth/authSelectors";
import { logout } from "../features/auth/authSlice";
import { chefCoursesService } from "../features/chefCourses/chefCoursesService";
import useChefPublicId from "../features/chefCourses/useChefPublicId";
import PublicFooter from "./PublicFooter";
import "./ChefWorkspace.css";

const coursePages = [
  { path: "edit", label: "Edit course", icon: Pencil },
  { path: "lessons", label: "Lessons", icon: ListVideo },
  { path: "recipes", label: "Recipes", icon: UtensilsCrossed },
];

function breadcrumbsFor(pathname, courseTitle) {
  const [, section, id, page] = pathname.split("/").filter(Boolean);
  if (section === "profile") return [{ label: "My profile" }];
  if (section === "notifications") return [{ label: "Notifications" }];
  if (section !== "courses") return [{ label: "Overview" }];
  if (!id) return [{ label: "My courses" }];

  const crumbs = [{ label: "My courses", to: "/chef/courses" }];
  if (id === "new") return [...crumbs, { label: "Create course" }];
  if (courseTitle) crumbs.push({ label: courseTitle });
  const current = coursePages.find((item) => item.path === page);
  if (current) crumbs.push({ label: current.label });
  return crumbs;
}

export default function ChefLayout() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const location = useLocation();
  const { pathname } = location;
  const [disclosure, setDisclosure] = useState(null);
  const [course, setCourse] = useState(null);
  const courseToggle = useRef(null);
  const accountToggle = useRef(null);
  const openMenu = disclosure?.location === location ? disclosure.menu : null;
  const courseId = pathname.match(/^\/chef\/courses\/(\d+)(\/|$)/)?.[1];
  const courseTitle = course?.id === courseId ? course?.title : "";
  const publicId = useChefPublicId(user?.id, openMenu === "account");
  const crumbs = breadcrumbsFor(pathname, courseTitle);
  const close = () => setDisclosure(null);

  function toggle(menu) {
    setDisclosure(openMenu === menu ? null : { menu, location });
  }

  useEffect(() => {
    if (!courseId) return;
    let active = true;
    chefCoursesService.get(courseId)
      .then((data) => {
        if (active) setCourse({ id: courseId, title: data.title });
      })
      .catch(() => {});
    return () => { active = false; };
  }, [courseId]);

  useEffect(() => {
    if (!openMenu) return;
    function onPointer(event) {
      const root = openMenu === "courses" ? courseToggle.current : accountToggle.current;
      if (!root?.parentElement.contains(event.target)) setDisclosure(null);
    }
    function onKey(event) {
      if (event.key !== "Escape") return;
      setDisclosure(null);
      (openMenu === "courses" ? courseToggle : accountToggle).current?.focus();
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [openMenu]);

  return (
    <div className="chef-workspace-shell">
      <header className="chef-workspace-top">
        <div className="chef-workspace-top__inner">
          <Link to="/" className="chef-workspace-brand" onClick={close}>Be<span>Chef</span></Link>
          <nav className="chef-workspace-nav" aria-label="Chef navigation">
            <NavLink to="/chef" end className="chef-workspace-nav__link" onClick={close}>
              <LayoutDashboard size={18} aria-hidden="true" /> Overview
            </NavLink>
            <div className="chef-workspace-dropdown">
              <button
                type="button"
                ref={courseToggle}
                className={`chef-workspace-nav__link${pathname.startsWith("/chef/courses") ? " active" : ""}`}
                aria-expanded={openMenu === "courses"}
                aria-controls="chef-workspace-courses-menu"
                onClick={() => toggle("courses")}
              >
                <BookOpen size={18} aria-hidden="true" /> My courses
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              {openMenu === "courses" && (
                <div className="chef-workspace-dropdown__panel" id="chef-workspace-courses-menu">
                  <NavLink to="/chef/courses" end onClick={close}><BookOpen size={17} /> All courses</NavLink>
                  <NavLink to="/chef/courses/new" onClick={close}><Plus size={17} /> Create course</NavLink>
                  {courseId && (
                    <>
                      <p className="chef-workspace-dropdown__label">{courseTitle || "Current course"}</p>
                      {coursePages.map(({ path, label, icon: Icon }) => (
                        <NavLink key={path} to={`/chef/courses/${courseId}/${path}`} onClick={close}>
                          <Icon size={17} aria-hidden="true" /> {label}
                        </NavLink>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          </nav>
          <div className="chef-workspace-top__actions">
            <NotificationBell />
            <div className="chef-workspace-dropdown">
              <button
                type="button"
                className="chef-workspace-chip"
                ref={accountToggle}
                aria-label={`Account menu for ${user?.name ?? "Chef"}`}
                aria-expanded={openMenu === "account"}
                aria-controls="chef-workspace-account-menu"
                onClick={() => toggle("account")}
              >
                <Avatar user={user} />
                <span className="chef-workspace-chip__text">
                  <strong>{user?.name}</strong><small>Chef</small>
                </span>
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              {openMenu === "account" && (
                <div className="chef-workspace-dropdown__panel chef-workspace-dropdown__panel--account" id="chef-workspace-account-menu">
                  <NavLink to="/chef/profile" onClick={close}><UserRound size={17} /> My profile</NavLink>
                  {publicId && <Link to={`/chefs/${publicId}`} onClick={close}><ExternalLink size={17} /> View public profile</Link>}
                  <Link to="/" onClick={close}><ExternalLink size={17} /> Visit website</Link>
                  <button type="button" className="chef-workspace-dropdown__logout" onClick={() => { close(); dispatch(logout()); }}>
                    <LogOut size={17} aria-hidden="true" /> Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
      <div className="chef-workspace-content">
        <nav className="chef-workspace-crumbs" aria-label="Breadcrumb">
          <ol>
            {crumbs.map(({ label, to }, index) => (
              <li key={index}>
                {index > 0 && <ChevronRight size={14} aria-hidden="true" />}
                {to ? <Link to={to}>{label}</Link> : <span aria-current={index === crumbs.length - 1 ? "page" : undefined}>{label}</span>}
              </li>
            ))}
          </ol>
        </nav>
        <Outlet />
      </div>
      <PublicFooter />
    </div>
  );
}

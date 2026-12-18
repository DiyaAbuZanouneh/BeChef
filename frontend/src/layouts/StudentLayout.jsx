import { Award, Bell, BookOpen, Camera, History, LayoutDashboard, UserRound } from "lucide-react";
import BrandShell from "./BrandShell";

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
];

// Reached from the top bar (bell, profile chip), not the sidebar, but they still need a breadcrumb.
const ACCOUNT_PAGES = [
  { to: "/student/notifications", label: "Notifications", icon: Bell },
  { to: "/student/profile", label: "My profile", icon: UserRound },
];

/** Shell for /student. */
export default function StudentLayout() {
  return (
    <BrandShell
      rootPath="/student"
      navGroups={NAV_GROUPS}
      accountPages={ACCOUNT_PAGES}
      collapsedKey="student-sidebar-collapsed"
      menuId="student-sidebar"
      roleLabel="Student"
    />
  );
}

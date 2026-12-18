import { Award, Bell, BookOpen, ChefHat, FolderTree, LayoutDashboard, MessageSquare, Star, UserRound, Users } from "lucide-react";
import BrandShell from "./BrandShell";

const NAV_GROUPS = [
  {
    label: "Overview",
    links: [{ to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true }],
  },
  {
    label: "People",
    links: [
      { to: "/admin/chefs", label: "Chef requests", icon: ChefHat },
      { to: "/admin/users", label: "Users", icon: Users },
    ],
  },
  {
    label: "Content",
    links: [
      { to: "/admin/courses", label: "Courses", icon: BookOpen },
      { to: "/admin/categories", label: "Categories", icon: FolderTree },
      { to: "/admin/badges", label: "Badges", icon: Award },
    ],
  },
  {
    label: "Community",
    links: [
      { to: "/admin/messages", label: "Messages", icon: MessageSquare },
      { to: "/admin/reviews", label: "Reviews", icon: Star },
    ],
  },
];

// Reached from the top bar (bell, profile chip), not the sidebar, but they still need a breadcrumb.
const ACCOUNT_PAGES = [
  { to: "/admin/notifications", label: "Notifications", icon: Bell },
  { to: "/admin/profile", label: "My profile", icon: UserRound },
];

/** Shell for /admin: the same orange, collapsible shell as the student area. */
export default function AdminLayout() {
  return (
    <BrandShell
      rootPath="/admin"
      navGroups={NAV_GROUPS}
      accountPages={ACCOUNT_PAGES}
      collapsedKey="admin-sidebar-collapsed"
      menuId="admin-sidebar"
      roleLabel="Admin"
    />
  );
}

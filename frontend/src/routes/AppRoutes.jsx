import { Route, Routes } from "react-router-dom";
import { ROLES } from "../features/auth/roles";
import DashboardLayout from "../layouts/DashboardLayout";
import PublicLayout from "../layouts/PublicLayout";
import ProtectedRoute from "./ProtectedRoute";
import ComingSoon from "../pages/ComingSoon";
import Contact from "../pages/public/Contact";
import Home from "../pages/public/Home";
import Login from "../pages/public/Login";
import NotFound from "../pages/public/NotFound";
import Register from "../pages/public/Register";
import UiDemo from "../pages/public/UiDemo";
import AdminDashboard from "../pages/admin/AdminDashboard";
import AdminMessages from "../pages/admin/AdminMessages";
import AdminReviews from "../pages/admin/AdminReviews";
import ChefDashboard from "../pages/chef/ChefDashboard";
import MyCourses from "../pages/chef/MyCourses";
import CreateCourse from "../pages/chef/CreateCourse";
import StudentDashboard from "../pages/student/StudentDashboard";
import CourseLessons from "../pages/chef/CourseLessons";

/**
 * Later phases add their pages as children of the role groups below, e.g.
 *   <Route path="users" element={<UsersPage />} />   (inside the /admin group, before the "*" route)
 */
export default function AppRoutes() {
  return (
    <Routes>
      {/* Public pages: navbar + footer */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/courses" element={<ComingSoon />} />
        <Route path="/chefs" element={<ComingSoon />} />
        <Route path="/about" element={<ComingSoon />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/analyze" element={<ComingSoon />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/ui-demo" element={<UiDemo />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Role areas: sidebar + top bar */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]} />}>
        <Route path="/admin" element={<DashboardLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="messages" element={<AdminMessages />} />
          <Route path="reviews" element={<AdminReviews />} />
          <Route path="*" element={<ComingSoon />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute allowedRoles={[ROLES.CHEF]} />}>
        <Route path="/chef" element={<DashboardLayout />}>
          <Route path="courses/:courseId/lessons" element={<CourseLessons />} />
          <Route index element={<ChefDashboard />} />
          <Route path="courses" element={<MyCourses />} />
          <Route path="courses/new" element={<CreateCourse />} />
          <Route path="courses/:courseId/edit" element={<CreateCourse />} />
          <Route path="*" element={<ComingSoon />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute allowedRoles={[ROLES.STUDENT]} />}>
        <Route path="/student" element={<DashboardLayout />}>
          <Route index element={<StudentDashboard />} />
          <Route path="courses" element={<ComingSoon />} />
          <Route path="profile" element={<ComingSoon />} />
          <Route path="analyze" element={<ComingSoon />} />
          <Route path="*" element={<ComingSoon />} />
        </Route>
      </Route>
    </Routes>
  );
}

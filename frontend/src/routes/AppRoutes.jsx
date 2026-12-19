import { Route, Routes } from 'react-router-dom'
import DocumentTitle from './DocumentTitle'
import { ROLES } from '../features/auth/roles'
import ChefLayout from '../layouts/ChefLayout'
import AdminLayout from '../layouts/AdminLayout'
import PublicLayout from '../layouts/PublicLayout'
import StudentLayout from '../layouts/StudentLayout'
import ProtectedRoute from './ProtectedRoute'
import ComingSoon from '../pages/ComingSoon'

// Public pages
import About from "../pages/public/About";
import Faq from "../pages/public/Faq";
import Contact from '../pages/public/Contact'
import AnalyzerIntroduction from '../pages/public/AnalyzerIntroduction'
import StudentFoodAnalyzer from '../pages/student/StudentFoodAnalyzer'
import StudentAnalysisHistory from '../pages/student/StudentAnalysisHistory'
import CourseDetails from '../pages/public/CourseDetails'
import Courses from '../pages/public/Courses'
import PublicChefProfile from '../pages/public/ChefProfile'
import Chefs from '../pages/public/Chefs'
import Home from '../pages/public/Home'
import AdminLogin from '../pages/public/AdminLogin'
import ForgotPassword from '../pages/public/ForgotPassword'
import Login from '../pages/public/Login'
import NotFound from '../pages/public/NotFound'
import Register from '../pages/public/Register'
import UiDemo from '../pages/public/UiDemo'

// Admin pages
import AdminDashboard from '../pages/admin/AdminDashboard'
import AdminMessages from '../pages/admin/AdminMessages'
import AdminReviews from '../pages/admin/AdminReviews'
import UsersPage from '../features/admin/users/UsersPage'
import ChefApprovalsPage from '../features/admin/chefs/ChefApprovalsPage'
import BadgesPage from '../features/admin/badges/BadgesPage'
import CategoriesPage from '../features/admin/categories/CategoriesPage'
import CoursesPage from '../features/admin/courses/CoursesPage'

// Chef pages
import NotificationsPage from '../features/notifications/NotificationsPage'
import ChefDashboard from '../pages/chef/ChefDashboard'
import MyCourses from '../pages/chef/MyCourses'
import CreateCourse from '../pages/chef/CreateCourse'
import CourseLessons from '../pages/chef/CourseLessons'
import CourseRecipes from '../pages/chef/CourseRecipes'

// Student pages
import StudentDashboard from '../pages/student/StudentDashboard'
import CoursePlayer from '../pages/student/CoursePlayer'
import StudentCourses from '../pages/student/StudentCourses'
import MyBadges from '../pages/student/MyBadges'

// Profile of the signed-in user, shared by all three roles
import MyProfile from '../pages/profile/MyProfile'

export default function AppRoutes() {
  return (
    <>
    <DocumentTitle />
    <Routes>
      {/* Public pages */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/courses" element={<Courses />} />
        <Route path="/courses/:id" element={<CourseDetails />} />
        <Route path="/chefs" element={<Chefs />} />
        <Route path="/chefs/:id" element={<PublicChefProfile />} />
        <Route path="/about" element={<About />} />
        <Route path="/faq" element={<Faq />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/analyze" element={<AnalyzerIntroduction />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/ui-demo" element={<UiDemo />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Admin pages */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]} />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="chefs" element={<ChefApprovalsPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="courses" element={<CoursesPage />} />
          <Route path="messages" element={<AdminMessages />} />
          <Route path="reviews" element={<AdminReviews />} />
          <Route path="badges" element={<BadgesPage />} />
          <Route path="profile" element={<MyProfile />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="*" element={<ComingSoon />} />
        </Route>
      </Route>

      {/* Chef pages */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.CHEF]} />}>
        <Route path="/chef" element={<ChefLayout />}>
          <Route index element={<ChefDashboard />} />
          <Route path="courses" element={<MyCourses />} />
          <Route path="courses/new" element={<CreateCourse />} />
          <Route path="courses/:courseId/edit" element={<CreateCourse />} />
          <Route path="courses/:courseId/lessons" element={<CourseLessons />} />
          <Route path="courses/:courseId/recipes" element={<CourseRecipes />} />
          <Route path="profile" element={<MyProfile />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="*" element={<ComingSoon />} />
        </Route>
      </Route>

      {/* Student pages */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.STUDENT]} />}>
        <Route path="/courses/:id/learn" element={<CoursePlayer />} />
        <Route path="/student" element={<StudentLayout />}>
          <Route index element={<StudentDashboard />} />
          <Route path="courses" element={<StudentCourses />} />
          <Route path="badges" element={<MyBadges />} />
          <Route path="profile" element={<MyProfile />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="analyze" element={<StudentFoodAnalyzer />} />
          <Route path="history/:reportId?" element={<StudentAnalysisHistory />} />
          <Route path="*" element={<ComingSoon />} />
        </Route>
      </Route>
    </Routes>
    </>
  )
}

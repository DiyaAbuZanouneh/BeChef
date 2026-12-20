import { lazy, Suspense } from 'react'
import Loader from '../components/ui/Loader'
import { Route, Routes } from 'react-router-dom'
import DocumentTitle from './DocumentTitle'
import { ROLES } from '../features/auth/roles'
import ChefLayout from '../layouts/ChefLayout'
import AdminLayout from '../layouts/AdminLayout'
import PublicLayout from '../layouts/PublicLayout'
import StudentLayout from '../layouts/StudentLayout'
import ProtectedRoute from './ProtectedRoute'
import ComingSoon from '../pages/ComingSoon'
import Home from '../pages/public/Home'
import NotFound from '../pages/public/NotFound'

// Public pages
const About = lazy(() => import('../pages/public/About'))
const Faq = lazy(() => import('../pages/public/Faq'))
const Contact = lazy(() => import('../pages/public/Contact'))
const AnalyzerIntroduction = lazy(() => import('../pages/public/AnalyzerIntroduction'))
const StudentFoodAnalyzer = lazy(() => import('../pages/student/StudentFoodAnalyzer'))
const StudentAnalysisHistory = lazy(() => import('../pages/student/StudentAnalysisHistory'))
const CourseDetails = lazy(() => import('../pages/public/CourseDetails'))
const Courses = lazy(() => import('../pages/public/Courses'))
const PublicChefProfile = lazy(() => import('../pages/public/ChefProfile'))
const Chefs = lazy(() => import('../pages/public/Chefs'))
const AdminLogin = lazy(() => import('../pages/public/AdminLogin'))
const ForgotPassword = lazy(() => import('../pages/public/ForgotPassword'))
const Login = lazy(() => import('../pages/public/Login'))
const Register = lazy(() => import('../pages/public/Register'))
const UiDemo = lazy(() => import('../pages/public/UiDemo'))

// Admin pages
const AdminDashboard = lazy(() => import('../pages/admin/AdminDashboard'))
const AdminMessages = lazy(() => import('../pages/admin/AdminMessages'))
const AdminReviews = lazy(() => import('../pages/admin/AdminReviews'))
const UsersPage = lazy(() => import('../features/admin/users/UsersPage'))
const ChefApprovalsPage = lazy(() => import('../features/admin/chefs/ChefApprovalsPage'))
const BadgesPage = lazy(() => import('../features/admin/badges/BadgesPage'))
const CategoriesPage = lazy(() => import('../features/admin/categories/CategoriesPage'))
const CoursesPage = lazy(() => import('../features/admin/courses/CoursesPage'))

// Chef pages
const NotificationsPage = lazy(() => import('../features/notifications/NotificationsPage'))
const ChefDashboard = lazy(() => import('../pages/chef/ChefDashboard'))
const MyCourses = lazy(() => import('../pages/chef/MyCourses'))
const CreateCourse = lazy(() => import('../pages/chef/CreateCourse'))
const CourseLessons = lazy(() => import('../pages/chef/CourseLessons'))
const CourseRecipes = lazy(() => import('../pages/chef/CourseRecipes'))

// Student pages
const StudentDashboard = lazy(() => import('../pages/student/StudentDashboard'))
const CoursePlayer = lazy(() => import('../pages/student/CoursePlayer'))
const StudentCourses = lazy(() => import('../pages/student/StudentCourses'))
const MyBadges = lazy(() => import('../pages/student/MyBadges'))

// Profile of the signed-in user, shared by all three roles
const MyProfile = lazy(() => import('../pages/profile/MyProfile'))

// Keep layouts mounted while a page's code is being downloaded.
function page(Component) {
  return (
    <Suspense fallback={<Loader label="Loading page..." />}>
      <Component />
    </Suspense>
  )
}

export default function AppRoutes() {
  return (
    <>
    <DocumentTitle />
    <Routes>
      {/* Public pages */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/courses" element={page(Courses)} />
        <Route path="/courses/:id" element={page(CourseDetails)} />
        <Route path="/chefs" element={page(Chefs)} />
        <Route path="/chefs/:id" element={page(PublicChefProfile)} />
        <Route path="/about" element={page(About)} />
        <Route path="/faq" element={page(Faq)} />
        <Route path="/contact" element={page(Contact)} />
        <Route path="/analyze" element={page(AnalyzerIntroduction)} />
        <Route path="/login" element={page(Login)} />
        <Route path="/register" element={page(Register)} />
        <Route path="/forgot-password" element={page(ForgotPassword)} />
        <Route path="/admin/login" element={page(AdminLogin)} />
        <Route path="/ui-demo" element={page(UiDemo)} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Admin pages */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]} />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={page(AdminDashboard)} />
          <Route path="chefs" element={page(ChefApprovalsPage)} />
          <Route path="users" element={page(UsersPage)} />
          <Route path="categories" element={page(CategoriesPage)} />
          <Route path="courses" element={page(CoursesPage)} />
          <Route path="messages" element={page(AdminMessages)} />
          <Route path="reviews" element={page(AdminReviews)} />
          <Route path="badges" element={page(BadgesPage)} />
          <Route path="profile" element={page(MyProfile)} />
          <Route path="notifications" element={page(NotificationsPage)} />
          <Route path="*" element={<ComingSoon />} />
        </Route>
      </Route>

      {/* Chef pages */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.CHEF]} />}>
        <Route path="/chef" element={<ChefLayout />}>
          <Route index element={page(ChefDashboard)} />
          <Route path="courses" element={page(MyCourses)} />
          <Route path="courses/new" element={page(CreateCourse)} />
          <Route path="courses/:courseId/edit" element={page(CreateCourse)} />
          <Route path="courses/:courseId/lessons" element={page(CourseLessons)} />
          <Route path="courses/:courseId/recipes" element={page(CourseRecipes)} />
          <Route path="profile" element={page(MyProfile)} />
          <Route path="notifications" element={page(NotificationsPage)} />
          <Route path="*" element={<ComingSoon />} />
        </Route>
      </Route>

      {/* Student pages */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.STUDENT]} />}>
        <Route path="/courses/:id/learn" element={page(CoursePlayer)} />
        <Route path="/student" element={<StudentLayout />}>
          <Route index element={page(StudentDashboard)} />
          <Route path="courses" element={page(StudentCourses)} />
          <Route path="badges" element={page(MyBadges)} />
          <Route path="profile" element={page(MyProfile)} />
          <Route path="notifications" element={page(NotificationsPage)} />
          <Route path="analyze" element={page(StudentFoodAnalyzer)} />
          <Route path="history/:reportId?" element={page(StudentAnalysisHistory)} />
          <Route path="*" element={<ComingSoon />} />
        </Route>
      </Route>
    </Routes>
    </>
  )
}

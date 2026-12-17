import { Route, Routes } from 'react-router-dom'
import { ROLES } from '../features/auth/roles'
import ProtectedRoute from './ProtectedRoute'
import Home from '../pages/public/Home'
import Login from '../pages/public/Login'
import Register from '../pages/public/Register'
import NotFound from '../pages/public/NotFound'
import AdminDashboard from '../pages/admin/AdminDashboard'
import ChefDashboard from '../pages/chef/ChefDashboard'
import StudentDashboard from '../pages/student/StudentDashboard'

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public pages */}
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Admin: later phases add their pages as children of /admin/* */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]} />}>
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/*" element={<AdminDashboard />} />
      </Route>

      {/* Chef */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.CHEF]} />}>
        <Route path="/chef" element={<ChefDashboard />} />
        <Route path="/chef/*" element={<ChefDashboard />} />
      </Route>

      {/* Student */}
      <Route element={<ProtectedRoute allowedRoles={[ROLES.STUDENT]} />}>
        <Route path="/student" element={<StudentDashboard />} />
        <Route path="/student/*" element={<StudentDashboard />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

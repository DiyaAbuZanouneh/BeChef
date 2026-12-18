import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAppSelector } from '../app/hooks'
import { dashboardPath } from '../features/auth/roles'
import {
  selectIsAuthenticated,
  selectSessionChecked,
  selectUserRole,
} from '../features/auth/authSelectors'

/**
 * Wrap a group of routes:
 *   <Route element={<ProtectedRoute allowedRoles={['admin']} />}> ...children... </Route>
 * - not logged in      -> /login (remembers where the user was going)
 * - wrong role         -> that user's own dashboard
 */
export default function ProtectedRoute({ allowedRoles }) {
  const location = useLocation()
  const sessionChecked = useAppSelector(selectSessionChecked)
  const isAuthenticated = useAppSelector(selectIsAuthenticated)
  const role = useAppSelector(selectUserRole)

  // After a page refresh we wait for /api/me before deciding anything.
  if (!sessionChecked) return <p className="page-message">Loading...</p>

  if (!isAuthenticated) {
    // Admin pages send visitors to the separate admin login.
    const loginPath = allowedRoles?.includes('admin') ? '/admin/login' : '/login'
    return <Navigate to={loginPath} state={{ from: location }} replace />
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to={dashboardPath(role)} replace />
  }

  return <Outlet />
}

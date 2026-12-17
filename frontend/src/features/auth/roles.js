export const ROLES = { ADMIN: 'admin', CHEF: 'chef', STUDENT: 'student' }

const DASHBOARD_PATHS = {
  [ROLES.ADMIN]: '/admin',
  [ROLES.CHEF]: '/chef',
  [ROLES.STUDENT]: '/student',
}

export const dashboardPath = (role) => DASHBOARD_PATHS[role] ?? '/login'

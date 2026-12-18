
import { ROLES } from '../features/auth/roles'

// Sidebar links per role.
export const SIDEBAR_LINKS = {
  [ROLES.ADMIN]: [
    { to: '/admin', label: 'Dashboard', end: true },
    { to: '/admin/chefs', label: 'Chef requests' },
    { to: '/admin/users', label: 'Users' },
    { to: '/admin/courses', label: 'Courses' },
    { to: '/admin/categories', label: 'Categories' },
    { to: '/admin/badges', label: 'Badges' },
    { to: '/admin/messages', label: 'Messages' },
    { to: '/admin/reviews', label: 'Reviews' },
    { to: '/admin/notifications', label: 'Notifications' },
    { to: '/admin/profile', label: 'Profile' },
  ],

  [ROLES.CHEF]: [
    { to: '/chef', label: 'Dashboard', end: true },
    { to: '/chef/courses', label: 'My courses' },
    { to: '/chef/profile', label: 'Profile' },
  ],

  [ROLES.STUDENT]: [
    { to: '/student', label: 'Dashboard', end: true },
    { to: '/student/courses', label: 'My courses' },
    { to: '/student/badges', label: 'My badges' },
    { to: '/student/analyze', label: 'Analyze food' },
    { to: '/student/history', label: 'Analysis history' },
    { to: '/student/notifications', label: 'Notifications' },
    { to: '/student/profile', label: 'Profile' },
  ],
}

export const PUBLIC_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/courses', label: 'Courses' },
  { to: '/chefs', label: 'Chefs' },
  { to: '/about', label: 'About' },
  { to: '/faq', label: 'FAQ' },
  { to: '/contact', label: 'Contact' },
]

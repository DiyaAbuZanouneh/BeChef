const SITE = 'BeChef'

// First match wins, so list the specific paths before the general ones.
const TITLES = [
  [/^\/$/, 'Learn cooking with real chefs'],
  [/^\/courses$/, 'Courses'],
  [/^\/courses\/\d+\/learn$/, 'Learning'],
  [/^\/courses\/\d+$/, 'Course details'],
  [/^\/chefs$/, 'Chefs'],
  [/^\/chefs\/\d+$/, 'Chef profile'],
  [/^\/about$/, 'About us'],
  [/^\/faq$/, 'FAQ'],
  [/^\/contact$/, 'Contact us'],
  [/^\/analyze$/, 'AI Food Analyzer'],
  [/^\/login$/, 'Log in'],
  [/^\/register$/, 'Create your account'],
  [/^\/forgot-password$/, 'Reset your password'],
  [/^\/admin\/login$/, 'Admin log in'],

  [/^\/admin\/?$/, 'Admin dashboard'],
  [/^\/admin\/chefs$/, 'Chef requests'],
  [/^\/admin\/users$/, 'Users'],
  [/^\/admin\/categories$/, 'Categories'],
  [/^\/admin\/courses$/, 'Courses'],
  [/^\/admin\/messages$/, 'Messages'],
  [/^\/admin\/reviews$/, 'Reviews'],
  [/^\/admin\/badges$/, 'Badges'],

  [/^\/chef\/?$/, 'Chef overview'],
  [/^\/chef\/courses$/, 'My courses'],
  [/^\/chef\/courses\/new$/, 'New course'],
  [/^\/chef\/courses\/\d+\/edit$/, 'Edit course'],
  [/^\/chef\/courses\/\d+\/lessons$/, 'Lessons'],
  [/^\/chef\/courses\/\d+\/recipes$/, 'Recipes'],

  [/^\/student\/?$/, 'My dashboard'],
  [/^\/student\/courses$/, 'My courses'],
  [/^\/student\/badges$/, 'My badges'],
  [/^\/student\/analyze$/, 'Analyze food'],
  [/^\/student\/history$/, 'Analysis history'],
  [/^\/student\/history\/\d+$/, 'Saved analysis'],

  [/^\/(admin|chef|student)\/notifications$/, 'Notifications'],
  [/^\/(admin|chef|student)\/profile$/, 'Profile'],
]

export function titleFor(pathname) {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  const match = TITLES.find(([pattern]) => pattern.test(path))
  if (!match) return `Page not found · ${SITE}`
  return path === '/' ? `${SITE}: ${match[1]}` : `${match[1]} · ${SITE}`
}

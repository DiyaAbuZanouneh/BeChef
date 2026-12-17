const apiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api'

// Files uploaded to Laravel's public disk are served from <backend>/storage/<path>.
const storageBase = `${apiUrl.replace(/\/api\/?$/, '')}/storage`

/** Turns a stored path (e.g. "avatars/a.png") into a full URL. Full URLs and empty values pass through. */
export function storageUrl(path) {
  if (!path) return null
  if (/^https?:\/\//.test(path)) return path
  return `${storageBase}/${path.replace(/^\/+/, '')}`
}

export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

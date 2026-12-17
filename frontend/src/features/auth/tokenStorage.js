const KEY = 'bechef_token'

// All localStorage access for the token lives here.
export const tokenStorage = {
  get: () => localStorage.getItem(KEY),
  set: (token) => localStorage.setItem(KEY, token),
  clear: () => localStorage.removeItem(KEY),
}

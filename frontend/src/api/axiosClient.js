import axios from 'axios'

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api',
  headers: { Accept: 'application/json' },
})

/**
 * The store wires itself in here (see app/store.js), so this file never imports
 * the store or any slice. That keeps the dependency graph free of cycles.
 */
let getToken = () => null
let onUnauthorized = () => {}

export function configureApiClient(options) {
  getToken = options.getToken
  onUnauthorized = options.onUnauthorized
}

axiosClient.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Expired or invalid token: clear the session. Wrong credentials are 422, not 401.
    if (error.response?.status === 401 && getToken()) onUnauthorized()
    return Promise.reject(error)
  },
)

/** Turns any axios error into a plain, serializable { message, errors, status } object. */
export function toErrorPayload(error) {
  return {
    message: error.response?.data?.message ?? error.message ?? 'Something went wrong.',
    errors: error.response?.data?.errors ?? {},
    status: error.response?.status ?? null,
  }
}

export default axiosClient

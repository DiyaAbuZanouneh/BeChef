
import axiosClient from '../../api/axiosClient'

// Plain API calls only. No Redux in here, so they are easy to test and reuse.
export const authService = {
  login: (credentials) =>
    axiosClient.post('/login', credentials).then((r) => r.data),

  adminLogin: (credentials) =>
    axiosClient.post('/admin/login', credentials).then((r) => r.data),

  register: (payload) =>
    axiosClient.post('/register', payload, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    }).then((r) => r.data),

  // "Forgot password": request a 6-digit code by email, check it, then set a new password.
  forgotPassword: (email) =>
    axiosClient.post('/forgot-password', { email }).then((r) => r.data),

  verifyResetCode: (email, code) =>
    axiosClient.post('/forgot-password/verify', { email, code }).then((r) => r.data),

  resetPassword: (payload) =>
    axiosClient.post('/reset-password', payload).then((r) => r.data),

  logout: () =>
    axiosClient.post('/logout').then((r) => r.data),

  me: () =>
    axiosClient.get('/me').then((r) => r.data),
}

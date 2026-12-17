import { createSlice, isAnyOf } from '@reduxjs/toolkit'
import { createApiThunk } from '../../app/createApiThunk'
import { authService } from './authService'
import { tokenStorage } from './tokenStorage'

// ---- Thunks ----
export const login = createApiThunk('auth/login', authService.login)
export const register = createApiThunk('auth/register', authService.register)
export const fetchMe = createApiThunk('auth/fetchMe', authService.me, {
  // Skip the request when there is no token, and don't fire it twice at once.
  condition: (_, { getState }) => {
    const { token, status } = getState().auth
    return Boolean(token) && status !== 'loading'
  },
})
// The server-side logout can fail (e.g. token already expired); the user is logged out locally either way.
export const logout = createApiThunk('auth/logout', () => authService.logout().catch(() => null))

// ---- Slice ----
const token = tokenStorage.get()

const initialState = {
  user: null,
  token,
  status: 'idle', // 'idle' | 'loading' | 'succeeded' | 'failed'
  error: null, // { message, errors, status }
  // False while we still have to ask the API who the stored token belongs to (page refresh).
  sessionChecked: !token,
}

const clearSession = (state) => {
  state.user = null
  state.token = null
  state.status = 'idle'
  state.error = null
  state.sessionChecked = true
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    // Dispatched by the axios interceptor on a 401.
    unauthorized: clearSession,
    clearAuthError(state) {
      state.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      // Marks the request as running so the `condition` above stops a second, duplicate call
      // (React StrictMode runs effects twice in development).
      .addCase(fetchMe.pending, (state) => {
        state.status = 'loading'
      })
      .addCase(fetchMe.fulfilled, (state, action) => {
        state.user = action.payload.user
        state.status = 'succeeded'
        state.sessionChecked = true
      })
      .addCase(fetchMe.rejected, (state) => {
        state.status = 'idle'
        state.sessionChecked = true
      })
      .addCase(logout.fulfilled, clearSession)
      .addMatcher(isAnyOf(login.pending, register.pending), (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addMatcher(isAnyOf(login.fulfilled, register.fulfilled), (state, action) => {
        state.user = action.payload.user
        state.token = action.payload.token
        state.status = 'succeeded'
        state.sessionChecked = true
      })
      .addMatcher(isAnyOf(login.rejected, register.rejected), (state, action) => {
        state.status = 'failed'
        state.error = action.payload ?? { message: action.error.message, errors: {}, status: null }
      })
  },
})

export const { unauthorized, clearAuthError } = authSlice.actions
export default authSlice.reducer

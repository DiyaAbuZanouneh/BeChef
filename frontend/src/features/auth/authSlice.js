
import { createSlice, isAnyOf } from '@reduxjs/toolkit'
import { createApiThunk } from '../../app/createApiThunk'
import { authService } from './authService'
import { tokenStorage } from './tokenStorage'

// ---- Thunks ----
export const login = createApiThunk('auth/login', authService.login)

export const adminLogin = createApiThunk('auth/adminLogin', authService.adminLogin)

export const register = createApiThunk('auth/register', authService.register)

export const fetchMe = createApiThunk('auth/fetchMe', authService.me, {
  condition: (_, { getState }) => {
    const { token, status } = getState().auth
    return Boolean(token) && status !== 'loading'
  },
})

export const logout = createApiThunk(
  'auth/logout',
  () => authService.logout().catch(() => null)
)

// ---- Initial State ----
const token = tokenStorage.get()

const initialState = {
  user: null,
  token,
  status: 'idle',
  error: null,
  registrationMessage: null,
  sessionChecked: !token,
}

// ---- Helpers ----
const clearSession = (state) => {
  state.user = null
  state.token = null
  state.status = 'idle'
  state.error = null
  state.registrationMessage = null
  state.sessionChecked = true
}

const applyLogin = (state, action) => {
  state.user = action.payload.user
  state.token = action.payload.token
  state.status = 'succeeded'
  state.sessionChecked = true
  state.error = null
}

// ---- Slice ----
const authSlice = createSlice({
  name: 'auth',
  initialState,

  reducers: {
    unauthorized: clearSession,

    clearAuthError(state) {
      state.error = null
    },

    clearRegistrationMessage(state) {
      state.registrationMessage = null
    },
  },

  extraReducers: (builder) => {
    builder

      // Fetch current user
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

      // Logout
      .addCase(logout.fulfilled, clearSession)

      // Successful login
      .addCase(login.fulfilled, applyLogin)
      .addCase(adminLogin.fulfilled, applyLogin)

      // Successful registration
      .addCase(register.fulfilled, (state, action) => {
        // Chef application: wait for admin approval.
        if (action.payload.application_status === 'pending') {
          state.user = null
          state.token = null
          state.registrationMessage = action.payload.message
          state.status = 'succeeded'
          state.sessionChecked = true
          return
        }

        // Student registration: automatic login.
        state.user = action.payload.user
        state.token = action.payload.token
        state.status = 'succeeded'
        state.sessionChecked = true
        state.error = null
      })

      // Loading login and registration
      .addMatcher(
        isAnyOf(login.pending, adminLogin.pending, register.pending),
        (state) => {
          state.status = 'loading'
          state.error = null
          state.registrationMessage = null
        }
      )

      // Failed login or registration
      .addMatcher(
        isAnyOf(login.rejected, adminLogin.rejected, register.rejected),
        (state, action) => {
          state.status = 'failed'
          state.error = action.payload ?? {
            message: action.error.message,
            errors: {},
            status: null,
          }
        }
      )
  },
})

export const {
  unauthorized,
  clearAuthError,
  clearRegistrationMessage,
} = authSlice.actions

export default authSlice.reducer

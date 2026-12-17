
import { configureStore } from '@reduxjs/toolkit'
import { configureApiClient } from '../api/axiosClient'
import authReducer, { unauthorized } from '../features/auth/authSlice'
import { authListener } from '../features/auth/authListeners'
import usersReducer from '../features/admin/users/usersSlice'

export const store = configureStore({
  reducer: {
    auth: authReducer,
    users: usersReducer,
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().prepend(authListener.middleware),
  // Redux DevTools is enabled automatically outside production.
})

// Give the axios client what it needs without it importing the store.
configureApiClient({
  getToken: () => store.getState().auth.token,
  onUnauthorized: () => store.dispatch(unauthorized()),
})

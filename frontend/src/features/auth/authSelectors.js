export const selectAuth = (state) => state.auth
export const selectUser = (state) => state.auth.user
export const selectToken = (state) => state.auth.token
export const selectUserRole = (state) => state.auth.user?.role ?? null
export const selectIsAuthenticated = (state) => Boolean(state.auth.user)
export const selectSessionChecked = (state) => state.auth.sessionChecked
export const selectAuthStatus = (state) => state.auth.status
export const selectAuthError = (state) => state.auth.error

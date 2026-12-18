
import { configureStore } from '@reduxjs/toolkit'
import { configureApiClient } from '../api/axiosClient'
import chefApprovalsReducer from '../features/admin/chefs/chefsSlice'
import adminStatsReducer from '../features/adminStats/adminStatsSlice'
import authReducer, { unauthorized } from '../features/auth/authSlice'
import { authListener } from '../features/auth/authListeners'
import usersReducer from '../features/admin/users/usersSlice'
import chefCoursesReducer from '../features/chefCourses/chefCoursesSlice'
import contactReviewsReducer from '../features/contactReviews/contactReviewsSlice'
import badgesReducer from '../features/admin/badges/badgesSlice'
import categoriesReducer from '../features/admin/categories/categoriesSlice'
import coursesReducer from '../features/admin/courses/coursesSlice'
import notificationsReducer from '../features/notifications/notificationsSlice'

export const store = configureStore({
  reducer: {
    auth: authReducer,
    chefApprovals: chefApprovalsReducer,
    adminStats: adminStatsReducer,
    chefCourses: chefCoursesReducer,
    contactReviews: contactReviewsReducer,
    users: usersReducer,
    badges: badgesReducer,
    categories: categoriesReducer,
    courses: coursesReducer,
    notifications: notificationsReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().prepend(authListener.middleware),
})

configureApiClient({
  getToken: () => store.getState().auth.token,
  onUnauthorized: () => store.dispatch(unauthorized()),
})

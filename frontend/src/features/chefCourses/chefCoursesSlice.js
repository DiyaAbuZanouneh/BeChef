import { createSlice, isAnyOf } from '@reduxjs/toolkit'
import { createApiThunk } from '../../app/createApiThunk'
import { adminLogin, login, logout, register, unauthorized } from '../auth/authSlice'
import { chefCoursesService } from './chefCoursesService'

export const fetchChefCourses = createApiThunk('chefCourses/fetch', chefCoursesService.list, {
  condition: (_, { getState }) => getState().chefCourses.status !== 'loading',
})
export const fetchChefCategories = createApiThunk('chefCourses/categories', chefCoursesService.categories)
export const createChefCourse = createApiThunk('chefCourses/create', chefCoursesService.create)

const initialState = {
  items: [],
  status: 'idle',
  error: null,
  requestId: null,
}

const chefCoursesSlice = createSlice({
  name: 'chefCourses',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchChefCourses.pending, (state, action) => {
        state.status = 'loading'
        state.error = null
        state.requestId = action.meta.requestId
      })
      .addCase(fetchChefCourses.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return

        state.items = action.payload
        state.status = 'succeeded'
        state.requestId = null
      })
      .addCase(fetchChefCourses.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return

        state.items = []
        state.status = 'failed'
        state.error = action.payload ?? { message: action.error.message, errors: {}, status: null }
        state.requestId = null
      })
      .addMatcher(
        isAnyOf(login.fulfilled, adminLogin.fulfilled, register.fulfilled, logout.fulfilled, unauthorized),
        () => initialState,
      )
  },
})

export default chefCoursesSlice.reducer

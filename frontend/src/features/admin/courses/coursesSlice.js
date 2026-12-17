
import { createSlice } from '@reduxjs/toolkit'
import { createApiThunk } from '../../../app/createApiThunk'
import coursesService from './coursesService'

// Fetch all courses
const fetchCourses = createApiThunk(
  'admin/courses/fetchCourses',
  async () => {
    return await coursesService.getCourses()
  }
)

// Fetch one course
const fetchCourse = createApiThunk(
  'admin/courses/fetchCourse',
  async (courseId) => {
    return await coursesService.getCourse(courseId)
  }
)

// Create course
const createCourse = createApiThunk(
  'admin/courses/createCourse',
  async (courseData) => {
    return await coursesService.createCourse(courseData)
  }
)

// Update course
const updateCourse = createApiThunk(
  'admin/courses/updateCourse',
  async ({ courseId, courseData }) => {
    return await coursesService.updateCourse(
      courseId,
      courseData
    )
  }
)

// Publish or unpublish course
const togglePublish = createApiThunk(
  'admin/courses/togglePublish',
  async (courseId) => {
    return await coursesService.togglePublish(courseId)
  }
)

// Delete course
const deleteCourse = createApiThunk(
  'admin/courses/deleteCourse',
  async (courseId) => {
    await coursesService.deleteCourse(courseId)
    return courseId
  }
)

const coursesSlice = createSlice({
  name: 'courses',

  initialState: {
    courses: [],
    selectedCourse: null,

    status: 'idle',
    actionStatus: 'idle',
    error: null,
  },

  reducers: {
    clearCoursesError: (state) => {
      state.error = null
    },

    clearSelectedCourse: (state) => {
      state.selectedCourse = null
    },
  },

  extraReducers: (builder) => {
    builder

      // Fetch courses
      .addCase(fetchCourses.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })

      .addCase(fetchCourses.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.courses = action.payload.courses ?? []
      })

      .addCase(fetchCourses.rejected, (state, action) => {
        state.status = 'failed'
        state.error =
          action.payload?.message ?? 'Failed to fetch courses.'
      })

      // Fetch one course
      .addCase(fetchCourse.pending, (state) => {
        state.error = null
      })

      .addCase(fetchCourse.fulfilled, (state, action) => {
        state.selectedCourse =
          action.payload.course ?? action.payload
      })

      .addCase(fetchCourse.rejected, (state, action) => {
        state.error =
          action.payload?.message ?? 'Failed to fetch course.'
      })

      // Create course
      .addCase(createCourse.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })

      .addCase(createCourse.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'

        if (action.payload.course) {
          state.courses.unshift(action.payload.course)
        }
      })

      .addCase(createCourse.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error =
          action.payload?.message ?? 'Failed to create course.'
      })

      // Update course
      .addCase(updateCourse.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })

      .addCase(updateCourse.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'

        const updatedCourse = action.payload.course

        if (updatedCourse) {
          state.courses = state.courses.map((course) =>
            course.id === updatedCourse.id
              ? { ...course, ...updatedCourse }
              : course
          )

          if (state.selectedCourse?.id === updatedCourse.id) {
            state.selectedCourse = updatedCourse
          }
        }
      })

      .addCase(updateCourse.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error =
          action.payload?.message ?? 'Failed to update course.'
      })

      // Toggle publish status
      .addCase(togglePublish.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })

      .addCase(togglePublish.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'

        const updatedCourse = action.payload.course

        if (updatedCourse) {
          state.courses = state.courses.map((course) =>
            course.id === updatedCourse.id
              ? { ...course, ...updatedCourse }
              : course
          )

          if (state.selectedCourse?.id === updatedCourse.id) {
            state.selectedCourse = {
              ...state.selectedCourse,
              ...updatedCourse,
            }
          }
        }
      })

      .addCase(togglePublish.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error =
          action.payload?.message ?? 'Failed to change course status.'
      })

      // Delete course
      .addCase(deleteCourse.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })

      .addCase(deleteCourse.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'

        state.courses = state.courses.filter(
          (course) => course.id !== action.payload
        )

        if (state.selectedCourse?.id === action.payload) {
          state.selectedCourse = null
        }
      })

      .addCase(deleteCourse.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error =
          action.payload?.message ?? 'Failed to delete course.'
      })
  },
})

export {
  fetchCourses,
  fetchCourse,
  createCourse,
  updateCourse,
  togglePublish,
  deleteCourse,
}

export const {
  clearCoursesError,
  clearSelectedCourse,
} = coursesSlice.actions

export default coursesSlice.reducer

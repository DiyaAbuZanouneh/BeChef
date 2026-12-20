
import axiosClient from '../../../api/axiosClient'

const coursesService = {
  // Get all courses
  getCourses: async () => {
    const response = await axiosClient.get('/admin/courses')
    return response.data
  },

  // Get one course
  getCourse: async (courseId) => {
    const response = await axiosClient.get(`/admin/courses/${courseId}`)
    return response.data
  },

  // Create a course
  createCourse: async (courseData) => {
    const response = await axiosClient.post(
      '/admin/courses',
      courseData
    )

    return response.data
  },

  // Update a course
  updateCourse: async (courseId, courseData) => {
    const formData = new FormData()

    for (const [key, value] of courseData.entries()) {
      formData.append(key, value)
    }

    // Laravel method spoofing for multipart requests
    formData.append('_method', 'PUT')

    const response = await axiosClient.post(
      `/admin/courses/${courseId}`,
      formData
    )

    return response.data
  },

  // Publish or unpublish a course
  togglePublish: async (courseId) => {
    const response = await axiosClient.patch(
      `/admin/courses/${courseId}/toggle-publish`
    )

    return response.data
  },

  // Delete a course
  deleteCourse: async (courseId) => {
    const response = await axiosClient.delete(
      `/admin/courses/${courseId}`
    )

    return response.data
  },
}

export default coursesService

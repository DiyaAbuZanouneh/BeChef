import axiosClient from '../../api/axiosClient'

export const chefDashboardService = {
  async get(signal, { courseId, days } = {}) {
    const { data } = await axiosClient.get('/chef/dashboard', {
      signal,
      params: { course_id: courseId || undefined, days },
    })
    return data.data
  },
}

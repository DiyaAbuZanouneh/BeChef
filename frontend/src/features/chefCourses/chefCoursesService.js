import axiosClient from '../../api/axiosClient'

export const chefCoursesService = {
  async list() {
    const { data } = await axiosClient.get('/chef/courses')
    return data.data
  },
}

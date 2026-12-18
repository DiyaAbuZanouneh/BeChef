import axiosClient from '../../api/axiosClient'

export const chefCoursesService = {
  async list() {
    const { data } = await axiosClient.get('/chef/courses')
    return data.data
  },
  async categories() {
    const { data } = await axiosClient.get('/chef/categories')
    return data.data
  },
  async setPublication(id, published) {
    await axiosClient.patch(`/chef/courses/${id}/publication`, { is_published: published })
  },
  async remove(id) {
    await axiosClient.delete(`/chef/courses/${id}`)
  },
  async get(id) {
    const { data } = await axiosClient.get(`/chef/courses/${id}`)
    return data.data
  },
  async update(id, payload) {
    payload.set('_method', 'PUT')
    const { data } = await axiosClient.post(`/chef/courses/${id}`, payload)
    return data.data
  },
  async create(payload) {
    const { data } = await axiosClient.post('/chef/courses', payload, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data.data
  },
}

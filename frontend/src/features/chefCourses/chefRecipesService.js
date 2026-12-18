import axiosClient from '../../api/axiosClient'

const recipesPath = (courseId) => `/chef/courses/${courseId}/recipes`

export const chefRecipesService = {
  async list(courseId, signal) {
    const { data } = await axiosClient.get(recipesPath(courseId), { signal })
    return data.data
  },
  async create(courseId, payload) {
    await axiosClient.post(recipesPath(courseId), payload)
  },
  async update(courseId, recipeId, payload) {
    // Laravel reads a file upload only on POST, so PUT is sent as a spoofed field.
    payload.set('_method', 'PUT')
    await axiosClient.post(`${recipesPath(courseId)}/${recipeId}`, payload)
  },
  async remove(courseId, recipeId) {
    await axiosClient.delete(`${recipesPath(courseId)}/${recipeId}`)
  },
}

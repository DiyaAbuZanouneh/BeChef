
import axiosClient from '../../../api/axiosClient'

const categoriesService = {
  // Get categories with pagination
  getCategories: async (page = 1) => {
    const response = await axiosClient.get('/admin/categories', {
      params: { page },
    })

    return response.data
  },

  // Get one category
  getCategory: async (categoryId) => {
    const response = await axiosClient.get(
      `/admin/categories/${categoryId}`
    )

    return response.data
  },

  // Create category
  createCategory: async (categoryData) => {
    const response = await axiosClient.post(
      '/admin/categories',
      categoryData
    )

    return response.data
  },

  // Update category
  updateCategory: async (categoryId, categoryData) => {
    const response = await axiosClient.put(
      `/admin/categories/${categoryId}`,
      categoryData
    )

    return response.data
  },

  // Delete category
  deleteCategory: async (categoryId) => {
    const response = await axiosClient.delete(
      `/admin/categories/${categoryId}`
    )

    return response.data
  },
}

export default categoriesService

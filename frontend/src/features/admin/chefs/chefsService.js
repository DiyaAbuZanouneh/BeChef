
import axiosClient from '../../../api/axiosClient'

const chefsService = {
  getPendingChefs: async () => {
    const response = await axiosClient.get('/admin/chefs/pending')
    return response.data
  },

  getChef: async (chefId) => {
    const response = await axiosClient.get(`/admin/chefs/${chefId}`)
    return response.data
  },

  approveChef: async (chefId) => {
    const response = await axiosClient.patch(`/admin/chefs/${chefId}/approve`)
    return response.data
  },

  rejectChef: async (chefId, rejectReason) => {
    const response = await axiosClient.patch(
      `/admin/chefs/${chefId}/reject`,
      { reject_reason: rejectReason }
    )
    return response.data
  },
}

export default chefsService

import axiosClient from '../../../api/axiosClient'

const badgesService = {
  getBadges: async () => {
    const response = await axiosClient.get('/admin/badges')
    return response.data
  },

  createBadge: async (badgeData) => {
    const response = await axiosClient.post('/admin/badges', badgeData)
    return response.data
  },

  updateBadge: async ({ badgeId, badgeData }) => {
    const response = await axiosClient.put(
      `/admin/badges/${badgeId}`,
      badgeData
    )
    return response.data
  },

  deleteBadge: async (badgeId) => {
    const response = await axiosClient.delete(`/admin/badges/${badgeId}`)
    return response.data
  },
}

export default badgesService
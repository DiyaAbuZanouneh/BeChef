import axiosClient from '../../api/axiosClient'

export const chefDashboardService = {
  async get(signal) {
    const { data } = await axiosClient.get('/chef/dashboard', { signal })
    return data.data
  },
}

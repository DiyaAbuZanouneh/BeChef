import axiosClient from '../../api/axiosClient'

export const adminStatsService = {
  get: () => axiosClient.get('/admin/stats').then((response) => response.data),
}

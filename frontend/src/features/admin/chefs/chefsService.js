import axiosClient from '../../../api/axiosClient'

const path = '/admin/chefs'

export const chefsService = {
  listPending: () => axiosClient.get(`${path}/pending`).then(({ data }) => data.chefs),
  approve: (id) => axiosClient.patch(`${path}/${id}/approve`).then(({ data }) => data),
  reject: ({ id, reason }) => axiosClient.patch(`${path}/${id}/reject`, { reject_reason: reason }).then(({ data }) => data),
}

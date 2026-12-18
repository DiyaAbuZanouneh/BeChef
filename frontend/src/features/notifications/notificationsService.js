import axiosClient from '../../api/axiosClient'

export const notificationsService = {
  list: (params) => axiosClient.get('/notifications', { params }).then((r) => r.data),
  unreadCount: () => axiosClient.get('/notifications/unread-count').then((r) => r.data),
  markRead: (id) => axiosClient.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => axiosClient.post('/notifications/read-all').then((r) => r.data),
}

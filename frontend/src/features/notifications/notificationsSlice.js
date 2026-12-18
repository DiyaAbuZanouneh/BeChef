import { createSlice, isAnyOf } from '@reduxjs/toolkit'
import { createApiThunk } from '../../app/createApiThunk'
import { adminLogin, login, logout, register, unauthorized } from '../auth/authSlice'
import { notificationsService } from './notificationsService'

export const fetchNotifications = createApiThunk('notifications/fetch', () =>
  notificationsService.list({ per_page: 10 }),
)
export const fetchUnreadCount = createApiThunk('notifications/fetchUnreadCount', notificationsService.unreadCount)
export const markNotificationRead = createApiThunk('notifications/markRead', notificationsService.markRead)
export const markAllNotificationsRead = createApiThunk('notifications/markAllRead', notificationsService.markAllRead)

const initialState = {
  items: [],
  unreadCount: 0,
  status: 'idle',
}

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotifications.pending, (state) => {
        // Keep the old list on screen while a refresh runs.
        if (state.items.length === 0) state.status = 'loading'
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.items = action.payload.data
        state.unreadCount = action.payload.unread_count
        state.status = 'succeeded'
      })
      .addCase(fetchNotifications.rejected, (state) => {
        state.status = 'failed'
      })
      .addCase(fetchUnreadCount.fulfilled, (state, action) => {
        state.unreadCount = action.payload.unread_count
      })
      .addCase(markNotificationRead.fulfilled, (state, action) => {
        const updated = action.payload.notification
        state.items = state.items.map((item) => (item.id === updated.id ? updated : item))
        state.unreadCount = action.payload.unread_count
      })
      .addCase(markAllNotificationsRead.fulfilled, (state, action) => {
        const now = new Date().toISOString()
        state.items = state.items.map((item) => ({ ...item, read_at: item.read_at ?? now }))
        state.unreadCount = action.payload.unread_count
      })
      .addMatcher(isAnyOf(login.fulfilled, adminLogin.fulfilled, register.fulfilled, logout.fulfilled, unauthorized), () => initialState)
  },
})

export default notificationsSlice.reducer

import { createSlice, isAnyOf } from '@reduxjs/toolkit'
import { createApiThunk } from '../../app/createApiThunk'
import { adminLogin, login, logout, register, unauthorized } from '../auth/authSlice'
import { ROLES } from '../auth/roles'
import { contactReviewsService } from './contactReviewsService'

const adminOnly = { condition: (_, { getState }) => getState().auth.user?.role === ROLES.ADMIN }

export const sendContactMessage = createApiThunk('contactReviews/send', contactReviewsService.sendMessage)
export const fetchContactMessages = createApiThunk('contactReviews/messages', contactReviewsService.listMessages, adminOnly)
export const markContactMessageRead = createApiThunk('contactReviews/read', contactReviewsService.markMessageRead, adminOnly)
export const deleteContactMessage = createApiThunk('contactReviews/deleteMessage', contactReviewsService.deleteMessage, adminOnly)
export const fetchAdminReviews = createApiThunk('contactReviews/reviews', contactReviewsService.listReviews, adminOnly)
export const deleteAdminReview = createApiThunk('contactReviews/deleteReview', contactReviewsService.deleteReview, adminOnly)

const emptyList = { result: null, status: 'idle', error: null, requestId: null, request: null }
const initialState = { messages: { ...emptyList }, reviews: { ...emptyList } }

function trackList(builder, key, fetchList) {
  builder
    .addCase(fetchList.pending, (state, action) => {
      state[key].status = 'loading'
      state[key].error = null
      state[key].requestId = action.meta.requestId
      state[key].request = action.meta.arg
    })
    .addCase(fetchList.fulfilled, (state, action) => {
      const list = state[key]
      if (list.requestId !== action.meta.requestId) return

      list.result = action.payload
      list.status = 'succeeded'
      list.requestId = null
    })
    .addCase(fetchList.rejected, (state, action) => {
      const list = state[key]
      if (list.requestId !== action.meta.requestId) return

      list.status = 'failed'
      list.error = action.payload ?? action.error
      list.requestId = null
    })
}

const contactReviewsSlice = createSlice({
  name: 'contactReviews',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    trackList(builder, 'messages', fetchContactMessages)
    trackList(builder, 'reviews', fetchAdminReviews)
    builder.addMatcher(isAnyOf(login.fulfilled, adminLogin.fulfilled, register.fulfilled, logout.fulfilled, unauthorized), () => initialState)
  },
})

export default contactReviewsSlice.reducer

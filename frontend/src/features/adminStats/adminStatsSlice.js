import { createSlice, isAnyOf } from '@reduxjs/toolkit'
import { createApiThunk } from '../../app/createApiThunk'
import { adminLogin, login, logout, register, unauthorized } from '../auth/authSlice'
import { adminStatsService } from './adminStatsService'

export const fetchAdminStats = createApiThunk('adminStats/fetch', adminStatsService.get, {
  condition: (_, { getState }) => getState().adminStats.status !== 'loading',
})

const initialState = {
  data: null,
  status: 'idle',
  error: null,
  requestId: null,
}

const adminStatsSlice = createSlice({
  name: 'adminStats',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAdminStats.pending, (state, action) => {
        state.status = 'loading'
        state.error = null
        state.requestId = action.meta.requestId
      })
      .addCase(fetchAdminStats.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return

        state.data = action.payload
        state.status = 'succeeded'
        state.requestId = null
      })
      .addCase(fetchAdminStats.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return

        state.status = 'failed'
        state.error = action.payload ?? { message: action.error.message, errors: {}, status: null }
        state.requestId = null
      })
      .addMatcher(isAnyOf(login.fulfilled, adminLogin.fulfilled, register.fulfilled, logout.fulfilled, unauthorized), () => initialState)
  },
})

export default adminStatsSlice.reducer

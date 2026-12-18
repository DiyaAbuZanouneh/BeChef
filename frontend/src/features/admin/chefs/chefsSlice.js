
import { createSlice, isAnyOf } from '@reduxjs/toolkit'
import { createApiThunk } from '../../../app/createApiThunk'
import { adminLogin, login, logout, register, unauthorized } from '../../auth/authSlice'
import { ROLES } from '../../auth/roles'
import { chefsService } from './chefsService'

const adminOnly = {
  condition: (_, { getState }) =>
    getState().auth.user?.role === ROLES.ADMIN,
}

export const fetchPendingChefs = createApiThunk(
  'chefApprovals/list',
  chefsService.listPending,
  adminOnly
)

export const approveChef = createApiThunk(
  'chefApprovals/approve',
  chefsService.approve,
  adminOnly
)

export const rejectChef = createApiThunk(
  'chefApprovals/reject',
  chefsService.reject,
  adminOnly
)

const initialState = {
  items: [],
  status: 'idle',
  error: null,
  requestId: null,
}

const chefApprovalsSlice = createSlice({
  name: 'chefApprovals',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchPendingChefs.pending, (state, action) => {
        state.status = 'loading'
        state.error = null
        state.requestId = action.meta.requestId
      })
      .addCase(fetchPendingChefs.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.items = action.payload
        state.status = 'succeeded'
        state.requestId = null
      })
      .addCase(fetchPendingChefs.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.status = 'failed'
        state.error = action.payload ?? action.error
        state.requestId = null
      })
      .addMatcher(
        isAnyOf(login.fulfilled, adminLogin.fulfilled, register.fulfilled, logout.fulfilled, unauthorized),
        () => initialState
      )
  },
})

export const selectChefApprovals = (state) => state.chefApprovals

export default chefApprovalsSlice.reducer

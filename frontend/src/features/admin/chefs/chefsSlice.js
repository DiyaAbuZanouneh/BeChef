
import { createSlice } from '@reduxjs/toolkit'
import { createApiThunk } from '../../../app/createApiThunk'
import chefsService from './chefsService'

// Fetch all pending chef applications
const fetchPendingChefs = createApiThunk(
  'admin/chefs/fetchPendingChefs',
  async () => await chefsService.getPendingChefs()
)

// Fetch one chef application
const fetchChef = createApiThunk(
  'admin/chefs/fetchChef',
  async (chefId) => await chefsService.getChef(chefId)
)

// Approve a chef application
const approveChef = createApiThunk(
  'admin/chefs/approveChef',
  async (chefId) => {
    const response = await chefsService.approveChef(chefId)
    return { chefId, response }
  }
)

// Reject a chef application
const rejectChef = createApiThunk(
  'admin/chefs/rejectChef',
  async ({ chefId, rejectReason }) => {
    const response = await chefsService.rejectChef(chefId, rejectReason)
    return { chefId, response }
  }
)

const chefsSlice = createSlice({
  name: 'adminChefs',

  initialState: {
    chefs: [],
    selectedChef: null,
    status: 'idle',
    actionStatus: 'idle',
    error: null,
  },

  reducers: {
    clearChefsError: (state) => {
      state.error = null
    },

    clearSelectedChef: (state) => {
      state.selectedChef = null
    },
  },

  extraReducers: (builder) => {
    builder
      // Fetch pending chefs
      .addCase(fetchPendingChefs.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(fetchPendingChefs.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.chefs = action.payload.chefs ?? []
      })
      .addCase(fetchPendingChefs.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload?.message ?? 'Failed to fetch chef applications.'
      })

      // Fetch one chef
      .addCase(fetchChef.fulfilled, (state, action) => {
        state.selectedChef = action.payload.chef ?? action.payload
      })

      // Approve chef
      .addCase(approveChef.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })
      .addCase(approveChef.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'

        const chefId = action.payload.chefId

        state.chefs = state.chefs.filter(
          (chef) => chef.id !== chefId
        )

        if (state.selectedChef?.id === chefId) {
          state.selectedChef = action.payload.response.chef
        }
      })
      .addCase(approveChef.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error = action.payload?.message ?? 'Failed to approve chef.'
      })

      // Reject chef
      .addCase(rejectChef.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })
      .addCase(rejectChef.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'

        const chefId = action.payload.chefId

        state.chefs = state.chefs.filter(
          (chef) => chef.id !== chefId
        )

        if (state.selectedChef?.id === chefId) {
          state.selectedChef = action.payload.response.chef
        }
      })
      .addCase(rejectChef.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error = action.payload?.message ?? 'Failed to reject chef.'
      })
  },
})

export {
  fetchPendingChefs,
  fetchChef,
  approveChef,
  rejectChef,
}

export const {
  clearChefsError,
  clearSelectedChef,
} = chefsSlice.actions

export default chefsSlice.reducer

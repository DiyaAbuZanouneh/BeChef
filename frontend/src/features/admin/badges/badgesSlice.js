import { createSlice } from '@reduxjs/toolkit'
import { createApiThunk } from '../../../app/createApiThunk'
import badgesService from './badgesService'

export const fetchBadges = createApiThunk(
  'admin/badges/fetchBadges',
  async () => await badgesService.getBadges()
)

export const createBadge = createApiThunk(
  'admin/badges/createBadge',
  async (badgeData) => await badgesService.createBadge(badgeData)
)

export const updateBadge = createApiThunk(
  'admin/badges/updateBadge',
  async ({ badgeId, badgeData }) =>
    await badgesService.updateBadge({ badgeId, badgeData })
)

export const deleteBadge = createApiThunk(
  'admin/badges/deleteBadge',
  async (badgeId) => {
    await badgesService.deleteBadge(badgeId)
    return badgeId
  }
)

const badgesSlice = createSlice({
  name: 'badges',

  initialState: {
    badges: [],
    status: 'idle',
    actionStatus: 'idle',
    error: null,
  },

  reducers: {
    clearBadgesError: (state) => {
      state.error = null
    },
  },

  extraReducers: (builder) => {
    builder
      // Fetch badges
      .addCase(fetchBadges.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(fetchBadges.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.badges = action.payload.badges ?? []
      })
      .addCase(fetchBadges.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload?.message ?? 'Failed to load badges.'
      })

      // Create badge
      .addCase(createBadge.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })
      .addCase(createBadge.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'

        if (action.payload.badge) {
          state.badges.unshift(action.payload.badge)
        }
      })
      .addCase(createBadge.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error = action.payload?.message ?? 'Failed to create badge.'
      })

      // Update badge
      .addCase(updateBadge.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })
      .addCase(updateBadge.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'

        const updatedBadge = action.payload.badge

        if (updatedBadge) {
          state.badges = state.badges.map((badge) =>
            badge.id === updatedBadge.id ? updatedBadge : badge
          )
        }
      })
      .addCase(updateBadge.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error = action.payload?.message ?? 'Failed to update badge.'
      })

      // Delete badge
      .addCase(deleteBadge.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })
      .addCase(deleteBadge.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'
        state.badges = state.badges.filter(
          (badge) => badge.id !== action.payload
        )
      })
      .addCase(deleteBadge.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error = action.payload?.message ?? 'Failed to delete badge.'
      })
  },
})

export const { clearBadgesError } = badgesSlice.actions

export default badgesSlice.reducer
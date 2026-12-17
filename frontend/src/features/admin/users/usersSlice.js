
import { createSlice } from '@reduxjs/toolkit'
import { createApiThunk } from '../../../app/createApiThunk'
import usersService from './usersService'

// 1. Get all users
const fetchUsers = createApiThunk(
  'admin/users/fetchUsers',
  async (params = {}) => {
    return await usersService.getUsers(params)
  }
)

// 2. Get one user
const fetchUser = createApiThunk(
  'admin/users/fetchUser',
  async (userId) => {
    return await usersService.getUser(userId)
  }
)

// 3. Update user role
const updateUserRole = createApiThunk(
  'admin/users/updateUserRole',
  async ({ userId, role }) => {
    const response = await usersService.updateUserRole(userId, role)

    return { userId, role, response }
  }
)

// 4. Delete user
const deleteUser = createApiThunk(
  'admin/users/deleteUser',
  async (userId) => {
    await usersService.deleteUser(userId)

    return userId
  }
)

// Users Slice
const usersSlice = createSlice({
  name: 'adminUsers',

  initialState: {
    users: [],
    selectedUser: null,
    pagination: null,
    status: 'idle',
    actionStatus: 'idle',
    error: null,
  },

  reducers: {
    clearUsersError: (state) => {
      state.error = null
    },

    clearSelectedUser: (state) => {
      state.selectedUser = null
    },
  },

  extraReducers: (builder) => {
    builder

      // Fetch users
      .addCase(fetchUsers.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })

      .addCase(fetchUsers.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.users = action.payload.data ?? []

        state.pagination = {
          currentPage: action.payload.current_page,
          lastPage: action.payload.last_page,
          total: action.payload.total,
        }
      })

      .addCase(fetchUsers.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload?.message ?? 'Failed to fetch users.'
      })

      // Fetch one user
      .addCase(fetchUser.fulfilled, (state, action) => {
        state.selectedUser = action.payload.user ?? action.payload
      })

      // Update user role
      .addCase(updateUserRole.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })

      .addCase(updateUserRole.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'

        const { userId, role } = action.payload

        state.users = state.users.map((user) =>
          user.id === userId ? { ...user, role } : user
        )

        if (state.selectedUser?.id === userId) {
          state.selectedUser.role = role
        }
      })

      .addCase(updateUserRole.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error = action.payload?.message ?? 'Failed to update user role.'
      })

      // Delete user
      .addCase(deleteUser.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })

      .addCase(deleteUser.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'

        const deletedUserId = action.payload

        state.users = state.users.filter(
          (user) => user.id !== deletedUserId
        )

        if (state.selectedUser?.id === deletedUserId) {
          state.selectedUser = null
        }

        if (state.pagination) {
          state.pagination.total -= 1
        }
      })

      .addCase(deleteUser.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error = action.payload?.message ?? 'Failed to delete user.'
      })
  },
})

// Exports
export {
  fetchUsers,
  fetchUser,
  updateUserRole,
  deleteUser,
}

export const {
  clearUsersError,
  clearSelectedUser,
} = usersSlice.actions

export default usersSlice.reducer

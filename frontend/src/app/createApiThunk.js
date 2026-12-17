import { createAsyncThunk } from '@reduxjs/toolkit'
import { toErrorPayload } from '../api/axiosClient'

/**
 * createAsyncThunk wrapper used by every feature, so all rejected thunks carry the same
 * serializable payload: { message, errors, status } (the API error shape is { message, errors }).
 *
 *   export const fetchThings = createApiThunk('things/fetch', (params) => thingsService.list(params))
 */
export function createApiThunk(type, request, options) {
  return createAsyncThunk(
    type,
    async (arg, { rejectWithValue }) => {
      try {
        return await request(arg)
      } catch (error) {
        return rejectWithValue(toErrorPayload(error))
      }
    },
    options,
  )
}

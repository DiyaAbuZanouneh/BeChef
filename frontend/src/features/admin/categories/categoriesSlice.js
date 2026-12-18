
import { createSlice } from '@reduxjs/toolkit'
import { createApiThunk } from '../../../app/createApiThunk'
import categoriesService from './categoriesService'

// Fetch categories with pagination
const fetchCategories = createApiThunk(
  'admin/categories/fetchCategories',
  async (page = 1) => {
    return await categoriesService.getCategories(page)
  }
)

// Fetch one category
const fetchCategory = createApiThunk(
  'admin/categories/fetchCategory',
  async (categoryId) => {
    return await categoriesService.getCategory(categoryId)
  }
)

// Create category
const createCategory = createApiThunk(
  'admin/categories/createCategory',
  async (categoryData) => {
    return await categoriesService.createCategory(categoryData)
  }
)

// Update category
const updateCategory = createApiThunk(
  'admin/categories/updateCategory',
  async ({ categoryId, categoryData }) => {
    return await categoriesService.updateCategory(
      categoryId,
      categoryData
    )
  }
)

// Delete category
const deleteCategory = createApiThunk(
  'admin/categories/deleteCategory',
  async (categoryId) => {
    await categoriesService.deleteCategory(categoryId)
    return categoryId
  }
)

const categoriesSlice = createSlice({
  name: 'categories',

  initialState: {
    categories: [],
    selectedCategory: null,

    currentPage: 1,
    lastPage: 1,
    perPage: 5,
    total: 0,

    status: 'idle',
    actionStatus: 'idle',
    error: null,
  },

  reducers: {
    clearCategoriesError: (state) => {
      state.error = null
    },

    clearSelectedCategory: (state) => {
      state.selectedCategory = null
    },
  },

  extraReducers: (builder) => {
    builder

      // Fetch categories
      .addCase(fetchCategories.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })

      .addCase(fetchCategories.fulfilled, (state, action) => {
        state.status = 'succeeded'

        state.categories = action.payload.categories ?? []

        const pagination = action.payload.pagination

        if (pagination) {
          state.currentPage = pagination.current_page
          state.lastPage = pagination.last_page
          state.perPage = pagination.per_page
          state.total = pagination.total
        }
      })

      .addCase(fetchCategories.rejected, (state, action) => {
        state.status = 'failed'
        state.error =
          action.payload?.message ?? 'Failed to fetch categories.'
      })

      // Fetch one category
      .addCase(fetchCategory.fulfilled, (state, action) => {
        state.selectedCategory =
          action.payload.category ?? action.payload
      })

      // Create category
      .addCase(createCategory.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })

      .addCase(createCategory.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'

        if (action.payload.category) {
          state.categories.unshift(action.payload.category)
          state.total += 1
        }
      })

      .addCase(createCategory.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error =
          action.payload?.message ?? 'Failed to create category.'
      })

      // Update category
      .addCase(updateCategory.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })

      .addCase(updateCategory.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'

        const updatedCategory = action.payload.category

        if (updatedCategory) {
          state.categories = state.categories.map((category) =>
            category.id === updatedCategory.id
              ? { ...category, ...updatedCategory }
              : category
          )

          if (state.selectedCategory?.id === updatedCategory.id) {
            state.selectedCategory = updatedCategory
          }
        }
      })

      .addCase(updateCategory.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error =
          action.payload?.message ?? 'Failed to update category.'
      })

      // Delete category
      .addCase(deleteCategory.pending, (state) => {
        state.actionStatus = 'loading'
        state.error = null
      })

      .addCase(deleteCategory.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded'

        state.categories = state.categories.filter(
          (category) => category.id !== action.payload
        )

        state.total = Math.max(0, state.total - 1)

        if (state.selectedCategory?.id === action.payload) {
          state.selectedCategory = null
        }
      })

      .addCase(deleteCategory.rejected, (state, action) => {
        state.actionStatus = 'failed'
        state.error =
          action.payload?.message ?? 'Failed to delete category.'
      })
  },
})

export {
  fetchCategories,
  fetchCategory,
  createCategory,
  updateCategory,
  deleteCategory,
}

export const {
  clearCategoriesError,
  clearSelectedCategory,
} = categoriesSlice.actions

export default categoriesSlice.reducer

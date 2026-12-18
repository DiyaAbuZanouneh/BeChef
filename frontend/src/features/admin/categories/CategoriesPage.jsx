
import { useEffect, useMemo, useState } from 'react'
import {
  FolderOpen,
  BookOpen,
  CheckCircle2,
  Search,
  Pencil,
  Trash2,
  Plus,
  X,
  Layers3,
} from 'lucide-react'

import { useAppDispatch, useAppSelector } from '../../../app/hooks'
import DataTable from '../../../components/ui/DataTable'
import ConfirmDialog from '../../../components/ui/ConfirmDialog'

import {
  fetchCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  clearCategoriesError,
} from './categoriesSlice'

import './CategoriesPage.css'

export default function CategoriesPage() {
  const dispatch = useAppDispatch()

  const {
    categories,
    status,
    actionStatus,
    error,
    currentPage,
    lastPage,
    total,
  } = useAppSelector((state) => state.categories)

  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingCategory, setEditingCategory] = useState(null)
  const [categoryName, setCategoryName] = useState('')
  const [formError, setFormError] = useState('')
  const [categoryToDelete, setCategoryToDelete] = useState(null)

  useEffect(() => {
    dispatch(fetchCategories(currentPage))
  }, [dispatch, currentPage])

  const filteredCategories = useMemo(() => {
    return categories.filter((category) =>
      category.name?.toLowerCase().includes(search.toLowerCase())
    )
  }, [categories, search])

  const totalCourses = categories.reduce(
    (sum, category) => sum + Number(category.courses_count ?? 0),
    0
  )

  const activeCategories = categories.filter(
    (category) => Number(category.courses_count) > 0
  ).length

  const openCreateModal = () => {
    setEditingCategory(null)
    setCategoryName('')
    setFormError('')
    dispatch(clearCategoriesError())
    setShowModal(true)
  }

  const openEditModal = (category) => {
    setEditingCategory(category)
    setCategoryName(category.name)
    setFormError('')
    dispatch(clearCategoriesError())
    setShowModal(true)
  }

  const closeModal = () => {
    if (actionStatus === 'loading') return

    setShowModal(false)
    setEditingCategory(null)
    setCategoryName('')
    setFormError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    const trimmedName = categoryName.trim()

    if (!trimmedName) {
      setFormError('Category name is required.')
      return
    }

    if (trimmedName.length > 100) {
      setFormError('Category name cannot exceed 100 characters.')
      return
    }

    setFormError('')

    let result

    if (editingCategory) {
      result = await dispatch(
        updateCategory({
          categoryId: editingCategory.id,
          categoryData: { name: trimmedName },
        })
      )
    } else {
      result = await dispatch(createCategory({ name: trimmedName }))
    }

    if (result.meta.requestStatus === 'fulfilled') {
      setShowModal(false)
      setEditingCategory(null)
      setCategoryName('')
      setFormError('')

      dispatch(fetchCategories(currentPage))
    } else {
      setFormError(
        result.payload?.errors?.name?.[0] ??
        result.payload?.message ??
        'Something went wrong. Please try again.'
      )
    }
  }

  const handleDelete = (category) => {
    setCategoryToDelete(category)
  }

  const cancelDelete = () => {
    if (actionStatus === 'loading') return

    setCategoryToDelete(null)
  }

  const confirmDelete = async () => {
    const category = categoryToDelete

    const result = await dispatch(deleteCategory(category.id))

    setCategoryToDelete(null)

    if (result.meta.requestStatus === 'fulfilled') {
      const nextPage =
        categories.length === 1 && currentPage > 1
          ? currentPage - 1
          : currentPage

      dispatch(fetchCategories(nextPage))
    }
  }

  const handlePageChange = (page) => {
    if (page === currentPage || status === 'loading') return

    dispatch(fetchCategories(page))
  }

  const columns = [
    {
      key: 'name',
      header: 'Category',
      render: (category) => (
        <div className="categories-name">
          <div className="categories-name__icon">
            <Layers3 size={19} strokeWidth={1.8} />
          </div>

          <div className="categories-name__details">
            <strong>{category.name}</strong>
            <span>Course category</span>
          </div>
        </div>
      ),
    },
    {
      key: 'courses_count',
      header: 'Courses',
      render: (category) => (
        <span className="categories-count">
          {category.courses_count ?? 0}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: 'Created',
      render: (category) =>
        category.created_at
          ? new Date(category.created_at).toLocaleDateString()
          : '-',
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (category) => (
        <div className="categories-actions">
          <button
            type="button"
            className="categories-icon-button categories-icon-button--edit"
            onClick={() => openEditModal(category)}
            disabled={actionStatus === 'loading'}
            aria-label={`Edit ${category.name}`}
            title="Edit category"
          >
            <Pencil size={16} />
          </button>

          <button
            type="button"
            className="categories-icon-button categories-icon-button--delete"
            onClick={() => handleDelete(category)}
            disabled={actionStatus === 'loading'}
            aria-label={`Delete ${category.name}`}
            title="Delete category"
          >
            <Trash2 size={16} />
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="categories-page">
      <div className="categories-page__header">
        <div>
          <span className="categories-page__eyebrow">
            ADMINISTRATION
          </span>

          <h1>Categories</h1>
          <p>Organize and manage your course categories.</p>
        </div>

        <button
          type="button"
          className="categories-add-button"
          onClick={openCreateModal}
        >
          <Plus size={18} />
          <span>Add Category</span>
        </button>
      </div>

      <div className="categories-stats">
        <div className="categories-stat-card">
          <div className="categories-stat-card__icon categories-stat-card__icon--blue">
            <FolderOpen size={21} />
          </div>

          <div className="categories-stat-card__content">
            <span>Total Categories</span>
            <strong>{total}</strong>
          </div>
        </div>

        <div className="categories-stat-card">
          <div className="categories-stat-card__icon categories-stat-card__icon--gold">
            <BookOpen size={21} />
          </div>

          <div className="categories-stat-card__content">
            <span>Courses on This Page</span>
            <strong>{totalCourses}</strong>
          </div>
        </div>

        <div className="categories-stat-card">
          <div className="categories-stat-card__icon categories-stat-card__icon--green">
            <CheckCircle2 size={21} />
          </div>

          <div className="categories-stat-card__content">
            <span>Active on This Page</span>
            <strong>{activeCategories}</strong>
          </div>
        </div>
      </div>

      <div className="categories-content">
        <div className="categories-content__header">
          <div>
            <h2>All Categories</h2>
            <p>
              Showing {filteredCategories.length} of {categories.length} categories on this page
            </p>
          </div>

          <div className="categories-search">
            <Search size={18} />

            <input
              type="search"
              placeholder="Search categories..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="categories-error" role="alert">
            <span>{error}</span>

            <button
              type="button"
              onClick={() => dispatch(clearCategoriesError())}
              aria-label="Dismiss error"
            >
              <X size={17} />
            </button>
          </div>
        )}

        <DataTable
          columns={columns}
          data={filteredCategories}
          loading={status === 'loading'}
          emptyMessage="No categories found."
          pagination={{
            page: currentPage,
            lastPage,
            onPageChange: handlePageChange,
          }}
        />
      </div>

      {showModal && (
        <div
          className="categories-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeModal()
            }
          }}
        >
          <div
            className="categories-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="categories-modal-title"
          >
            <div className="categories-modal__header">
              <div className="categories-modal__heading-icon">
                <Layers3 size={21} />
              </div>

              <div className="categories-modal__title">
                <h2 id="categories-modal-title">
                  {editingCategory ? 'Edit Category' : 'Add Category'}
                </h2>

                <p>
                  {editingCategory
                    ? 'Update the category name below.'
                    : 'Create a new category for your courses.'}
                </p>
              </div>

              <button
                type="button"
                className="categories-modal__close"
                onClick={closeModal}
                disabled={actionStatus === 'loading'}
                aria-label="Close modal"
              >
                <X size={19} />
              </button>
            </div>

            <form className="categories-form" onSubmit={handleSubmit}>
              <label htmlFor="category-name">Category Name</label>

              <input
                id="category-name"
                type="text"
                placeholder="Enter category name"
                value={categoryName}
                maxLength={100}
                onChange={(event) => {
                  setCategoryName(event.target.value)
                  setFormError('')
                }}
                autoFocus
                required
              />

              {formError && (
                <p className="categories-form__error" role="alert">
                  {formError}
                </p>
              )}

              <div className="categories-form__actions">
                <button
                  type="button"
                  className="categories-cancel-button"
                  disabled={actionStatus === 'loading'}
                  onClick={closeModal}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="categories-save-button"
                  disabled={actionStatus === 'loading'}
                >
                  {actionStatus === 'loading'
                    ? 'Saving...'
                    : editingCategory
                      ? 'Save Changes'
                      : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(categoryToDelete)}
        title="Delete category?"
        message={`"${categoryToDelete?.name ?? ''}" will be permanently deleted. This action cannot be undone.`}
        confirmLabel="Delete category"
        loading={actionStatus === 'loading'}
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
      />
    </div>
  )
}

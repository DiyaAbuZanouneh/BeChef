
import { useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  Users,
  CheckCircle2,
  Search,
  Pencil,
  Trash2,
  Plus,
  X,
  GraduationCap,
  Eye,
  EyeOff,
} from 'lucide-react'

import axiosClient from '../../../api/axiosClient'
import { useAppDispatch, useAppSelector } from '../../../app/hooks'
import DataTable from '../../../components/ui/DataTable'
import ConfirmDialog from '../../../components/ui/ConfirmDialog'

import {
  fetchCourses,
  createCourse,
  updateCourse,
  togglePublish,
  deleteCourse,
  clearCoursesError,
} from './coursesSlice'

import './CoursesPage.css'

export default function CoursesPage() {
  const dispatch = useAppDispatch()

  const {
    courses,
    status,
    actionStatus,
    error,
  } = useAppSelector((state) => state.courses)

  const [chefs, setChefs] = useState([])
  const [categories, setCategories] = useState([])
  const [optionsLoading, setOptionsLoading] = useState(true)
  const [optionsError, setOptionsError] = useState('')

  const [search, setSearch] = useState('')
  const [currentPage, setCurrentPage] = useState(1)

  const coursesPerPage = 5

  const [showModal, setShowModal] = useState(false)
  const [editingCourse, setEditingCourse] = useState(null)
  const [formError, setFormError] = useState('')
  const [pendingAction, setPendingAction] = useState(null)

  const initialForm = {
    title: '',
    description: '',
    price: '',
    chef_id: '',
    category_id: '',
    is_published: false,
  }

  const [formData, setFormData] = useState(initialForm)
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState('')

  // Load courses.
  useEffect(() => {
    dispatch(fetchCourses())
  }, [dispatch])

  // Load every page of approved chefs and categories.
  useEffect(() => {
    let cancelled = false

    const loadOptions = async () => {
      setOptionsLoading(true)
      setOptionsError('')

      try {
        const allChefs = []
        let chefsPage = 1
        let chefsLastPage = 1

        do {
          const response = await axiosClient.get('/admin/users', {
            params: {
              role: 'chef',
              page: chefsPage,
            },
          })

          const data = response.data

          allChefs.push(...(data.data ?? []))
          chefsLastPage = data.last_page ?? 1
          chefsPage += 1
        } while (chefsPage <= chefsLastPage)

        const allCategories = []
        let categoriesPage = 1
        let categoriesLastPage = 1

        do {
          const response = await axiosClient.get('/admin/categories', {
            params: {
              page: categoriesPage,
            },
          })

          const data = response.data

          allCategories.push(...(data.categories ?? []))
          categoriesLastPage = data.pagination?.last_page ?? 1
          categoriesPage += 1
        } while (categoriesPage <= categoriesLastPage)

        if (!cancelled) {
          setChefs(allChefs)
          setCategories(allCategories)
        }
      } catch (requestError) {
        if (!cancelled) {
          setOptionsError(
            requestError.response?.data?.message ??
            'Failed to load chefs and categories. Please try again.'
          )
        }
      } finally {
        if (!cancelled) {
          setOptionsLoading(false)
        }
      }
    }

    loadOptions()

    return () => {
      cancelled = true
    }
  }, [])

  // Create a temporary preview for the selected image.
  useEffect(() => {
    if (!imageFile) return

    const previewUrl = URL.createObjectURL(imageFile)

    setImagePreview(previewUrl)

    return () => {
      URL.revokeObjectURL(previewUrl)
    }
  }, [imageFile])

  // Search courses by title, chef, or category.
  const filteredCourses = useMemo(() => {
    const searchValue = search.trim().toLowerCase()

    if (!searchValue) return courses

    return courses.filter((course) => {
      const title = course.title?.toLowerCase() ?? ''
      const chefName = course.chef?.name?.toLowerCase() ?? ''
      const categoryName = course.category?.name?.toLowerCase() ?? ''

      return (
        title.includes(searchValue) ||
        chefName.includes(searchValue) ||
        categoryName.includes(searchValue)
      )
    })
  }, [courses, search])

  // Pagination calculations.
  const totalPages = Math.max(
    1,
    Math.ceil(filteredCourses.length / coursesPerPage)
  )

  const validCurrentPage = Math.min(currentPage, totalPages)

  const startIndex = (validCurrentPage - 1) * coursesPerPage

  const paginatedCourses = filteredCourses.slice(
    startIndex,
    startIndex + coursesPerPage
  )

  const displayedFrom =
    filteredCourses.length === 0 ? 0 : startIndex + 1

  const displayedTo = Math.min(
    startIndex + coursesPerPage,
    filteredCourses.length
  )

  const publishedCourses = courses.filter(
    (course) => course.is_published
  ).length

  const draftCourses = courses.length - publishedCourses

  // Open create modal.
  const openCreateModal = () => {
    setEditingCourse(null)
    setFormData(initialForm)
    setImageFile(null)
    setImagePreview('')
    setFormError('')
    dispatch(clearCoursesError())
    setShowModal(true)
  }

  // Open edit modal.
  const openEditModal = (course) => {
    setEditingCourse(course)

    setFormData({
      title: course.title ?? '',
      description: course.description ?? '',
      price: course.price ?? '',
      chef_id: String(course.chef_id ?? ''),
      category_id: String(course.category_id ?? ''),
      is_published: Boolean(course.is_published),
    })

    setImageFile(null)
    setImagePreview(course.image_url ?? '')
    setFormError('')
    dispatch(clearCoursesError())
    setShowModal(true)
  }

  // Close modal.
  const closeModal = () => {
    if (actionStatus === 'loading') return

    setShowModal(false)
    setEditingCourse(null)
    setFormData(initialForm)
    setImageFile(null)
    setImagePreview('')
    setFormError('')
  }

  // Handle normal form inputs.
  const handleInputChange = (event) => {
    const { name, value, type, checked } = event.target

    setFormData((previous) => ({
      ...previous,
      [name]: type === 'checkbox' ? checked : value,
    }))

    setFormError('')
  }

  // Handle image selection.
  const handleImageChange = (event) => {
    const file = event.target.files?.[0] ?? null

    if (!file) return

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ]

    if (!allowedTypes.includes(file.type)) {
      setFormError('Please select a JPG, PNG, or WEBP image.')
      event.target.value = ''
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setFormError('Image size cannot exceed 5 MB.')
      event.target.value = ''
      return
    }

    setImageFile(file)
    setFormError('')
  }

  // Submit course form.
  const handleSubmit = async (event) => {
    event.preventDefault()

    const trimmedTitle = formData.title.trim()
    const trimmedDescription = formData.description.trim()
    const price = Number(formData.price)

    if (!trimmedTitle) {
      setFormError('Course title is required.')
      return
    }

    if (trimmedTitle.length > 200) {
      setFormError('Course title cannot exceed 200 characters.')
      return
    }

    if (!formData.chef_id) {
      setFormError('Please select a chef.')
      return
    }

    if (!formData.category_id) {
      setFormError('Please select a category.')
      return
    }

    if (formData.price === '' || !Number.isFinite(price) || price < 0) {
      setFormError('Please enter a valid price.')
      return
    }

    if (price > 999999) {
      setFormError('Price cannot exceed 999,999.')
      return
    }

    // Prepare multipart form data.
    const courseData = new FormData()

    courseData.append('title', trimmedTitle)
    courseData.append('description', trimmedDescription)
    courseData.append('price', String(price))
    courseData.append('chef_id', String(formData.chef_id))
    courseData.append('category_id', String(formData.category_id))
    courseData.append(
      'is_published',
      formData.is_published ? '1' : '0'
    )

    if (imageFile) {
      courseData.append('image', imageFile)
    }

    setFormError('')

    const result = editingCourse
      ? await dispatch(
          updateCourse({
            courseId: editingCourse.id,
            courseData,
          })
        )
      : await dispatch(createCourse(courseData))

    if (result.meta.requestStatus === 'fulfilled') {
      setShowModal(false)
      setEditingCourse(null)
      setFormData(initialForm)
      setImageFile(null)
      setImagePreview('')
      setFormError('')
      setCurrentPage(1)

      dispatch(fetchCourses())
    } else {
      setFormError(
        result.payload?.errors?.image?.[0] ??
        result.payload?.errors?.title?.[0] ??
        result.payload?.errors?.chef_id?.[0] ??
        result.payload?.errors?.category_id?.[0] ??
        result.payload?.errors?.price?.[0] ??
        result.payload?.message ??
        'Something went wrong. Please try again.'
      )
    }
  }

  // Open publish confirmation.
  const handleTogglePublish = (course) => {
    setPendingAction({ type: 'publish', course })
  }

  // Open delete confirmation.
  const handleDelete = (course) => {
    setPendingAction({ type: 'delete', course })
  }

  // Cancel pending action.
  const cancelPendingAction = () => {
    if (actionStatus === 'loading') return

    setPendingAction(null)
  }

  // Confirm publish or delete.
  const confirmPendingAction = async () => {
    const { type, course } = pendingAction

    if (type === 'publish') {
      const result = await dispatch(togglePublish(course.id))

      setPendingAction(null)

      if (result.meta.requestStatus === 'fulfilled') {
        dispatch(fetchCourses())
      }

      return
    }

    await dispatch(deleteCourse(course.id))

    setPendingAction(null)
  }

  const pendingCourse = pendingAction?.course
  const isDeleteAction = pendingAction?.type === 'delete'

  const pendingPublishAction = pendingCourse?.is_published
    ? 'unpublish'
    : 'publish'

  // Table columns.
  const columns = [
    {
      key: 'title',
      header: 'Course',
      render: (course) => (
        <div className="courses-name">
          <div className="courses-name__icon">
            <BookOpen size={19} strokeWidth={1.8} />
          </div>

          <div className="courses-name__details">
            <strong>{course.title}</strong>
            <span>
              {course.category?.name ?? 'No category'}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'chef',
      header: 'Chef',
      render: (course) => (
        <div className="courses-chef">
          <div className="courses-chef__avatar">
            <GraduationCap size={17} />
          </div>

          <span>{course.chef?.name ?? 'Unknown chef'}</span>
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      render: (course) => (
        <span className="courses-price">
          {Number(course.price ?? 0).toFixed(2)}
        </span>
      ),
    },
    {
      key: 'lessons_count',
      header: 'Lessons',
      render: (course) => (
        <span className="courses-count">
          {course.lessons_count ?? 0}
        </span>
      ),
    },
    {
      key: 'enrollments_count',
      header: 'Enrollments',
      render: (course) => (
        <span className="courses-count">
          {course.enrollments_count ?? 0}
        </span>
      ),
    },
    {
      key: 'is_published',
      header: 'Status',
      render: (course) => (
        <span
          className={`courses-status ${
            course.is_published
              ? 'courses-status--published'
              : 'courses-status--draft'
          }`}
        >
          {course.is_published ? 'Published' : 'Draft'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (course) => (
        <div className="courses-actions">
          <button
            type="button"
            className="courses-icon-button courses-icon-button--edit"
            onClick={() => openEditModal(course)}
            disabled={actionStatus === 'loading'}
            aria-label={`Edit ${course.title}`}
            title="Edit course"
          >
            <Pencil size={16} />
          </button>

          <button
            type="button"
            className="courses-icon-button courses-icon-button--publish"
            onClick={() => handleTogglePublish(course)}
            disabled={actionStatus === 'loading'}
            aria-label={
              course.is_published
                ? `Unpublish ${course.title}`
                : `Publish ${course.title}`
            }
            title={course.is_published ? 'Unpublish course' : 'Publish course'}
          >
            {course.is_published ? (
              <EyeOff size={16} />
            ) : (
              <Eye size={16} />
            )}
          </button>

          <button
            type="button"
            className="courses-icon-button courses-icon-button--delete"
            onClick={() => handleDelete(course)}
            disabled={actionStatus === 'loading'}
            aria-label={`Delete ${course.title}`}
            title="Delete course"
          >
            <Trash2 size={16} />
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="courses-page">
      <div className="courses-page__header">
        <div>
          <span className="courses-page__eyebrow">
            ADMINISTRATION
          </span>

          <h1>Courses</h1>
          <p>Create, organize, and manage your cooking courses.</p>
        </div>

        <button
          type="button"
          className="courses-add-button"
          onClick={openCreateModal}
        >
          <Plus size={18} />
          <span>Add Course</span>
        </button>
      </div>

      <div className="courses-stats">
        <div className="courses-stat-card">
          <div className="courses-stat-card__icon courses-stat-card__icon--blue">
            <BookOpen size={21} />
          </div>

          <div className="courses-stat-card__content">
            <span>Total Courses</span>
            <strong>{courses.length}</strong>
          </div>
        </div>

        <div className="courses-stat-card">
          <div className="courses-stat-card__icon courses-stat-card__icon--green">
            <CheckCircle2 size={21} />
          </div>

          <div className="courses-stat-card__content">
            <span>Published Courses</span>
            <strong>{publishedCourses}</strong>
          </div>
        </div>

        <div className="courses-stat-card">
          <div className="courses-stat-card__icon courses-stat-card__icon--gold">
            <Users size={21} />
          </div>

          <div className="courses-stat-card__content">
            <span>Draft Courses</span>
            <strong>{draftCourses}</strong>
          </div>
        </div>
      </div>

      <div className="courses-content">
        <div className="courses-content__header">
          <div>
            <h2>All Courses</h2>
            <p>
              Showing {displayedFrom}–{displayedTo} of {filteredCourses.length} courses
            </p>
          </div>

          <div className="courses-search">
            <Search size={18} />

            <input
              type="search"
              placeholder="Search courses..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setCurrentPage(1)
              }}
            />

            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setCurrentPage(1)
                }}
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        {(error || optionsError) && (
          <div className="courses-error" role="alert">
            <span>{error || optionsError}</span>

            {error && (
              <button
                type="button"
                onClick={() => dispatch(clearCoursesError())}
                aria-label="Dismiss error"
              >
                <X size={17} />
              </button>
            )}
          </div>
        )}

        <DataTable
          columns={columns}
          data={paginatedCourses}
          loading={status === 'loading'}
          emptyMessage="No courses found."
          pagination={{
            page: validCurrentPage,
            lastPage: totalPages,
            onPageChange: setCurrentPage,
          }}
        />
      </div>

      {showModal && (
        <div
          className="courses-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeModal()
            }
          }}
        >
          <div
            className="courses-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="courses-modal-title"
          >
            <div className="courses-modal__header">
              <div className="courses-modal__heading-icon">
                <BookOpen size={21} />
              </div>

              <div className="courses-modal__title">
                <h2 id="courses-modal-title">
                  {editingCourse ? 'Edit Course' : 'Add Course'}
                </h2>

                <p>
                  {editingCourse
                    ? 'Update the course information below.'
                    : 'Enter the details to create a new course.'}
                </p>
              </div>

              <button
                type="button"
                className="courses-modal__close"
                onClick={closeModal}
                disabled={actionStatus === 'loading'}
                aria-label="Close modal"
              >
                <X size={19} />
              </button>
            </div>

            {optionsLoading ? (
              <div className="courses-form__loading">
                Loading chefs and categories...
              </div>
            ) : (
              <form className="courses-form" onSubmit={handleSubmit}>
                <div className="courses-form__field">
                  <label htmlFor="course-title">Course Title</label>

                  <input
                    id="course-title"
                    name="title"
                    type="text"
                    placeholder="Enter course title"
                    value={formData.title}
                    maxLength={200}
                    onChange={handleInputChange}
                    required
                  />
                </div>

                <div className="courses-form__row">
                  <div className="courses-form__field">
                    <label htmlFor="course-chef">Chef</label>

                    <select
                      id="course-chef"
                      name="chef_id"
                      value={formData.chef_id}
                      onChange={handleInputChange}
                      required
                    >
                      <option value="">Select a chef</option>

                      {chefs.map((chef) => (
                        <option key={chef.id} value={chef.id}>
                          {chef.name}
                        </option>
                      ))}
                    </select>

                    {chefs.length === 0 && (
                      <small>No approved chefs are available.</small>
                    )}
                  </div>

                  <div className="courses-form__field">
                    <label htmlFor="course-category">Category</label>

                    <select
                      id="course-category"
                      name="category_id"
                      value={formData.category_id}
                      onChange={handleInputChange}
                      required
                    >
                      <option value="">Select a category</option>

                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </select>

                    {categories.length === 0 && (
                      <small>No categories are available.</small>
                    )}
                  </div>
                </div>

                <div className="courses-form__field">
                  <label htmlFor="course-description">Description</label>

                  <textarea
                    id="course-description"
                    name="description"
                    placeholder="Describe what students will learn..."
                    value={formData.description}
                    onChange={handleInputChange}
                    rows={4}
                  />
                </div>

                <div className="courses-form__row">
                  <div className="courses-form__field">
                    <label htmlFor="course-price">Price</label>

                    <input
                      id="course-price"
                      name="price"
                      type="number"
                      placeholder="0.00"
                      min="0"
                      max="999999"
                      step="0.01"
                      value={formData.price}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  <div className="courses-form__field">
                    <label htmlFor="course-image">Course Image</label>

                    <input
                      id="course-image"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageChange}
                    />

                    <small>
                      JPG, PNG or WEBP. Maximum size: 5 MB.
                    </small>

                    {imagePreview && (
                      <img
                        src={imagePreview}
                        alt="Course preview"
                        style={{
                          width: '100%',
                          maxWidth: '220px',
                          height: '130px',
                          objectFit: 'cover',
                          borderRadius: '10px',
                          marginTop: '10px',
                        }}
                      />
                    )}
                  </div>
                </div>

                <label className="courses-form__publish">
                  <input
                    type="checkbox"
                    name="is_published"
                    checked={formData.is_published}
                    onChange={handleInputChange}
                  />

                  <span>Publish this course immediately</span>
                </label>

                {formError && (
                  <p className="courses-form__error" role="alert">
                    {formError}
                  </p>
                )}

                <div className="courses-form__actions">
                  <button
                    type="button"
                    className="courses-cancel-button"
                    disabled={actionStatus === 'loading'}
                    onClick={closeModal}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="courses-save-button"
                    disabled={
                      actionStatus === 'loading' ||
                      chefs.length === 0 ||
                      categories.length === 0
                    }
                  >
                    {actionStatus === 'loading'
                      ? 'Saving...'
                      : editingCourse
                        ? 'Save Changes'
                        : 'Create Course'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={
          isDeleteAction
            ? 'Delete course?'
            : pendingPublishAction === 'unpublish'
              ? 'Unpublish course?'
              : 'Publish course?'
        }
        message={
          isDeleteAction
            ? `"${pendingCourse?.title ?? ''}" will be permanently deleted. This action cannot be undone.`
            : pendingPublishAction === 'unpublish'
              ? `"${pendingCourse?.title ?? ''}" will be hidden from students until you publish it again.`
              : `"${pendingCourse?.title ?? ''}" will become visible to students.`
        }
        confirmLabel={
          isDeleteAction
            ? 'Delete course'
            : pendingPublishAction === 'unpublish'
              ? 'Unpublish'
              : 'Publish'
        }
        danger={isDeleteAction}
        loading={actionStatus === 'loading'}
        onConfirm={confirmPendingAction}
        onCancel={cancelPendingAction}
      />
    </div>
  )
}

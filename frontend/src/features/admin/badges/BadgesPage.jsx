import { useEffect, useState } from 'react'
import { useAppDispatch, useAppSelector } from '../../../app/hooks'
import {
  fetchBadges,
  createBadge,
  updateBadge,
  deleteBadge,
  clearBadgesError,
} from './badgesSlice'
import AdminPageHeader from '../../../pages/admin/AdminPageHeader'
import ConfirmDialog from '../../../components/ui/ConfirmDialog'
import './BadgesPage.css'

const emptyForm = {
  name: '',
  description: '',
  icon: '🏅',
  type: 'lessons_count',
  threshold: 1,
}

const formatNumber = (number) =>
  new Intl.NumberFormat('en').format(number ?? 0)

export default function BadgesPage() {
  const dispatch = useAppDispatch()

  const {
    badges,
    status,
    actionStatus,
    error,
  } = useAppSelector((state) => state.badges)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingBadge, setEditingBadge] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [badgeToDelete, setBadgeToDelete] = useState(null)

  useEffect(() => {
    dispatch(fetchBadges())
  }, [dispatch])

  const openCreateModal = () => {
    setEditingBadge(null)
    setForm(emptyForm)
    setFormError('')
    dispatch(clearBadgesError())
    setModalOpen(true)
  }

  const openEditModal = (badge) => {
    setEditingBadge(badge)

    setForm({
      name: badge.name ?? '',
      description: badge.description ?? '',
      icon: badge.icon ?? '',
      type: badge.type ?? 'lessons_count',
      threshold: badge.threshold ?? 1,
    })

    setFormError('')
    dispatch(clearBadgesError())
    setModalOpen(true)
  }

  const closeModal = () => {
    if (actionStatus === 'loading') return

    setModalOpen(false)
    setEditingBadge(null)
    setForm(emptyForm)
    setFormError('')
  }

  const handleChange = (event) => {
    const { name, value } = event.target

    setForm((current) => ({
      ...current,
      [name]: name === 'threshold' ? value : value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')

    const threshold = Number(form.threshold)

    if (!form.name.trim()) {
      setFormError('Please enter a badge name.')
      return
    }

    if (!Number.isInteger(threshold) || threshold < 1) {
      setFormError('Threshold must be a whole number greater than zero.')
      return
    }

    const badgeData = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      icon: form.icon.trim() || null,
      type: form.type,
      threshold,
    }

    try {
      if (editingBadge) {
        await dispatch(
          updateBadge({
            badgeId: editingBadge.id,
            badgeData,
          })
        ).unwrap()
      } else {
        await dispatch(createBadge(badgeData)).unwrap()
      }

      closeModal()
    } catch (requestError) {
      setFormError(
        requestError?.message ?? 'Something went wrong. Please try again.'
      )
    }
  }

  const handleDelete = (badge) => {
    setBadgeToDelete(badge)
  }

  const cancelDelete = () => {
    if (actionStatus === 'loading') return

    setBadgeToDelete(null)
  }

  const confirmDelete = async () => {
    const badge = badgeToDelete

    try {
      await dispatch(deleteBadge(badge.id)).unwrap()
    } catch {
      // The Redux error state displays the API error.
    } finally {
      setBadgeToDelete(null)
    }
  }

  const getTypeLabel = (type) => {
    return type === 'lessons_count' ? 'Lessons completed' : 'Watch minutes'
  }

  return (
    <div className="page badges-page">
      <AdminPageHeader
        title="Badges"
        description="Create and manage achievement badges for your learners."
      />

      <section className="badges-overview">
        <div className="badges-overview__icon">🏆</div>

        <div className="badges-overview__content">
          <span className="badges-overview__label">Total badges</span>
          <strong>{formatNumber(badges.length)}</strong>
          <p>Achievements available on the platform</p>
        </div>

        <button
          type="button"
          className="badges-primary-button"
          onClick={openCreateModal}
        >
          <span>＋</span>
          Create badge
        </button>
      </section>

      <section className="badges-section">
        <div className="badges-section__header">
          <div>
            <h2>All badges</h2>
            <p>Manage achievement requirements and rewards.</p>
          </div>

          <span className="badges-count">
            {formatNumber(badges.length)} badges
          </span>
        </div>

        {error && (
          <div className="badges-error" role="alert">
            {error}
            <button
              type="button"
              onClick={() => dispatch(fetchBadges())}
            >
              Retry
            </button>
          </div>
        )}

        {status === 'loading' && (
          <div className="badges-state">Loading badges...</div>
        )}

        {status === 'failed' && (
          <div className="badges-state">
            Could not load badges.
          </div>
        )}

        {status === 'succeeded' && badges.length === 0 && (
          <div className="badges-empty">
            <span>🏅</span>
            <h3>No badges yet</h3>
            <p>Create your first badge to reward learner achievements.</p>

            <button
              type="button"
              className="badges-primary-button"
              onClick={openCreateModal}
            >
              Create your first badge
            </button>
          </div>
        )}

        {badges.length > 0 && (
          <div className="badges-table-wrapper">
            <table className="badges-table">
              <thead>
                <tr>
                  <th>Badge</th>
                  <th>Achievement</th>
                  <th>Requirement</th>
                  <th>Earned by</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {badges.map((badge) => (
                  <tr key={badge.id}>
                    <td>
                      <div className="badges-name-cell">
                        <span className="badges-item-icon">
                          {badge.icon || '🏅'}
                        </span>

                        <div>
                          <strong>{badge.name}</strong>
                          <span>Badge #{badge.id}</span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="badges-description">
                        {badge.description || 'No description'}
                      </span>
                    </td>

                    <td>
                      <div className="badges-requirement">
                        <strong>
                          {formatNumber(badge.threshold)}
                        </strong>
                        <span>{getTypeLabel(badge.type)}</span>
                      </div>
                    </td>

                    <td>
                      <span className="badges-users-count">
                        {formatNumber(badge.users_count)}
                      </span>
                    </td>

                    <td>
                      <div className="badges-actions">
                        <button
                          type="button"
                          className="badges-action-button"
                          title="Edit badge"
                          aria-label={`Edit ${badge.name}`}
                          onClick={() => openEditModal(badge)}
                        >
                          <span>✎</span>
                        </button>

                        <button
                          type="button"
                          className="badges-action-button badges-action-button--delete"
                          title="Delete badge"
                          aria-label={`Delete ${badge.name}`}
                          onClick={() => handleDelete(badge)}
                        >
                          <span>⌫</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalOpen && (
        <div
          className="badges-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal()
          }}
        >
          <section
            className="badges-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="badges-modal-title"
          >
            <div className="badges-modal__header">
              <div>
                <span className="badges-modal__eyebrow">
                  BADGE MANAGEMENT
                </span>

                <h2 id="badges-modal-title">
                  {editingBadge ? 'Edit badge' : 'Create a badge'}
                </h2>

                <p>
                  Define the achievement learners need to unlock.
                </p>
              </div>

              <button
                type="button"
                className="badges-modal__close"
                onClick={closeModal}
                disabled={actionStatus === 'loading'}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="badges-form-grid">
                <label className="badges-form-field">
                  <span>Badge name *</span>
                  <input
                    type="text"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="e.g. Cooking Beginner"
                    maxLength={100}
                    required
                  />
                </label>

                <label className="badges-form-field">
                  <span>Badge icon</span>
                  <input
                    type="text"
                    name="icon"
                    value={form.icon}
                    onChange={handleChange}
                    placeholder="🏅"
                    maxLength={255}
                  />
                </label>

                <label className="badges-form-field badges-form-field--full">
                  <span>Description</span>
                  <textarea
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    placeholder="Describe what this badge represents..."
                    maxLength={255}
                    rows={3}
                  />
                </label>

                <label className="badges-form-field">
                  <span>Achievement type *</span>
                  <select
                    name="type"
                    value={form.type}
                    onChange={handleChange}
                    required
                  >
                    <option value="lessons_count">
                      Lessons completed
                    </option>
                    <option value="watch_minutes">
                      Watch minutes
                    </option>
                  </select>
                </label>

                <label className="badges-form-field">
                  <span>Required threshold *</span>
                  <input
                    type="number"
                    name="threshold"
                    value={form.threshold}
                    onChange={handleChange}
                    min="1"
                    step="1"
                    required
                  />
                </label>
              </div>

              {formError && (
                <p className="badges-form-error" role="alert">
                  {formError}
                </p>
              )}

              <div className="badges-modal__footer">
                <button
                  type="button"
                  className="badges-cancel-button"
                  onClick={closeModal}
                  disabled={actionStatus === 'loading'}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="badges-primary-button"
                  disabled={actionStatus === 'loading'}
                >
                  {actionStatus === 'loading'
                    ? 'Saving...'
                    : editingBadge
                      ? 'Save changes'
                      : 'Create badge'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(badgeToDelete)}
        title="Delete badge?"
        message={`"${badgeToDelete?.name ?? ''}" will be permanently deleted. Learners who earned it will no longer see it.`}
        confirmLabel="Delete badge"
        loading={actionStatus === 'loading'}
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
      />
    </div>
  )
}

import { useEffect, useState } from 'react'
import { useAppDispatch, useAppSelector } from '../../../app/hooks'
import DataTable from '../../../components/ui/DataTable'
import Button from '../../../components/ui/Button'
import ConfirmDialog from '../../../components/ui/ConfirmDialog'
import {
  fetchUsers,
  fetchUser,
  updateUserRole,
  deleteUser,
  clearSelectedUser,
  clearUsersError,
} from './usersSlice'
import './UsersPage.css'

const USERS_PER_PAGE = 5

export default function UsersPage() {
  const dispatch = useAppDispatch()

  const {
    users,
    selectedUser,
    pagination,
    status,
    actionStatus,
    error,
  } = useAppSelector((state) => state.users)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [page, setPage] = useState(1)
  const [showDetails, setShowDetails] = useState(false)
  const [userToDelete, setUserToDelete] = useState(null)

  // Fetch users from Laravel
  useEffect(() => {
    const params = { page }

    if (search) params.search = search
    if (roleFilter) params.role = roleFilter

    dispatch(fetchUsers(params))
  }, [dispatch, page, search, roleFilter])

  // Frontend pagination
  const totalUsers = pagination?.total ?? users.length
  const totalPages = Math.ceil(users.length / USERS_PER_PAGE)

  const startIndex = (page - 1) * USERS_PER_PAGE

  const displayedUsers = users.slice(
    startIndex,
    startIndex + USERS_PER_PAGE
  )

  // Search
  const handleSearch = (event) => {
    event.preventDefault()
    setPage(1)
    setSearch(searchInput.trim())
  }

  // Reset filters
  const handleReset = () => {
    setSearchInput('')
    setSearch('')
    setRoleFilter('')
    setPage(1)
  }

  // View user details
  const handleViewUser = async (userId) => {
    dispatch(clearSelectedUser())
    setShowDetails(true)
    await dispatch(fetchUser(userId))
  }

  // Update user role
  const handleRoleChange = async (userId, role) => {
    await dispatch(updateUserRole({ userId, role }))
  }

  // Delete user
  const handleDeleteUser = (user) => {
    setUserToDelete(user)
  }

  const cancelDeleteUser = () => {
    if (actionStatus === 'loading') return

    setUserToDelete(null)
  }

  const confirmDeleteUser = async () => {
    const user = userToDelete

    const result = await dispatch(deleteUser(user.id))

    setUserToDelete(null)

    if (result.meta.requestStatus === 'fulfilled') {
      if (users.length === 1 && page > 1) {
        setPage((currentPage) => currentPage - 1)
      }
    }
  }

  // Close details
  const handleCloseDetails = () => {
    setShowDetails(false)
    dispatch(clearSelectedUser())
  }

  // Table columns - ID intentionally removed
  const columns = [
    {
      key: 'name',
      header: 'User',
      render: (user) => (
        <div className="users-user">
          <div className="users-avatar">
            {user.name?.charAt(0).toUpperCase()}
          </div>

          <div className="users-user__info">
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (user) => (
        <span className={`users-role users-role--${user.role}`}>
          {user.role}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: 'Registration Date',
      render: (user) =>
        user.created_at
          ? new Date(user.created_at).toLocaleDateString()
          : '-',
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (user) => (
        <div className="users-actions">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => handleViewUser(user.id)}
          >
            View
          </Button>

          <select
            className="users-role-select"
            value={user.role}
            aria-label={`Change role for ${user.name}`}
            disabled={actionStatus === 'loading'}
            onChange={(event) =>
              handleRoleChange(user.id, event.target.value)
            }
          >
            <option value="student">Student</option>
            <option value="chef">Chef</option>
            <option value="admin">Admin</option>
          </select>

          <Button
            size="sm"
            variant="danger"
            disabled={actionStatus === 'loading'}
            onClick={() => handleDeleteUser(user)}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ]

  const chefsOnPage = users.filter(
    (user) => user.role === 'chef'
  ).length

  const studentsOnPage = users.filter(
    (user) => user.role === 'student'
  ).length

  return (
    <div className="users-page">

      {/* Header */}
      <div className="users-page__header">
        <div>
          <span className="users-page__eyebrow">
            ADMINISTRATION
          </span>
          <h1>Users Management</h1>
          <p>Manage user accounts, roles, and access.</p>
        </div>
      </div>

      {/* Statistics */}
      <div className="users-stats">
        <div className="users-stat-card">
          <div className="users-stat-card__icon users-stat-card__icon--blue">
            U
          </div>
          <div>
            <span>Total Users</span>
            <strong>{totalUsers}</strong>
          </div>
        </div>

        <div className="users-stat-card">
          <div className="users-stat-card__icon users-stat-card__icon--green">
            C
          </div>
          <div>
            <span>Chefs</span>
            <strong>{chefsOnPage}</strong>
          </div>
        </div>

        <div className="users-stat-card">
          <div className="users-stat-card__icon users-stat-card__icon--orange">
            S
          </div>
          <div>
            <span>Students</span>
            <strong>{studentsOnPage}</strong>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="users-toolbar">
        <div className="users-toolbar__heading">
          <div>
            <h2>All Users</h2>
            <p>Search and manage registered accounts.</p>
          </div>
        </div>

        <form className="users-filters" onSubmit={handleSearch}>
          <div className="users-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Search by name or email..."
              value={searchInput}
              onChange={(event) =>
                setSearchInput(event.target.value)
              }
            />
          </div>

          <select
            className="users-filter-select"
            value={roleFilter}
            aria-label="Filter users by role"
            onChange={(event) => {
              setRoleFilter(event.target.value)
              setPage(1)
            }}
          >
            <option value="">All Roles</option>
            <option value="student">Students</option>
            <option value="chef">Chefs</option>
            <option value="admin">Admins</option>
          </select>

          <Button type="submit">Search</Button>

          <Button
            type="button"
            variant="secondary"
            onClick={handleReset}
          >
            Reset
          </Button>
        </form>
      </div>

      {/* Error */}
      {error && (
        <div className="users-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => dispatch(clearUsersError())}
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      {/* Table */}
      <div className="users-table-card">
        <DataTable
          columns={columns}
          data={displayedUsers}
          loading={status === 'loading'}
          emptyMessage="No users match your search."
          pagination={
            totalPages > 1
              ? {
                  page,
                  lastPage: totalPages,
                  onPageChange: setPage,
                }
              : undefined
          }
        />
      </div>

      {/* User Details */}
      {showDetails && (
        <div
          className="users-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleCloseDetails()
            }
          }}
        >
          <div
            className="users-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="users-modal-title"
          >
            <div className="users-modal__header">
              <div>
                <span className="users-page__eyebrow">
                  USER PROFILE
                </span>
                <h2 id="users-modal-title">User Details</h2>
              </div>

              <button
                type="button"
                className="users-modal__close"
                onClick={handleCloseDetails}
                aria-label="Close details"
              >
                ×
              </button>
            </div>

            {!selectedUser ? (
              <p className="users-modal__loading">
                Loading user details...
              </p>
            ) : (
              <div className="users-details">
                <div className="users-details__avatar">
                  {selectedUser.name?.charAt(0).toUpperCase()}
                </div>

                <h3>{selectedUser.name}</h3>

                <span
                  className={`users-role users-role--${selectedUser.role}`}
                >
                  {selectedUser.role}
                </span>

                <div className="users-details__list">
                  <div>
                    <span>Email</span>
                    <strong>{selectedUser.email}</strong>
                  </div>

                  <div>
                    <span>Registered</span>
                    <strong>
                      {selectedUser.created_at
                        ? new Date(
                            selectedUser.created_at
                          ).toLocaleDateString()
                        : '-'}
                    </strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(userToDelete)}
        title="Delete user?"
        message={`${userToDelete?.name ?? 'This user'}'s account will be permanently deleted. This action cannot be undone.`}
        confirmLabel="Delete user"
        loading={actionStatus === 'loading'}
        onConfirm={confirmDeleteUser}
        onCancel={cancelDeleteUser}
      />
    </div>
  )
}

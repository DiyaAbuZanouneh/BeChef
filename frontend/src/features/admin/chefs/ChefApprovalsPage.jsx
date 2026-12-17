
import { useEffect, useState } from 'react'
import { Eye, Check, X } from 'lucide-react'

import { useAppDispatch, useAppSelector } from '../../../app/hooks'
import DataTable from '../../../components/ui/DataTable'
import Button from '../../../components/ui/Button'

import {
  fetchPendingChefs,
  fetchChef,
  approveChef,
  rejectChef,
  clearSelectedChef,
  clearChefsError,
} from './chefsSlice'

import './ChefApprovalsPage.css'

function ChefApprovalsPage() {
  const dispatch = useAppDispatch()

  const {
    chefs,
    selectedChef,
    status,
    actionStatus,
    error,
  } = useAppSelector((state) => state.adminChefs)

  const [showDetails, setShowDetails] = useState(false)
  const [showRejectForm, setShowRejectForm] = useState(false)
  const [selectedChefId, setSelectedChefId] = useState(null)
  const [rejectReason, setRejectReason] = useState('')

  useEffect(() => {
    dispatch(fetchPendingChefs())
  }, [dispatch])

  const handleViewDetails = (chef) => {
    dispatch(clearSelectedChef())
    setSelectedChefId(chef.id)
    setShowDetails(true)
    dispatch(fetchChef(chef.id))
  }

  const handleCloseDetails = () => {
    setShowDetails(false)
    setSelectedChefId(null)
    dispatch(clearSelectedChef())
  }

  const handleApprove = (chef) => {
    const chefName = chef.user?.name || 'this chef'

    if (!window.confirm(`Are you sure you want to approve ${chefName}?`)) {
      return
    }

    dispatch(approveChef(chef.id))
  }

  const handleOpenRejectForm = (chef) => {
    setSelectedChefId(chef.id)
    setRejectReason('')
    setShowRejectForm(true)
    dispatch(clearChefsError())
  }

  const handleCloseRejectForm = () => {
    setShowRejectForm(false)
    setSelectedChefId(null)
    setRejectReason('')
  }

  const handleReject = async (event) => {
    event.preventDefault()

    if (!rejectReason.trim()) return

    const result = await dispatch(
      rejectChef({
        chefId: selectedChefId,
        rejectReason: rejectReason.trim(),
      })
    )

    if (rejectChef.fulfilled.match(result)) {
      handleCloseRejectForm()
    }
  }

  const columns = [
    {
      key: 'name',
      header: 'Chef Name',
      render: (chef) => chef.user?.name || '-',
    },
    {
      key: 'email',
      header: 'Email',
      render: (chef) => chef.user?.email || '-',
    },
    {
      key: 'specialty',
      header: 'Specialty',
      render: (chef) => chef.specialty || '-',
    },
    {
      key: 'created_at',
      header: 'Application Date',
      render: (chef) =>
        chef.created_at
          ? new Date(chef.created_at).toLocaleDateString()
          : '-',
    },
    {
      key: 'status',
      header: 'Status',
      render: () => (
        <span className="chef-status chef-status-pending">
          Pending
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (chef) => (
        <div className="chef-actions">
          <button
            type="button"
            className="chef-icon-btn chef-view-btn"
            title="View Details"
            aria-label="View Details"
            onClick={() => handleViewDetails(chef)}
          >
            <Eye size={18} strokeWidth={2} />
          </button>

          <button
            type="button"
            className="chef-icon-btn chef-approve-btn"
            title="Approve"
            aria-label="Approve"
            disabled={actionStatus === 'loading'}
            onClick={() => handleApprove(chef)}
          >
            <Check size={18} strokeWidth={2.5} />
          </button>

          <button
            type="button"
            className="chef-icon-btn chef-reject-btn"
            title="Reject"
            aria-label="Reject"
            disabled={actionStatus === 'loading'}
            onClick={() => handleOpenRejectForm(chef)}
          >
            <X size={18} strokeWidth={2.5} />
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="chef-approvals-page">
      <div className="chef-page-header">
        <div>
          <h1>Chef Approvals</h1>
          <p>Review and manage chef registration applications.</p>
        </div>

        <Button
          variant="secondary"
          onClick={() => dispatch(fetchPendingChefs())}
          disabled={status === 'loading'}
        >
          Refresh
        </Button>
      </div>

      <div className="chef-summary-card">
        <div>
          <span>Pending Applications</span>
          <h2>{chefs.length}</h2>
        </div>
      </div>

      {error && (
        <div className="chef-error-message">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => dispatch(clearChefsError())}
            aria-label="Close error"
          >
            ×
          </button>
        </div>
      )}

      <div className="chef-table-container">
        <DataTable
          columns={columns}
          data={chefs}
          rowKey="id"
          loading={status === 'loading'}
          emptyMessage="There are no pending chef applications."
        />
      </div>

      {showDetails && (
        <div
          className="chef-modal-overlay"
          onClick={handleCloseDetails}
        >
          <div
            className="chef-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="chef-modal-header">
              <h2>Chef Application Details</h2>

              <button
                type="button"
                className="chef-modal-close"
                onClick={handleCloseDetails}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            {!selectedChef || selectedChef.id !== selectedChefId ? (
              <p className="chef-loading-text">
                Loading chef details...
              </p>
            ) : (
              <div className="chef-details">
                <div className="chef-detail-item">
                  <span>Full Name</span>
                  <strong>{selectedChef.user?.name || '-'}</strong>
                </div>

                <div className="chef-detail-item">
                  <span>Email</span>
                  <strong>{selectedChef.user?.email || '-'}</strong>
                </div>

                <div className="chef-detail-item">
                  <span>Specialty</span>
                  <strong>{selectedChef.specialty || '-'}</strong>
                </div>

                <div className="chef-detail-item">
                  <span>Bio</span>
                  <p>{selectedChef.bio || 'No bio provided.'}</p>
                </div>

                <div className="chef-detail-item">
                  <span>Certificate File</span>
                  <strong>
                    {selectedChef.certificate_file || 'No certificate provided.'}
                  </strong>
                </div>

                <div className="chef-detail-item">
                  <span>Application Date</span>
                  <strong>
                    {selectedChef.created_at
                      ? new Date(selectedChef.created_at).toLocaleDateString()
                      : '-'}
                  </strong>
                </div>

                <div className="chef-detail-item">
                  <span>Status</span>
                  <strong>{selectedChef.status || '-'}</strong>
                </div>
              </div>
            )}

            <div className="chef-modal-footer">
              <Button
                variant="secondary"
                onClick={handleCloseDetails}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {showRejectForm && (
        <div
          className="chef-modal-overlay"
          onClick={handleCloseRejectForm}
        >
          <div
            className="chef-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="chef-modal-header">
              <h2>Reject Chef Application</h2>

              <button
                type="button"
                className="chef-modal-close"
                onClick={handleCloseRejectForm}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleReject}>
              <div className="chef-form-group">
                <label htmlFor="reject_reason">
                  Reason for rejection
                </label>

                <textarea
                  id="reject_reason"
                  name="reject_reason"
                  rows="5"
                  value={rejectReason}
                  onChange={(event) => setRejectReason(event.target.value)}
                  placeholder="Explain why this application is being rejected..."
                  required
                  maxLength={1000}
                />
              </div>

              {error && (
                <div className="chef-error-message">
                  {error}
                </div>
              )}

              <div className="chef-modal-footer">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleCloseRejectForm}
                >
                  Cancel
                </Button>

                <Button
                  type="submit"
                  variant="danger"
                  disabled={
                    actionStatus === 'loading' || !rejectReason.trim()
                  }
                >
                  {actionStatus === 'loading'
                    ? 'Rejecting...'
                    : 'Confirm Rejection'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default ChefApprovalsPage

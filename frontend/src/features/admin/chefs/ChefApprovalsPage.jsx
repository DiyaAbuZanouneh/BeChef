
import { useEffect, useState } from 'react'
import { useAppDispatch, useAppSelector } from '../../../app/hooks'
import { Button, DataTable, FormInput, Modal, notify } from '../../../components/ui'
import AdminPageHeader from '../../../pages/admin/AdminPageHeader'
import { storageUrl } from '../../../utils/url'
import {
  approveChef,
  fetchPendingChefs,
  rejectChef,
  selectChefApprovals,
} from './chefsSlice'
import './ChefApprovalsPage.css'

const submittedDateFormatter = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

function formatSubmittedDate(value) {
  if (!value) return 'Not available'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Not available'
  }

  return submittedDateFormatter.format(date)
}

export default function ChefApprovalsPage() {
  const dispatch = useAppDispatch()
  const { items, status, error } = useAppSelector(selectChefApprovals)

  const [selected, setSelected] = useState(null)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [decisionError, setDecisionError] = useState(null)

  useEffect(() => {
    dispatch(fetchPendingChefs())
  }, [dispatch])

  function openRequest(request) {
    setSelected(request)
    setRejecting(false)
    setReason('')
    setDecisionError(null)
  }

  async function submitDecision(action) {
    setSaving(true)
    setDecisionError(null)

    try {
      const response = await dispatch(action).unwrap()
      setSelected(null)
      dispatch(fetchPendingChefs())
      notify.success(response.message)
    } catch (failure) {
      setDecisionError(failure)

      if (failure.status === 422 && !failure.errors?.reject_reason) {
        dispatch(fetchPendingChefs())
      }
    } finally {
      setSaving(false)
    }
  }

  function submitRejection(event) {
    event.preventDefault()

    if (!saving && reason.trim()) {
      submitDecision(
        rejectChef({
          id: selected.id,
          reason: reason.trim(),
        })
      )
    }
  }

  const columns = [
    {
      key: 'name',
      header: 'Applicant',
      render: ({ user }) => (
        <div className="chef-applicant">
          <div className="chef-applicant__avatar">
            {user?.name?.charAt(0)?.toUpperCase() || '?'}
          </div>
          <div className="chef-applicant__details">
            <strong>{user?.name || 'Unknown applicant'}</strong>
            <span>{user?.email || 'No email provided'}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'specialty',
      header: 'Specialty',
      render: ({ specialty }) => (
        <span className="chef-specialty">
          {specialty || 'Not specified'}
        </span>
      ),
    },
    {
      key: 'created_at',
      header: 'Submitted Date',
      render: ({ created_at }) => (
        <span>
          {formatSubmittedDate(created_at)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (request) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => openRequest(request)}
        >
          Review request <span className="chef-review-arrow">→</span>
        </Button>
      ),
    },
  ]

  const certificate = storageUrl(selected?.certificate_file)

  return (
    <div className="page chef-requests-page">
      <AdminPageHeader
        title="Chef requests"
        description="Review pending applications to teach on BeChef."
      />

      <section className="chef-requests-summary">
        <div className="chef-summary-icon">♨</div>
        <div className="chef-summary-info">
          <span>Pending applications</span>
          <strong>{items.length}</strong>
          <small>Applications waiting for your review</small>
        </div>
        <div className="chef-summary-status">
          <span className="chef-status-dot" />
          Awaiting review
        </div>
      </section>

      <section className="chef-requests-section">
        <div className="chef-requests-heading">
          <div>
            <h2>Applications</h2>
            <p>Manage chef applications and review their information.</p>
          </div>
          <span className="chef-requests-count">
            {items.length} {items.length === 1 ? 'request' : 'requests'}
          </span>
        </div>

        {status === 'failed' ? (
          <div className="chef-requests-error">
            <span>Unable to load chef requests.</span>
            <p role="alert">{error?.message}</p>
            <Button
              variant="secondary"
              onClick={() => dispatch(fetchPendingChefs())}
            >
              Try again
            </Button>
          </div>
        ) : (
          <div className="chef-requests-table">
            <DataTable
              columns={columns}
              data={items}
              loading={status === 'idle' || status === 'loading'}
              emptyMessage="No pending chef requests."
            />
          </div>
        )}
      </section>

      {selected && (
        <Modal
          open
          title={selected.user?.name ?? 'Chef application'}
          onClose={() => {
            if (!saving) setSelected(null)
          }}
        >
          <div className="stack chef-review-modal">
            <div className="chef-review-profile">
              <div className="chef-review-avatar">
                {selected.user?.name?.charAt(0)?.toUpperCase() || '?'}
              </div>
              <div>
                <strong>{selected.user?.name || 'Chef applicant'}</strong>
                <span>{selected.user?.email || 'No email provided'}</span>
              </div>
            </div>

            <div className="chef-review-information">
              <div className="chef-review-field">
                <span>Specialty</span>
                <strong>{selected.specialty || 'Not specified'}</strong>
              </div>

              <div className="chef-review-field">
                <span>Biography</span>
                <p>{selected.bio || 'No biography provided.'}</p>
              </div>

              <div className="chef-review-field">
                <span>Certificate</span>
                {certificate ? (
                  <a href={certificate} target="_blank" rel="noreferrer">
                    View uploaded certificate ↗
                  </a>
                ) : (
                  <p>No certificate uploaded.</p>
                )}
              </div>
            </div>

            {decisionError && (
              <p role="alert" className="field__error">
                {decisionError.message}
              </p>
            )}

            {rejecting ? (
              <form className="stack" onSubmit={submitRejection}>
                <FormInput
                  as="textarea"
                  label="Reason for rejection"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  error={decisionError?.errors?.reject_reason?.[0]}
                  maxLength={1000}
                  required
                  disabled={saving}
                />

                <div className="chef-modal-actions">
                  <Button
                    variant="secondary"
                    disabled={saving}
                    onClick={() => {
                      setRejecting(false)
                      setDecisionError(null)
                    }}
                  >
                    Back
                  </Button>

                  <Button
                    type="submit"
                    variant="danger"
                    loading={saving}
                    disabled={!reason.trim()}
                  >
                    Reject application
                  </Button>
                </div>
              </form>
            ) : (
              <div className="chef-modal-actions">
                <Button
                  variant="secondary"
                  disabled={saving}
                  onClick={() => {
                    setRejecting(true)
                    setDecisionError(null)
                  }}
                >
                  Reject
                </Button>

                <Button
                  loading={saving}
                  onClick={() => submitDecision(approveChef(selected.id))}
                >
                  Approve application
                </Button>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}

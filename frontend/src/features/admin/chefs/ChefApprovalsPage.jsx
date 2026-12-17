import { useEffect, useState } from 'react'
import { useAppDispatch, useAppSelector } from '../../../app/hooks'
import { Button, DataTable, FormInput, Modal, notify } from '../../../components/ui'
import AdminPageHeader from '../../../pages/admin/AdminPageHeader'
import { storageUrl } from '../../../utils/url'
import { approveChef, fetchPendingChefs, rejectChef, selectChefApprovals } from './chefsSlice'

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
    if (!saving && reason.trim()) submitDecision(rejectChef({ id: selected.id, reason: reason.trim() }))
  }

  const columns = [
    { key: 'name', header: 'Applicant', render: ({ user }) => user?.name },
    { key: 'specialty', header: 'Specialty', render: ({ specialty }) => specialty || '—' },
    {
      key: 'actions', header: 'Actions',
      render: (request) => <Button size="sm" variant="secondary" onClick={() => openRequest(request)}>Review request</Button>,
    },
  ]
  const certificate = storageUrl(selected?.certificate_file)

  return (
    <div className="page">
      <AdminPageHeader title="Chef requests" description="Review pending applications to teach on BeChef." />
      {status === 'failed' ? (
        <div className="row">
          <p role="alert">{error.message}</p>
          <Button variant="secondary" onClick={() => dispatch(fetchPendingChefs())}>Try again</Button>
        </div>
      ) : (
        <DataTable columns={columns} data={items} loading={status === 'idle' || status === 'loading'} emptyMessage="No pending chef requests." />
      )}

      {selected && (
        <Modal
          open
          title={selected.user?.name ?? 'Chef application'}
          onClose={() => { if (!saving) setSelected(null) }}
        >
          <div className="stack">
            {selected.user?.email && <p className="text-muted">{selected.user.email}</p>}
            {selected.specialty && <p>{selected.specialty}</p>}
            {selected.bio && <p>{selected.bio}</p>}
            {certificate && <p><a href={certificate} target="_blank" rel="noreferrer">View certificate</a></p>}
            {decisionError && <p role="alert" className="field__error">{decisionError.message}</p>}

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
                <div className="row">
                  <Button variant="secondary" disabled={saving} onClick={() => { setRejecting(false); setDecisionError(null) }}>Back</Button>
                  <Button type="submit" variant="danger" loading={saving} disabled={!reason.trim()}>Reject application</Button>
                </div>
              </form>
            ) : (
              <div className="row">
                <Button variant="secondary" disabled={saving} onClick={() => { setRejecting(true); setDecisionError(null) }}>Reject</Button>
                <Button loading={saving} onClick={() => submitDecision(approveChef(selected.id))}>Approve application</Button>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}

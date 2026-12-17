import { useState } from 'react'
import { useAppDispatch } from '../../app/hooks'
import { Button, ConfirmDialog, FormInput, Modal, notify } from '../../components/ui'
import { selectContactMessages } from '../../features/contactReviews/contactReviewsSelectors'
import { deleteContactMessage, fetchContactMessages, markContactMessageRead } from '../../features/contactReviews/contactReviewsSlice'
import useAdminCollection from '../../features/contactReviews/useAdminCollection'
import ModerationTable, { RecordDate } from './ModerationTable'

export default function AdminMessages() {
  const dispatch = useAppDispatch()
  const [unread, setUnread] = useState(false)
  const [selected, setSelected] = useState(null)
  const [reading, setReading] = useState(false)
  const [readError, setReadError] = useState(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const messages = useAdminCollection(fetchContactMessages, selectContactMessages, unread)

  async function markRead(message) {
    setReading(true)
    setReadError(null)
    try {
      const updated = await dispatch(markContactMessageRead(message.id)).unwrap()
      setSelected(updated)
      messages.reload()
    } catch (error) {
      setReadError(error.message)
    } finally {
      setReading(false)
    }
  }

  function openMessage(message) {
    setSelected(message)
    setReadError(null)
    if (!message.is_read) markRead(message)
  }

  async function removeMessage() {
    setDeleting(true)
    try {
      await dispatch(deleteContactMessage(selected.id)).unwrap()
      setConfirmingDelete(false)
      setSelected(null)
      messages.reload()
      notify.success('Message deleted.')
    } catch (error) {
      notify.error(error.message)
    } finally {
      setDeleting(false)
    }
  }

  const columns = [
    {
      key: 'subject', header: 'Subject',
      render: (message) => (
        <span className={message.is_read ? undefined : 'moderation__unread'}>{message.subject || '(No subject)'}</span>
      ),
    },
    { key: 'name', header: 'From' },
    { key: 'is_read', header: 'Status', render: (message) => message.is_read ? 'Read' : 'Unread' },
    { key: 'created_at', header: 'Received', render: (message) => <RecordDate value={message.created_at} /> },
    {
      key: 'actions', header: 'Actions',
      render: (message) => <Button size="sm" variant="secondary" onClick={() => openMessage(message)}>Open</Button>,
    },
  ]

  return (
    <div className="page">
      <h1 className="page__title">Messages</h1>
      <div className="stack">
        <div className="moderation__filter">
          <FormInput as="select" label="Show messages" value={unread ? 'unread' : 'all'} onChange={(event) => setUnread(event.target.value === 'unread')}>
            <option value="all">All messages</option>
            <option value="unread">Unread only</option>
          </FormInput>
        </div>
        <ModerationTable columns={columns} collection={messages} emptyMessage={unread ? 'No unread messages.' : 'No messages yet.'} />
      </div>

      {selected && (
        <Modal
          open={!confirmingDelete}
          onClose={() => { if (!reading) setSelected(null) }}
          title={selected.subject || '(No subject)'}
          footer={
            <Button variant="danger" disabled={reading} onClick={() => setConfirmingDelete(true)}>Delete message</Button>
          }
        >
          <div className="stack moderation__details">
            <p>{selected.name} <span className="text-muted">({selected.email})</span></p>
            <p className="text-muted"><RecordDate value={selected.created_at} /></p>
            <p className="moderation__text">{selected.message}</p>
            {reading && <p role="status">Marking as read…</p>}
            {readError && (
              <div className="moderation__error row">
                <p role="alert">{readError}</p>
                <Button size="sm" variant="secondary" onClick={() => markRead(selected)}>Try again</Button>
              </div>
            )}
          </div>
        </Modal>
      )}

      <ConfirmDialog
        open={confirmingDelete}
        title="Delete message?"
        message="The message will be permanently removed from the inbox."
        confirmLabel="Delete message"
        loading={deleting}
        onCancel={() => { if (!deleting) setConfirmingDelete(false) }}
        onConfirm={removeMessage}
      />
    </div>
  )
}

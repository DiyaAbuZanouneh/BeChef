import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAppDispatch } from '../../app/hooks'
import { Button, ConfirmDialog, Modal, notify } from '../../components/ui'
import { selectContactMessages } from '../../features/contactReviews/contactReviewsSelectors'
import { deleteContactMessage, fetchContactMessages, markContactMessageRead } from '../../features/contactReviews/contactReviewsSlice'
import useAdminCollection from '../../features/contactReviews/useAdminCollection'
import AdminPageHeader from './AdminPageHeader'
import ModerationTable, { RecordDate, RecordIdentity } from './ModerationTable'

function ReadStatus({ isRead }) {
  return (
    <span className={`moderation__badge${isRead ? '' : ' moderation__badge--unread'}`}>
      {isRead ? 'Read' : 'Unread'}
    </span>
  )
}

export default function AdminMessages() {
  const dispatch = useAppDispatch()
  const [searchParams, setSearchParams] = useSearchParams()
  const unread = searchParams.get('unread') === '1'
  const [selected, setSelected] = useState(null)
  const [reading, setReading] = useState(false)
  const [readError, setReadError] = useState(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const messages = useAdminCollection(fetchContactMessages, selectContactMessages, unread)

  function changeFilter(showUnread) {
    if (showUnread === unread) return

    const params = new URLSearchParams(searchParams)
    if (showUnread) {
      params.set('unread', '1')
    } else {
      params.delete('unread')
    }
    setSearchParams(params)
  }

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
      key: 'subject', header: 'Message',
      render: (message) => (
        <div className="moderation__record">
          <strong className={message.is_read ? 'moderation__subject' : 'moderation__subject moderation__unread'}>{message.subject || '(No subject)'}</strong>
          <span className="moderation__mobile-detail">{message.name}</span>
          <p className="moderation__excerpt">{message.message}</p>
        </div>
      ),
    },
    { key: 'name', header: 'From', render: (message) => <RecordIdentity name={message.name} /> },
    {
      key: 'is_read', header: 'Status',
      render: (message) => <ReadStatus isRead={message.is_read} />,
    },
    { key: 'created_at', header: 'Received', render: (message) => <RecordDate value={message.created_at} dateOnly /> },
    {
      key: 'actions', header: 'Actions',
      render: (message) => <Button className="moderation__row-action" size="sm" variant="secondary" onClick={() => openMessage(message)}>Open</Button>,
    },
  ]

  return (
    <div className="page moderation-page">
      <AdminPageHeader title="Messages" description="Manage inquiries sent through BeChef’s contact form." />
      <ModerationTable
        columns={columns}
        collection={messages}
        recordLabel="message"
        emptyMessage={unread ? 'No unread messages.' : 'No messages yet.'}
        filter={
          <div className="moderation__filter" role="group" aria-label="Show messages">
            <Button variant="ghost" size="sm" aria-pressed={!unread} onClick={() => changeFilter(false)}>All messages</Button>
            <Button variant="ghost" size="sm" aria-pressed={unread} onClick={() => changeFilter(true)}>Unread only</Button>
          </div>
        }
      />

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
            <div className="moderation__metadata">
              <RecordIdentity name={selected.name} detail={selected.email} />
              <div className="moderation__detail-aside">
                <ReadStatus isRead={selected.is_read} />
                <RecordDate value={selected.created_at} />
              </div>
            </div>
            <div className="moderation__body-copy">
              <h3>Message</h3>
              <p className="moderation__text">{selected.message}</p>
            </div>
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

import { useState } from 'react'
import { useAppDispatch } from '../../app/hooks'
import { Button, ConfirmDialog, Modal, notify } from '../../components/ui'
import { selectAdminReviews } from '../../features/contactReviews/contactReviewsSelectors'
import { deleteAdminReview, fetchAdminReviews } from '../../features/contactReviews/contactReviewsSlice'
import useAdminCollection from '../../features/contactReviews/useAdminCollection'
import ModerationTable, { RecordDate } from './ModerationTable'

export default function AdminReviews() {
  const dispatch = useAppDispatch()
  const [selected, setSelected] = useState(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const reviews = useAdminCollection(fetchAdminReviews, selectAdminReviews)

  async function removeReview() {
    setDeleting(true)
    try {
      await dispatch(deleteAdminReview(selected.id)).unwrap()
      setConfirmingDelete(false)
      setSelected(null)
      reviews.reload()
      notify.success('Review deleted.')
    } catch (error) {
      notify.error(error.message)
    } finally {
      setDeleting(false)
    }
  }

  const columns = [
    { key: 'student_name', header: 'Student' },
    { key: 'course_title', header: 'Course' },
    { key: 'rating', header: 'Rating', render: ({ rating }) => `${rating} / 5` },
    { key: 'created_at', header: 'Posted', render: (review) => <RecordDate value={review.created_at} /> },
    {
      key: 'actions', header: 'Actions',
      render: (review) => <Button size="sm" variant="secondary" onClick={() => setSelected(review)}>View</Button>,
    },
  ]

  return (
    <div className="page">
      <h1 className="page__title">Reviews</h1>
      <ModerationTable columns={columns} collection={reviews} emptyMessage="No reviews yet." />

      {selected && (
        <Modal
          open={!confirmingDelete}
          onClose={() => setSelected(null)}
          title={selected.course_title}
          footer={<Button variant="danger" onClick={() => setConfirmingDelete(true)}>Delete review</Button>}
        >
          <div className="stack moderation__details">
            <p>{selected.student_name} <span className="text-muted">({selected.rating} / 5)</span></p>
            <p className="text-muted"><RecordDate value={selected.created_at} /></p>
            <p className="moderation__text">{selected.comment || 'No written comment.'}</p>
          </div>
        </Modal>
      )}

      <ConfirmDialog
        open={confirmingDelete}
        title="Delete review?"
        message="This review will be permanently removed from the course."
        confirmLabel="Delete review"
        loading={deleting}
        onCancel={() => { if (!deleting) setConfirmingDelete(false) }}
        onConfirm={removeReview}
      />
    </div>
  )
}

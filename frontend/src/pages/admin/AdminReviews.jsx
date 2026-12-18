import { useState } from 'react'
import { useAppDispatch } from '../../app/hooks'
import { Button, ConfirmDialog, Modal, notify } from '../../components/ui'
import { selectAdminReviews } from '../../features/contactReviews/contactReviewsSelectors'
import { deleteAdminReview, fetchAdminReviews } from '../../features/contactReviews/contactReviewsSlice'
import useAdminCollection from '../../features/contactReviews/useAdminCollection'
import AdminPageHeader from './AdminPageHeader'
import ModerationTable, { RecordDate, RecordIdentity } from './ModerationTable'

function ReviewRating({ rating }) {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return <span className="text-muted">Not rated</span>

  return (
    <span className="moderation__rating">
      <span className="moderation__stars" aria-hidden="true">
        {'★'.repeat(rating)}<span>{'☆'.repeat(5 - rating)}</span>
      </span>
      <span>{rating} / 5</span>
    </span>
  )
}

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
    {
      key: 'course_title', header: 'Course feedback',
      render: (review) => (
        <div className="moderation__record">
          <strong className="moderation__subject">{review.course_title}</strong>
          <span className="moderation__mobile-detail">{review.student_name}</span>
          <p className="moderation__excerpt">{review.comment || 'No written comment.'}</p>
        </div>
      ),
    },
    { key: 'student_name', header: 'Student', render: (review) => <RecordIdentity name={review.student_name} /> },
    { key: 'rating', header: 'Rating', render: ({ rating }) => <ReviewRating rating={rating} /> },
    { key: 'created_at', header: 'Posted', render: (review) => <RecordDate value={review.created_at} dateOnly /> },
    {
      key: 'actions', header: 'Actions',
      render: (review) => <Button className="moderation__row-action" size="sm" variant="secondary" onClick={() => setSelected(review)}>View</Button>,
    },
  ]

  return (
    <div className="page moderation-page">
      <AdminPageHeader title="Reviews" description="Read course feedback and remove reviews that violate your guidelines." />
      <ModerationTable columns={columns} collection={reviews} recordLabel="review" emptyMessage="No reviews yet." />

      {selected && (
        <Modal
          open={!confirmingDelete}
          onClose={() => setSelected(null)}
          title={selected.course_title}
          footer={<Button variant="danger" onClick={() => setConfirmingDelete(true)}>Delete review</Button>}
        >
          <div className="stack moderation__details">
            <div className="moderation__metadata">
              <RecordIdentity name={selected.student_name} />
              <div className="moderation__detail-aside">
                <ReviewRating rating={selected.rating} />
                <RecordDate value={selected.created_at} />
              </div>
            </div>
            <div className="moderation__body-copy">
              <h3>Written feedback</h3>
              <p className="moderation__text">{selected.comment || 'No written comment.'}</p>
            </div>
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

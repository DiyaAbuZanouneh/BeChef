import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Modal } from '../../components/ui'
import { useAppDispatch } from '../../app/hooks'
import { fetchChefCourses } from '../../features/chefCourses/chefCoursesSlice'
import { chefCoursesService } from '../../features/chefCourses/chefCoursesService'

const covers = {
  Italian: 'pasta',
  Pastries: 'bread',
  'Middle Eastern': 'mezze',
  Desserts: 'tarts',
  Japanese: 'sushi',
  Healthy: 'salad',
}

export default function CourseCard({ course }) {
  const dispatch = useAppDispatch()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [showDetails, setShowDetails] = useState(false)
  const [failedImage, setFailedImage] = useState(null)
  const image = course.image_url !== failedImage && course.image_url
  const published = course.is_published
  const cover = covers[course.category?.name] || 'mezze'
  const price = Number.isInteger(course.price) ? course.price : course.price.toFixed(2)

  async function changePublication() {
    if (saving) return
    setSaving(true)
    setError('')
    try {
      await chefCoursesService.setPublication(course.id, !published)
      setShowDetails(false)
      dispatch(fetchChefCourses())
    } catch (reason) {
      setError(reason.response?.data?.message || 'Could not update this course. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <article className="chef-course">
      <div className="chef-course__cover">
        {image ? (
          <img src={image} alt="" loading="lazy" onError={() => setFailedImage(image)} />
        ) : (
          <div className="chef-course__fallback" data-cover={cover} />
        )}
        <span className={published ? 'chef-course__status is-published' : 'chef-course__status'}>
          {published ? 'Published' : 'Draft'}
        </span>
      </div>
      <div className="chef-course__body">
        <h2>{course.title}</h2>
        <div className="chef-course__stats">
          <span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="2" y="5" width="14" height="14" rx="3" />
              <path d="m16 10 6-3v10l-6-3" />
            </svg>
            {course.lessons_count} {course.lessons_count === 1 ? 'lesson' : 'lessons'}
          </span>
          <span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="9" cy="8" r="4" />
              <path d="M2 21v-1a7 5 0 0 1 14 0v1M16 4a4 4 0 0 1 0 8m2 3q4 1 4 6" />
            </svg>
            {course.enrollments_count} {course.enrollments_count === 1 ? 'student' : 'students'}
          </span>
        </div>
      </div>
      <footer className="chef-course__footer">
        <Link to={'/chef/courses/' + course.id + '/lessons'}>Manage lessons</Link>
        <strong>{course.is_free ? 'Free' : `$${price}`}</strong>
        <Link className="btn btn--secondary" to={`/chef/courses/${course.id}/edit`}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m4 16 13-13 4 4-13 13-5 1zM14 6l4 4" />
          </svg>
          Edit course
        </Link>
        <Button variant="ghost" aria-label={`More about ${course.title}`} aria-haspopup="dialog"
          onClick={() => setShowDetails(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
            <circle cx="5" cy="12" r="1.4" />
            <circle cx="12" cy="12" r="1.4" />
            <circle cx="19" cy="12" r="1.4" />
          </svg>
        </Button>
      </footer>
      <Modal open={showDetails} onClose={() => { if (!saving) setShowDetails(false) }} title={course.title}>
        <div className="stack">
          <p>{course.category?.name} · {published ? 'Published' : 'Draft'}</p>
          <p>{course.description || 'No description yet.'}</p>
          {error && <p role="alert">{error}</p>}
          {!published && course.lessons_count === 0 ? (
            <>
              <p>Add your first lesson to make this draft ready to publish.</p>
              <Link className="btn btn--primary" to={`/chef/courses/${course.id}/lessons`}>Set up first lesson</Link>
            </>
          ) : (
            <>
              <Link to={`/chef/courses/${course.id}/lessons`}>Manage lessons</Link>
              <Button loading={saving} onClick={changePublication}>
                {published ? 'Move to drafts' : 'Publish course'}
              </Button>
            </>
          )}
        </div>
      </Modal>
    </article>
  )
}

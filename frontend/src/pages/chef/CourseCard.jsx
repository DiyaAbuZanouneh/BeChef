import { useState } from 'react'
import { Button, Modal } from '../../components/ui'

const covers = {
  Italian: 'pasta',
  Pastries: 'bread',
  'Middle Eastern': 'mezze',
  Desserts: 'tarts',
  Japanese: 'sushi',
  Healthy: 'salad',
}

export default function CourseCard({ course }) {
  const [showDetails, setShowDetails] = useState(false)
  const [failedImage, setFailedImage] = useState(null)
  const image = course.image_url !== failedImage && course.image_url
  const published = course.is_published
  const cover = covers[course.category?.name] || 'mezze'
  const price = Number.isInteger(course.price) ? course.price : course.price.toFixed(2)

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
        <strong>{course.is_free ? 'Free' : `$${price}`}</strong>
        <Button variant="secondary" disabled title="Course editing is coming soon">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m4 16 13-13 4 4-13 13-5 1zM14 6l4 4" />
          </svg>
          Edit course
        </Button>
        <Button variant="ghost" aria-label={`More about ${course.title}`} aria-haspopup="dialog"
          onClick={() => setShowDetails(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
            <circle cx="5" cy="12" r="1.4" />
            <circle cx="12" cy="12" r="1.4" />
            <circle cx="19" cy="12" r="1.4" />
          </svg>
        </Button>
      </footer>
      <Modal open={showDetails} onClose={() => setShowDetails(false)} title={course.title}>
        <div className="stack">
          <p>{course.category?.name} · {published ? 'Published' : 'Draft'}</p>
          <p>{course.description || 'No description yet.'}</p>
          <p className="text-muted">Course editing, lessons, recipes and publishing are coming soon.</p>
        </div>
      </Modal>
    </article>
  )
}

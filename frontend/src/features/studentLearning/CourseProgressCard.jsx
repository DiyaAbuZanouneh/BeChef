import { Link } from 'react-router-dom'
import { learnPath } from './studentLearningService'
import ReviewAction from '../../components/reviews/ReviewAction'

const ACTION = { not_started: 'Start course', in_progress: 'Continue', completed: 'Review course' }
const BADGE = { not_started: 'Not started', in_progress: 'In progress', completed: 'Completed' }

/** One enrolled course: image, chef, progress bar and the button to open the player. */
export default function CourseProgressCard({ course }) {
  const canOpen = course.available && course.lessons_count > 0

  return (
    <article className="sl-card">
      <div className="sl-card__media">
        {course.image_url ? <img src={course.image_url} alt="" loading="lazy" /> : <span className="sl-card__initial" aria-hidden="true">{course.title.charAt(0).toUpperCase()}</span>}
        <span className={`sl-pill sl-pill--${course.status}`}>{BADGE[course.status]}</span>
      </div>
      <div className="sl-card__body">
        <h3 className="sl-card__title"><Link to={`/courses/${course.id}`}>{course.title}</Link></h3>
        <p className="sl-card__chef">By {course.chef_name}</p>

        <div className="sl-progress" role="img" aria-label={`${course.percentage}% complete`}>
          <span style={{ width: `${course.percentage}%` }} />
        </div>
        <p className="sl-card__meta">
          {course.completed_lessons} of {course.lessons_count} lessons · {course.percentage}%
        </p>

        {canOpen ? (
          <Link className="btn btn--primary btn--sm" to={learnPath(course)}>{ACTION[course.status]}</Link>
        ) : (
          <p className="sl-card__note">{course.available ? 'Lessons are coming soon.' : 'This course is not available right now.'}</p>
        )}
        {course.status === 'completed' && <ReviewAction courseId={course.id} title={course.title} size="sm" />}
      </div>
    </article>
  )
}

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen } from 'lucide-react'
import Loader from '../../components/ui/Loader'
import Button from '../../components/ui/Button'
import CourseProgressCard from '../../features/studentLearning/CourseProgressCard'
import { studentLearningService } from '../../features/studentLearning/studentLearningService'
import '../../features/studentLearning/StudentLearning.css'

const FILTERS = [
  ['', 'All'],
  ['in_progress', 'In progress'],
  ['not_started', 'Not started'],
  ['completed', 'Completed'],
]

export default function StudentCourses() {
  const [filter, setFilter] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState({ status: 'loading', courses: [] })

  useEffect(() => {
    function onPageShow(event) {
      if (event.persisted) setAttempt((n) => n + 1)
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    studentLearningService
      .courses(filter, controller.signal)
      .then((courses) => setState({ status: 'ready', courses }))
      .catch((error) => {
        if (error.name !== 'CanceledError') setState({ status: 'failed', courses: [] })
      })
    return () => controller.abort()
  }, [filter, attempt])

  function choose(value) {
    if (value === filter) return
    setState({ status: 'loading', courses: [] })
    setFilter(value)
  }

  return (
    <div className="page sl-page">
      <header className="sl-head">
        <h1>My courses</h1>
        <p>Pick up where you left off.</p>
      </header>

      <div className="sl-tabs" role="group" aria-label="Filter courses">
        {FILTERS.map(([value, label]) => (
          <button
            key={value || 'all'}
            type="button"
            aria-pressed={filter === value}
            className={`sl-tab${filter === value ? ' sl-tab--active' : ''}`}
            onClick={() => choose(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {state.status === 'loading' && <Loader label="Loading your courses…" />}
      {state.status === 'failed' && (
        <div className="sl-empty" role="alert">
          <p>Could not load your courses.</p>
          <Button size="sm" onClick={() => { setState({ status: 'loading', courses: [] }); setAttempt((n) => n + 1) }}>Try again</Button>
        </div>
      )}
      {state.status === 'ready' && state.courses.length === 0 && (
        <div className="sl-empty">
          <BookOpen size={32} aria-hidden="true" />
          <p>{filter ? 'No courses in this group.' : 'You have not enrolled in any course yet.'}</p>
          {!filter && <Link className="btn btn--primary" to="/courses">Browse courses</Link>}
        </div>
      )}
      {state.status === 'ready' && state.courses.length > 0 && (
        <div className="sl-grid">
          {state.courses.map((course) => <CourseProgressCard key={course.id} course={course} />)}
        </div>
      )}
    </div>
  )
}

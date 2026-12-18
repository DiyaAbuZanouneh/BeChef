import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, BookOpen, CheckCircle2, ChefHat, GraduationCap, Lightbulb, ListVideo, Pencil, Plus, Star, Users, UtensilsCrossed } from 'lucide-react'
import { useAppSelector } from '../../app/hooks'
import { Button } from '../../components/ui'
import { selectUser } from '../../features/auth/authSelectors'
import { chefDashboardService } from '../../features/chefCourses/chefDashboardService'
import ChefAnalytics, { RecentReviews } from './ChefAnalytics'
import './ChefDashboard.css'

const ATTENTION_LIMIT = 3
const UNPUBLISHED_LABEL = 'This course is not available to new students'

// Counts up once. With reduced motion the final value shows straight away.
function useCountUp(target, precision) {
  const [reduceMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (reduceMotion) return undefined
    let frame
    const start = performance.now()
    const tick = (now) => {
      const progress = Math.min((now - start) / 900, 1)
      const factor = 10 ** precision
      setValue(Math.round(target * (1 - (1 - progress) ** 3) * factor) / factor)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, reduceMotion, precision])

  return reduceMotion ? target : value
}

function StatCard({ icon: Icon, label, value, note, index, suffix = '', precision = 0 }) {
  const shown = useCountUp(value ?? 0, precision)
  return (
    <div className="stat-card fade-in" style={{ '--i': index }}>
      <span className="stat-card__icon"><Icon size={22} aria-hidden="true" /></span>
      <div>
        <p className="stat-card__label">{label}</p>
        <p className="stat-card__value" aria-label={`${label}: ${value === null ? 'Not available' : value + suffix}`}>{value === null ? '—' : shown.toFixed(precision) + suffix}</p>
        {note && <p className="stat-card__note">{note}</p>}
      </div>
    </div>
  )
}

const formatDate = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

// A draft badge explains itself on hover, on keyboard focus and to screen readers.
const StatusPill = ({ published }) => (
  published
    ? <span className="status-pill status-pill--published">Published</span>
    : (
      <span className="status-pill" tabIndex={0} data-tip={UNPUBLISHED_LABEL}>
        Draft<span className="sr-only">. {UNPUBLISHED_LABEL}</span>
      </span>
    )
)

// Icon-only link to one of the course management pages.
function CourseShortcuts({ course }) {
  const shortcuts = [
    { label: 'Edit course', icon: Pencil, to: `/chef/courses/${course.id}/edit` },
    { label: 'Manage lessons', icon: ListVideo, to: `/chef/courses/${course.id}/lessons` },
    { label: 'Manage recipes', icon: UtensilsCrossed, to: `/chef/courses/${course.id}/recipes` },
  ]
  return (
    <div className="shortcuts">
      {shortcuts.map(({ label, icon: Icon, to }) => (
        <Link key={label} className="icon-link" to={to} aria-label={`${label}: ${course.title}`} data-tip={label}>
          <Icon size={18} aria-hidden="true" />
        </Link>
      ))}
    </div>
  )
}

// Things the chef can act on, most urgent first.
function buildAttention(courses) {
  const items = []
  courses.filter((c) => c.lessons_count === 0).forEach((c) => items.push({
    key: `lessons-${c.id}`, icon: AlertTriangle, title: c.title, text: 'Has no lessons yet, so it cannot be published.', action: 'Add lessons', to: `/chef/courses/${c.id}/lessons`,
  }))
  courses.filter((c) => !c.is_published && c.lessons_count > 0).forEach((c) => items.push({
    key: `draft-${c.id}`, icon: AlertTriangle, title: c.title, text: 'Ready but still a draft. New students cannot find it.', action: 'Review and publish', to: '/chef/courses',
  }))
  courses.filter((c) => c.is_published && c.recipes_count === 0).forEach((c) => items.push({
    key: `recipe-${c.id}`, icon: Lightbulb, tip: true, title: c.title, text: 'Suggestion: add a recipe so students can cook along.', action: 'Add a recipe', to: `/chef/courses/${c.id}/recipes`,
  }))
  return items
}

export default function ChefDashboard() {
  const user = useAppSelector(selectUser)
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('loading') // loading | ready | failed
  const [reload, setReload] = useState(0)
  const [showAllAttention, setShowAllAttention] = useState(false)
  const [studentSort, setStudentSort] = useState(null) // null | 'desc' | 'asc'
  const [courseId, setCourseId] = useState('')
  const [days, setDays] = useState(7)

  useEffect(() => {
    const controller = new AbortController()
    chefDashboardService.get(controller.signal, { courseId, days })
      .then((result) => { if (!controller.signal.aborted) { setData(result); setStatus('ready') } })
      .catch((error) => { if (!controller.signal.aborted && error.code !== 'ERR_CANCELED') setStatus('failed') })
    return () => controller.abort()
  }, [reload, courseId, days])

  const courses = data?.courses ?? []
  const isEmpty = status === 'ready' && courses.length === 0
  const analytics = data?.analytics
  const stats = analytics?.stats

  const attention = buildAttention(courses)
  const visibleAttention = showAllAttention ? attention : attention.slice(0, ATTENTION_LIMIT)
  const recent = courses.slice(0, 3) // the API returns the most recently updated first
  const tableCourses = studentSort
    ? [...courses].sort((a, b) => (studentSort === 'desc' ? b.students_count - a.students_count : a.students_count - b.students_count))
    : courses

  const nextSort = { null: 'desc', desc: 'asc', asc: null }
  const SortIcon = studentSort === 'desc' ? ArrowDown : studentSort === 'asc' ? ArrowUp : ArrowUpDown

  return (
    <div className="page chef-dash">
      <header className="chef-dash__welcome fade-in">
        <div>
          <h1>Welcome back, {user?.name}</h1>
          <p>Here is where your courses stand today.</p>
        </div>
        <div className="chef-dash__actions">
          {!isEmpty && <Link className="btn btn--primary" to="/chef/courses/new"><Plus size={18} aria-hidden="true" />Create course</Link>}
          <Link className="btn btn--secondary" to="/chef/courses"><BookOpen size={18} aria-hidden="true" />My courses</Link>
        </div>
      </header>

      {courses.length > 0 && (
        <div className="chef-dash__filters">
          <div><h2>Course analytics</h2><p>Explore enrollment, learning progress and feedback.</p></div>
          <div className="chef-dash__filter-fields">
            <label>Course
              <select value={courseId} onChange={(event) => { setStatus('loading'); setCourseId(event.target.value) }}>
                <option value="">All courses</option>
                {courses.map((course) => <option value={course.id} key={course.id}>{course.title}</option>)}
              </select>
            </label>
            <label>Activity period
              <select value={days} onChange={(event) => { setStatus('loading'); setDays(Number(event.target.value)) }}>
                <option value={7}>Last 7 days</option>
                <option value={30}>Last 30 days</option>
                <option value={90}>Last 90 days</option>
              </select>
            </label>
          </div>
        </div>
      )}

      {status === 'loading' && (
        <div aria-busy="true" className="chef-dash__stats">
          {[1, 2, 3, 4].map((n) => <div key={n} className="dash-skeleton" style={{ height: '7rem' }} />)}
        </div>
      )}

      {status === 'failed' && (
        <div className="chef-dash__panel dash-message" role="alert">
          <h2>Could not load your dashboard</h2>
          <p>Check your connection and try again.</p>
          <Button variant="secondary" onClick={() => { setStatus('loading'); setReload((count) => count + 1) }}>Try again</Button>
        </div>
      )}

      {isEmpty && (
        <div className="chef-dash__panel dash-message">
          <ChefHat size={40} aria-hidden="true" />
          <h2>Create your first course</h2>
          <p>Share your culinary expertise with students. Create a course, add lessons, and publish when you're ready.</p>
          <Link className="btn btn--primary" to="/chef/courses/new">Create course</Link>
        </div>
      )}

      {status === 'ready' && !isEmpty && stats && (
        <>
          <div className="chef-dash__stats">
            <StatCard index={0} icon={BookOpen} label="Published courses" value={stats.published_courses} note={`${stats.draft_courses} draft`} />
            <StatCard index={1} icon={Users} label="Unique students" value={stats.unique_students} note={`${stats.total_enrollments} total enrollments`} />
            <StatCard index={2} icon={GraduationCap} label="Course completion" value={stats.completion_rate} suffix="%" note={stats.eligible_enrollments ? `${stats.completed_enrollments} of ${stats.eligible_enrollments} enrollments` : 'No eligible enrollments yet'} />
            <StatCard index={3} icon={Star} label="Average rating" value={stats.average_rating} suffix=" / 5" precision={1} note={`Based on ${stats.review_count} reviews`} />
          </div>
          <ChefAnalytics analytics={analytics} days={days} />
          <RecentReviews reviews={analytics.recent_reviews} />
        </>
      )}

      {courses.length > 0 && (
        <>
          <section className="chef-dash__section fade-in" style={{ '--i': 4 }} aria-labelledby="attention-h">
            <h2 id="attention-h">Needs your attention</h2>
            <div className="chef-dash__panel">
              {attention.length === 0 ? (
                <p className="attention-ok"><CheckCircle2 size={20} aria-hidden="true" />All caught up. Every course has lessons, is published and has a recipe.</p>
              ) : visibleAttention.map(({ key, icon: Icon, tip, title, text, action, to }) => (
                <div className="attention-item" key={key}>
                  <span className={tip ? 'attention-item__icon attention-item__icon--tip' : 'attention-item__icon'}><Icon size={20} aria-hidden="true" /></span>
                  <div className="attention-item__text"><strong>{title}</strong><span>{text}</span></div>
                  <Link className="btn btn--secondary" to={to}>{action}</Link>
                </div>
              ))}
              {attention.length > ATTENTION_LIMIT && (
                <div className="attention-more">
                  <Button variant="ghost" onClick={() => setShowAllAttention((open) => !open)}>
                    {showAllAttention ? 'Show less' : `View all (${attention.length})`}
                  </Button>
                </div>
              )}
            </div>
          </section>

          <section className="chef-dash__section fade-in" style={{ '--i': 5 }} aria-labelledby="perf-h">
            <h2 id="perf-h">Course performance</h2>
            <div className="chef-dash__panel">
              <table className="perf-table">
                <thead>
                  <tr>
                    <th scope="col">Course</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="num" aria-sort={studentSort === 'desc' ? 'descending' : studentSort === 'asc' ? 'ascending' : 'none'}>
                      <button type="button" className="perf-table__sort" onClick={() => setStudentSort(nextSort[studentSort])}>
                        Students <SortIcon size={14} aria-hidden="true" />
                      </button>
                    </th>
                    <th scope="col" className="num">Lessons</th>
                    <th scope="col" className="num">Recipes</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tableCourses.map((c) => (
                    <tr key={c.id}>
                      <td className="perf-table__title">{c.title}</td>
                      <td data-label="Status"><StatusPill published={c.is_published} /></td>
                      <td className="num" data-label="Students">{c.students_count}</td>
                      <td className="num" data-label="Lessons">{c.lessons_count}</td>
                      <td className="num" data-label="Recipes">{c.recipes_count}</td>
                      <td>
                        <div className="perf-actions"><CourseShortcuts course={c} /></div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="chef-dash__section fade-in" style={{ '--i': 6 }} aria-labelledby="recent-h">
            <h2 id="recent-h">Recently updated</h2>
            <div className="recent-grid">
              {recent.map((c) => (
                <article className="recent-card" key={c.id}>
                  <div className="recent-card__top"><h3>{c.title}</h3><StatusPill published={c.is_published} /></div>
                  <p className="recent-card__date">Updated {formatDate(c.updated_at)}</p>
                  <CourseShortcuts course={c} />
                </article>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}

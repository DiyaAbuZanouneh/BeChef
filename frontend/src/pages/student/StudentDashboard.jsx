import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, BookOpen, CheckCircle2, Clock, GraduationCap, Layers, PlayCircle } from 'lucide-react'
import { useAppSelector } from '../../app/hooks'
import { selectUser } from '../../features/auth/authSelectors'
import Loader from '../../components/ui/Loader'
import Button from '../../components/ui/Button'
import { learnPath, minutesLabel, studentLearningService } from '../../features/studentLearning/studentLearningService'
import '../../features/studentLearning/StudentLearning.css'

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="sl-stat">
      <span className="sl-stat__icon"><Icon size={22} aria-hidden="true" /></span>
      <div>
        <p className="sl-stat__value">{value}</p>
        <p className="sl-stat__label">{label}</p>
      </div>
    </div>
  )
}

function ContinueHero({ course }) {
  return (
    <section className="sl-hero" aria-labelledby="continue-title">
      <div className="sl-hero__text">
        <h2 id="continue-title">Continue learning</h2>
        <p className="sl-hero__course">{course.title}</p>
        <p className="sl-hero__chef">With {course.chef_name}</p>
        <div className="sl-progress sl-progress--light" role="img" aria-label={`${course.percentage}% complete`}>
          <span style={{ width: `${course.percentage}%` }} />
        </div>
        <p className="sl-hero__meta">{course.completed_lessons} of {course.lessons_count} lessons done</p>
        <Link className="btn btn--primary" to={learnPath(course)}><PlayCircle size={18} aria-hidden="true" /> {course.status === 'not_started' ? 'Start course' : 'Resume lesson'}</Link>
      </div>
      <div className="sl-hero__media" aria-hidden="true">
        {course.image_url ? <img src={course.image_url} alt="" /> : <span>{course.title.charAt(0).toUpperCase()}</span>}
      </div>
    </section>
  )
}

export default function StudentDashboard() {
  const user = useAppSelector(selectUser)
  const [state, setState] = useState({ status: 'loading', data: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    studentLearningService
      .dashboard(controller.signal)
      .then((data) => setState({ status: 'ready', data }))
      .catch((error) => {
        if (error.name !== 'CanceledError') setState({ status: 'failed', data: null })
      })
    return () => controller.abort()
  }, [attempt])

  if (state.status === 'loading') return <Loader label="Loading your dashboard…" />
  if (state.status === 'failed') {
    return (
      <div className="sl-empty" role="alert">
        <p>Could not load your dashboard.</p>
        <Button size="sm" onClick={() => { setState({ status: 'loading', data: null }); setAttempt((n) => n + 1) }}>Try again</Button>
      </div>
    )
  }

  const { stats, continue: continueCourse, recent_badges: badges } = state.data

  return (
    <div className="page sl-page">
      <header className="sl-head">
        <h1>Welcome back, {user?.name?.split(' ')[0]}</h1>
        <p>Here is where your learning stands today.</p>
      </header>

      {stats.enrolled === 0 ? (
        <div className="sl-empty">
          <BookOpen size={32} aria-hidden="true" />
          <p>You have not enrolled in any course yet.</p>
          <Link className="btn btn--primary" to="/courses">Browse courses</Link>
        </div>
      ) : (
        continueCourse && <ContinueHero course={continueCourse} />
      )}

      <section className="sl-section" aria-labelledby="stats-title">
        <h2 id="stats-title" className="sl-section__title">Your progress</h2>
        <div className="sl-stats">
          <Stat icon={BookOpen} label="Enrolled courses" value={stats.enrolled} />
          <Stat icon={Layers} label="In progress" value={stats.in_progress} />
          <Stat icon={GraduationCap} label="Courses completed" value={stats.completed_courses} />
          <Stat icon={CheckCircle2} label="Lessons completed" value={stats.lessons_completed} />
          <Stat icon={Clock} label="Time learned" value={minutesLabel(stats.watch_minutes)} />
          <Stat icon={Award} label="Badges earned" value={stats.badges} />
        </div>
      </section>

      {badges.length > 0 && (
        <section className="sl-section" aria-labelledby="badges-title">
          <div className="sl-section__head">
            <h2 id="badges-title">Latest badges</h2>
            <Link to="/student/badges">View all</Link>
          </div>
          <div className="sl-badges">
            {badges.map((badge) => (
              <div className="sl-badge" key={badge.id}>
                <span className="sl-badge__icon"><Award size={20} aria-hidden="true" /></span>
                <span><strong>{badge.name}</strong><small>{badge.description}</small></span>
              </div>
            ))}
          </div>
        </section>
      )}

      {stats.enrolled > 0 && <p><Link className="btn btn--secondary btn--sm" to="/student/courses">See all my courses</Link></p>}
    </div>
  )
}

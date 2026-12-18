import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Loader from '../../components/ui/Loader'
import Button from '../../components/ui/Button'
import { studentLearningService } from '../../features/studentLearning/studentLearningService'
import '../../features/studentLearning/StudentLearning.css'

const UNIT = { lessons_count: 'lessons', watch_minutes: 'minutes' }

function BadgeCard({ badge }) {
  return (
    <article className={`sl-medal${badge.earned ? ' sl-medal--earned' : ''}`}>
      <span className="sl-medal__icon" aria-hidden="true">{badge.icon || '🏅'}</span>
      <h3>{badge.name}</h3>
      <p className="sl-medal__desc">{badge.description}</p>
      {badge.earned ? (
        <p className="sl-medal__state">Earned on {new Date(badge.earned_at).toLocaleDateString('en-US', { dateStyle: 'medium' })}</p>
      ) : (
        <>
          <div className="sl-progress" role="img" aria-label={`${badge.percentage}% of the way there`}>
            <span style={{ width: `${badge.percentage}%` }} />
          </div>
          <p className="sl-medal__state">{badge.progress} / {badge.threshold} {UNIT[badge.type] ?? ''}</p>
        </>
      )}
    </article>
  )
}

export default function MyBadges() {
  const [state, setState] = useState({ status: 'loading', data: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    studentLearningService
      .badges(controller.signal)
      .then((data) => setState({ status: 'ready', data }))
      .catch((error) => {
        if (error.name !== 'CanceledError') setState({ status: 'failed', data: null })
      })
    return () => controller.abort()
  }, [attempt])

  const data = state.data

  return (
    <div className="page sl-page">
      <header className="sl-head">
        <h1>My badges</h1>
        <p>{data ? `${data.earned_count} of ${data.total} earned` : 'Earn badges as you learn.'}</p>
        {data && data.total > 0 && (
          <div className="sl-progress sl-head__bar" role="img" aria-label={`${data.earned_count} of ${data.total} badges earned`}>
            <span style={{ width: `${Math.round((data.earned_count / data.total) * 100)}%` }} />
          </div>
        )}
      </header>

      {state.status === 'loading' && <Loader label="Loading your badges…" />}
      {state.status === 'failed' && (
        <div className="sl-empty" role="alert">
          <p>Could not load your badges.</p>
          <Button size="sm" onClick={() => { setState({ status: 'loading', data: null }); setAttempt((n) => n + 1) }}>Try again</Button>
        </div>
      )}
      {data && data.total === 0 && <div className="sl-empty"><p>No badges are available yet.</p></div>}
      {data && data.total > 0 && (
        <>
          {data.earned_count === 0 && (
            <p className="sl-hint">You have not earned a badge yet. <Link to="/student/courses">Continue a course</Link> to unlock your first one.</p>
          )}
          <div className="sl-medals">
            {data.badges.map((badge) => <BadgeCard key={badge.id} badge={badge} />)}
          </div>
        </>
      )}
    </div>
  )
}

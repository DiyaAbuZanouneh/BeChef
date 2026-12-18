import { Link } from 'react-router-dom'

/**
 * One course card, used by every role.
 * Chef: status badge and counts. Student: progress bar and "Continue learning".
 * `status` is { label, tone }, `lines` are muted text rows, `progress` is 0-100, `action` is { label, to }.
 */
export default function ProfileCourseCard({ title, imageUrl, status, lines = [], progress, action }) {
  return (
    <article className="profile-course">
      <div className="profile-course__thumb">
        {imageUrl
          ? <img src={imageUrl} alt="" />
          : <div className="profile-course__placeholder">No cover yet</div>}
        {status && <span className={`profile-course__status profile-course__status--${status.tone}`}>{status.label}</span>}
      </div>
      <div className="profile-course__body">
        <h3>{title}</h3>
        {lines.map((line) => <p key={line}>{line}</p>)}
        {progress !== undefined && (
          <div className="profile-progress" role="progressbar" aria-label={`${title} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
            <span style={{ width: `${progress}%` }} />
          </div>
        )}
        {action && <Link className="btn btn--secondary btn--sm profile-course__action" to={action.to}>{action.label}</Link>}
      </div>
    </article>
  )
}

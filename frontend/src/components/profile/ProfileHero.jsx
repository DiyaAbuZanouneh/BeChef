import { BadgeCheck, Pencil } from 'lucide-react'
import { Button } from '../ui'
import { initials } from '../../utils/url'

/** Cover, portrait, name and optional verified mark. `compact` gives a smaller neutral cover (no photo). */
export default function ProfileHero({ profile, eyebrow, subtitle, verified, coverUrl, compact, actions, onEdit }) {
  return (
    <header className={compact ? 'profile-hero profile-hero--compact' : 'profile-hero'}>
      <div className="profile-hero__cover" style={coverUrl ? { backgroundImage: `url(${coverUrl})` } : undefined}>
        {(actions || onEdit) && (
          <div className="profile-hero__edit">
            {actions}
            {onEdit && <Button variant="secondary" onClick={onEdit}><Pencil size={16} aria-hidden="true" />Edit profile</Button>}
          </div>
        )}
        <div className="profile-hero__content">
          <div className="profile-hero__portrait">
            {profile.avatar_url
              ? <img src={profile.avatar_url} alt={`Portrait of ${profile.name}`} />
              : <span aria-hidden="true">{initials(profile.name) || '?'}</span>}
          </div>
          <div className="profile-hero__id">
            <span className="profile-hero__eyebrow">{eyebrow}</span>
            <h1 className="profile-hero__name">
              {profile.name}
              {verified && (
                <span className="verified" role="img" aria-label="Verified by BeChef" tabIndex={0} data-tip="Verified by BeChef">
                  <BadgeCheck size={28} aria-hidden="true" />
                </span>
              )}
            </h1>
            {subtitle && <p className="profile-hero__subtitle">{subtitle}</p>}
          </div>
        </div>
      </div>
    </header>
  )
}

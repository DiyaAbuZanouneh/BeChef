import { useState } from 'react'
import coverPhoto from '../../assets/home/preparation.jpg'
import AccountDetails from './AccountDetails'
import ProfileEditForm from './ProfileEditForm'
import ProfileHero from './ProfileHero'
import ProfileStats from './ProfileStats'
import { ROLE_CONFIG } from './roles'
import './profile.css'

/**
 * The profile of the signed-in user, for every role. What differs per role lives in ROLE_CONFIG.
 * Props: profile (must include role), onSave(form) (a promise; reject to keep the form open),
 * onChange(patch) (update part of the profile, used by the chef cover photo).
 */
export default function ProfilePage({ profile, onSave, onChange }) {
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const config = ROLE_CONFIG[profile.role]
  const stats = config.stats?.(profile)

  function startEdit() {
    setErrors({})
    setMessage('')
    setEditing(true)
  }

  async function save(form) {
    setSaving(true)
    setErrors({})
    setMessage('')
    try {
      await onSave(form)
      setEditing(false)
    } catch (error) {
      const data = error.response?.data
      setErrors(data?.errors ?? {})
      setMessage(data?.errors ? '' : data?.message || 'Could not save your profile. Try again.')
    } finally {
      setSaving(false)
    }
  }

  if (editing) {
    return (
      <div className="page profile-page">
        <ProfileEditForm
          profile={profile}
          initialExtra={config.formDefaults?.(profile)}
          ExtraFields={config.EditFields}
          readOnlyNote={config.readOnlyNote}
          saving={saving}
          errors={errors}
          message={message}
          onSave={save}
          onCancel={() => setEditing(false)}
        />
      </div>
    )
  }

  return (
    <div className="page profile-page">
      <div className="profile-top">
        <ProfileHero
          profile={profile}
          eyebrow={config.eyebrow}
          subtitle={config.subtitle?.(profile)}
          verified={config.verified?.(profile)}
          coverUrl={profile.cover_image_url || (config.compact ? undefined : coverPhoto)}
          compact={config.compact}
          actions={config.HeroActions && <config.HeroActions profile={profile} onChange={onChange} />}
          onEdit={startEdit}
        />
        {stats && <ProfileStats stats={stats} label="Profile statistics" />}
      </div>
      {config.Sections && <config.Sections profile={profile} />}
      <AccountDetails profile={profile} roleLabel={config.roleLabel} card={config.compact} />
    </div>
  )
}

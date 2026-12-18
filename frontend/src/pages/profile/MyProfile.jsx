import { useEffect, useState } from 'react'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { Button, notify } from '../../components/ui'
import ProfilePage from '../../components/profile/ProfilePage'
import { fetchMe } from '../../features/auth/authSlice'
import { selectUser } from '../../features/auth/authSelectors'
import { ROLES } from '../../features/auth/roles'
import { chefProfileService } from '../../features/chefCourses/chefProfileService'
import { profileService } from '../../features/profile/profileService'

/** Loads the signed-in user's profile data for their role and saves edits. Used by /admin, /chef and /student profile routes. */
export default function MyProfile() {
  const dispatch = useAppDispatch()
  const user = useAppSelector(selectUser)
  const role = user.role
  const needsData = role !== ROLES.ADMIN // admin needs nothing beyond GET /me
  const [data, setData] = useState(null)
  const [status, setStatus] = useState(needsData ? 'loading' : 'ready') // loading | ready | failed
  const [reload, setReload] = useState(0)

  useEffect(() => {
    if (!needsData) return undefined
    const controller = new AbortController()
    const load = role === ROLES.CHEF ? chefProfileService.get : profileService.student
    load(controller.signal)
      .then((result) => { setData(result); setStatus('ready') })
      .catch((error) => { if (error.code !== 'ERR_CANCELED') setStatus('failed') })
    return () => controller.abort()
  }, [role, needsData, reload])

  async function save(form) {
    const payload = new FormData()
    payload.append('name', form.name.trim())
    if (form.avatar) payload.append('avatar', form.avatar)

    if (role === ROLES.CHEF) {
      payload.append('specialty', form.specialty.trim())
      payload.append('bio', form.bio)
      await chefProfileService.update(payload)
    } else {
      await profileService.updateAccount(payload)
    }

    notify.success('Profile updated.')
    dispatch(fetchMe()) // refresh the name and avatar shown in the top bar
    if (needsData) setReload((count) => count + 1)
  }

  if (status === 'loading') {
    return (
      <div className="page profile-page" aria-busy="true">
        <div className="dash-skeleton" style={{ height: '16rem' }} />
        <div className="dash-skeleton" style={{ height: '4rem' }} />
        <div className="dash-skeleton" style={{ height: '12rem' }} />
      </div>
    )
  }

  if (status === 'failed') {
    return (
      <div className="page profile-page">
        <div className="profile-message" role="alert">
          <h2>Could not load your profile</h2>
          <p>Check your connection and try again.</p>
          <Button variant="secondary" onClick={() => { setStatus('loading'); setReload((count) => count + 1) }}>Try again</Button>
        </div>
      </div>
    )
  }

  // Chef: the chef endpoint has everything. Student: account from /me plus learning data. Admin: account only.
  const profile = role === ROLES.CHEF
    ? { ...data, role, created_at: data.member_since }
    : { ...user, ...data }

  return <ProfilePage profile={profile} onSave={save} onChange={(patch) => setData({ ...data, ...patch })} />
}

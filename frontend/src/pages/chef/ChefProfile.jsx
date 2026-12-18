import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, BadgeCheck, BookOpen, CalendarDays, ChefHat, ExternalLink, FileText, Info, ListVideo, Mail, Pencil, Plus, Users, UtensilsCrossed } from 'lucide-react'
import { useAppDispatch } from '../../app/hooks'
import { Button, FormInput, ImageUpload, notify } from '../../components/ui'
import coverPhoto from '../../assets/home/preparation.jpg'
import { fetchMe } from '../../features/auth/authSlice'
import { chefProfileService } from '../../features/chefCourses/chefProfileService'
import { initials } from '../../utils/url'
import './ChefProfile.css'

const formatMonth = (iso) => new Date(iso).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

function ImageIcon() {
  return (
    <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m4 18 5-5 4 4 3-3 4 4" />
    </svg>
  )
}

export default function ChefProfile() {
  const dispatch = useAppDispatch()
  const [profile, setProfile] = useState(null)
  const [status, setStatus] = useState('loading') // loading | ready | failed
  const [reload, setReload] = useState(0)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(null)
  const [formErrors, setFormErrors] = useState({})
  const [formMessage, setFormMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [certificateError, setCertificateError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    chefProfileService.get(controller.signal)
      .then((data) => { setProfile(data); setStatus('ready') })
      .catch((error) => { if (error.code !== 'ERR_CANCELED') setStatus('failed') })
    return () => controller.abort()
  }, [reload])

  function startEdit() {
    setForm({ name: profile.name, specialty: profile.specialty ?? '', bio: profile.bio ?? '', avatar: null })
    setFormErrors({})
    setFormMessage('')
    setEditing(true)
  }

  async function save(event) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setFormErrors({})
    setFormMessage('')

    const payload = new FormData()
    payload.append('name', form.name.trim())
    payload.append('specialty', form.specialty.trim())
    payload.append('bio', form.bio)
    if (form.avatar) payload.append('avatar', form.avatar)

    try {
      await chefProfileService.update(payload)
      notify.success('Profile updated.')
      dispatch(fetchMe()) // refresh the name and avatar shown in the top bar
      setEditing(false)
      setReload((count) => count + 1)
    } catch (error) {
      setFormErrors(error.response?.data?.errors ?? {})
      setFormMessage(error.response?.data?.errors ? '' : error.response?.data?.message || 'Could not save your profile. Try again.')
    } finally {
      setSaving(false)
    }
  }

  async function openCertificate() {
    // Open the tab first so the browser does not block it, then point it at the file.
    const tab = window.open('', '_blank')
    setCertificateError('')
    try {
      tab.location = URL.createObjectURL(await chefProfileService.certificate())
    } catch {
      tab?.close()
      setCertificateError('Could not open the certificate. Try again.')
    }
  }

  const fieldError = (name) => formErrors[name]?.[0]

  if (status === 'loading') {
    return (
      <div className="page chef-account" aria-busy="true">
        <div className="dash-skeleton" style={{ height: '22rem' }} />
        <div className="dash-skeleton" style={{ height: '4rem' }} />
        <div className="dash-skeleton" style={{ height: '12rem' }} />
      </div>
    )
  }

  if (status === 'failed') {
    return (
      <div className="page chef-account">
        <div className="profile-message" role="alert">
          <h2>Could not load your profile</h2>
          <p>Check your connection and try again.</p>
          <Button variant="secondary" onClick={() => { setStatus('loading'); setReload((count) => count + 1) }}>Try again</Button>
        </div>
      </div>
    )
  }

  if (editing) {
    return (
      <div className="page chef-account">
        <form className="profile-edit fade-in" onSubmit={save} noValidate>
          <h2><Pencil size={20} aria-hidden="true" />Edit profile</h2>
          <ImageUpload label="Profile photo" value={profile.avatar_url} onChange={(file) => setForm({ ...form, avatar: file })} error={fieldError('avatar')} />
          <FormInput label="Name" required maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={fieldError('name')} />
          <FormInput label="Specialty" required maxLength={150} value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} hint="For example: Italian bread and pasta" error={fieldError('specialty')} />
          <FormInput as="textarea" label="About you" maxLength={2000} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} hint={`${form.bio.length} / 2000`} error={fieldError('bio')} />
          <p className="profile-edit__readonly"><Info size={16} aria-hidden="true" />Your email, certificate, role and approval status can only be changed by BeChef.</p>
          {formMessage && <p role="alert" className="profile-edit__error">{formMessage}</p>}
          <div className="row">
            <Button type="submit" loading={saving}>Save changes</Button>
            <Button variant="secondary" disabled={saving} onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        </form>
      </div>
    )
  }

  const stats = [
    { icon: BookOpen, label: 'Courses', value: profile.stats.courses },
    { icon: Users, label: 'Students', value: profile.stats.students },
    { icon: ListVideo, label: 'Lessons', value: profile.stats.lessons },
    { icon: UtensilsCrossed, label: 'Recipes', value: profile.stats.recipes },
  ]

  return (
    <div className="page chef-account">
      <header className="profile-hero fade-in">
        <div className="profile-hero__cover" style={{ backgroundImage: `url(${coverPhoto})` }}>
          <div className="profile-hero__edit">
            <Button variant="secondary" onClick={startEdit}><Pencil size={16} aria-hidden="true" />Edit profile</Button>
          </div>
          <div className="profile-hero__content">
            <div className="profile-hero__portrait">
              {profile.avatar_url
                ? <img src={profile.avatar_url} alt={`Portrait of ${profile.name}`} />
                : <span aria-hidden="true">{initials(profile.name) || '?'}</span>}
            </div>
            <div className="profile-hero__id">
              <span className="profile-hero__eyebrow">BeChef instructor</span>
              <h1 className="profile-hero__name">
                {profile.name}
                {profile.status === 'approved' && (
                  <span className="verified" role="img" aria-label="Verified by BeChef" tabIndex={0} data-tip="Verified by BeChef">
                    <BadgeCheck size={30} aria-hidden="true" />
                  </span>
                )}
              </h1>
              <p className="profile-hero__specialty">{profile.specialty}</p>
            </div>
          </div>
        </div>
        <section className="profile-stats" aria-label="Teaching statistics">
          {stats.map(({ icon: Icon, label, value }) => (
            <div className="profile-stat" key={label}>
              <Icon size={18} aria-hidden="true" />
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          ))}
        </section>
      </header>

      <section className="profile-section fade-in" style={{ '--i': 1 }}>
        <h2>About the chef</h2>
        <div className="profile-bio">
          {profile.bio
            ? profile.bio.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)
            : <p className="profile-muted">No biography yet. Tell students about your background.</p>}
        </div>
      </section>

      <div className="profile-facts fade-in" style={{ '--i': 2 }}>
        <section className="profile-fact" aria-labelledby="profile-expertise-h">
          <h2 id="profile-expertise-h"><UtensilsCrossed size={18} aria-hidden="true" />Culinary expertise</h2>
          <div className="profile-tags"><span className="profile-tag">{profile.specialty}</span></div>
        </section>

        <section className="profile-fact" aria-labelledby="profile-credentials-h">
          <h2 id="profile-credentials-h"><Award size={18} aria-hidden="true" />Credentials</h2>
          <div className="credential">
            <span className="credential__seal"><FileText size={20} aria-hidden="true" /></span>
            <div className="credential__text">
              <h3>Chef certificate</h3>
              <p>Reviewed and approved by the BeChef team</p>
            </div>
            <button type="button" className="profile-link-button" onClick={openCertificate}>View <ExternalLink size={14} aria-hidden="true" /></button>
          </div>
          {certificateError && <p role="alert" className="profile-edit__error">{certificateError}</p>}
        </section>
      </div>

      <section className="profile-section fade-in" style={{ '--i': 5 }} aria-labelledby="profile-courses-h">
        <div className="profile-courses__head">
          <h2 id="profile-courses-h">My courses</h2>
          <Link className="profile-courses__more" to="/chef/courses">View all courses ({profile.stats.courses})</Link>
        </div>
        {profile.courses.length === 0 ? (
          <div className="profile-courses-empty">
            <p>You have not created any courses yet.</p>
            <Link className="btn btn--primary" to="/chef/courses/new"><Plus size={16} aria-hidden="true" /> Create course</Link>
          </div>
        ) : (
          <div className="profile-courses">
            {profile.courses.map((course) => (
              <article className="profile-course" key={course.id}>
                <div className="profile-course__thumb">
                  {course.image_url
                    ? <img src={course.image_url} alt="" loading="lazy" />
                    : <div className="profile-course__placeholder"><ImageIcon />No cover yet</div>}
                  <span className={course.is_published ? 'profile-course__status profile-course__status--published' : 'profile-course__status'}>
                    {course.is_published ? 'Published' : 'Draft'}
                  </span>
                </div>
                <div className="profile-course__body">
                  <h3>{course.title}</h3>
                  <p>{plural(course.lessons_count, 'lesson')} · {plural(course.recipes_count, 'recipe')}</p>
                  <p>{plural(course.students_count, 'student')}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <div className="account-quiet fade-in" style={{ '--i': 6 }}>
        <span><Mail size={14} aria-hidden="true" />{profile.email}</span>
        <span><CalendarDays size={14} aria-hidden="true" />Member since {formatMonth(profile.member_since)}</span>
        <span><ChefHat size={14} aria-hidden="true" />Chef account</span>
      </div>
    </div>
  )
}

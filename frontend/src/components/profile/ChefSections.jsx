import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, ExternalLink, FileText, Plus, UtensilsCrossed } from 'lucide-react'
import { chefProfileService } from '../../features/chefCourses/chefProfileService'
import ProfileCourseCard from './ProfileCourseCard'
import ProfileSection from './ProfileSection'

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

/** Chef-only body: About, expertise, credentials and courses. */
export default function ChefSections({ profile }) {
  const [certificateError, setCertificateError] = useState('')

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

  return (
    <>
      <ProfileSection title="About the chef">
        <div className="profile-bio">
          {profile.bio
            ? profile.bio.split(/\r?\n\s*\r?\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)
            : <p className="profile-muted">No biography yet. Tell students about your background.</p>}
        </div>
      </ProfileSection>

      <div className="profile-facts">
        <section className="profile-fact">
          <h2><UtensilsCrossed size={18} aria-hidden="true" />Culinary expertise</h2>
          <div className="profile-tags"><span className="profile-tag">{profile.specialty}</span></div>
        </section>
        <section className="profile-fact">
          <h2><Award size={18} aria-hidden="true" />Credentials</h2>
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

      <ProfileSection title="My courses" action={profile.courses.length > 0 && <Link className="profile-section__more" to="/chef/courses">View all courses ({profile.stats.courses})</Link>}>
        {profile.courses.length === 0 ? (
          <div className="profile-empty">
            <p>You have not created any courses yet.</p>
            <Link className="btn btn--primary" to="/chef/courses/new"><Plus size={16} aria-hidden="true" /> Create course</Link>
          </div>
        ) : (
          <div className="profile-courses">
            {profile.courses.map((course) => (
              <ProfileCourseCard
                key={course.id}
                title={course.title}
                imageUrl={course.image_url}
                status={course.is_published ? { label: 'Published', tone: 'published' } : { label: 'Draft', tone: 'draft' }}
                lines={[`${plural(course.lessons_count, 'lesson')} · ${plural(course.recipes_count, 'recipe')}`, plural(course.students_count, 'student')]}
              />
            ))}
          </div>
        )}
      </ProfileSection>
    </>
  )
}

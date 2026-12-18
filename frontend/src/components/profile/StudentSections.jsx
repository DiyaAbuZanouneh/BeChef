import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import ProfileCourseCard from './ProfileCourseCard'
import ProfileSection from './ProfileSection'

/** Student-only body: enrolled courses with progress. */
export default function StudentSections({ profile }) {
  return (
    <ProfileSection title="My enrolled courses">
      {profile.courses.length === 0 ? (
        <div className="profile-empty">
          <p>You are not enrolled in any course yet.</p>
          <Link className="btn btn--primary" to="/courses"><Search size={16} aria-hidden="true" /> Browse courses</Link>
        </div>
      ) : (
        <div className="profile-courses">
          {profile.courses.map((course) => {
            const hasLessons = course.lessons_count > 0
            const progress = hasLessons ? Math.round((course.completed_lessons / course.lessons_count) * 100) : 0
            return (
              <ProfileCourseCard
                key={course.id}
                title={course.title}
                imageUrl={course.image_url}
                status={progress === 100 ? { label: 'Completed', tone: 'published' } : undefined}
                lines={[`Chef ${course.chef_name}`, hasLessons ? `${course.completed_lessons} of ${course.lessons_count} lessons · ${progress}%` : 'No lessons yet']}
                progress={hasLessons ? progress : undefined}
                action={{ label: 'View course', to: `/courses/${course.id}` }} // public course page until a student learning route exists
              />
            )
          })}
        </div>
      )}
    </ProfileSection>
  )
}

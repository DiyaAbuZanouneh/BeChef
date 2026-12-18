/** A titled block of the profile body (About, My courses, ...). */
export default function ProfileSection({ title, action, children }) {
  return (
    <section className="profile-section">
      <div className="profile-section__head">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

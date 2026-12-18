/** Compact statistics strip. Rendered only when the role has stats. */
export default function ProfileStats({ stats, label }) {
  return (
    <section className="profile-stats" aria-label={label}>
      {stats.map(({ icon: Icon, label: name, value }) => (
        <div className="profile-stat" key={name}>
          <Icon size={18} aria-hidden="true" />
          <strong>{value}</strong>
          <span>{name}</span>
        </div>
      ))}
    </section>
  )
}

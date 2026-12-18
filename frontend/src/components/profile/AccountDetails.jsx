import { CalendarDays, Mail, ShieldCheck } from 'lucide-react'

const formatMonth = (iso) => new Date(iso).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

/** Private account facts, shown only on the owner's own profile. `card` shows them as a labelled card instead of a quiet strip. */
export default function AccountDetails({ profile, roleLabel, card }) {
  const rows = [
    { icon: Mail, label: 'Email', value: profile.email },
    { icon: CalendarDays, label: 'Member since', value: formatMonth(profile.created_at) },
    { icon: ShieldCheck, label: 'Account type', value: roleLabel },
  ]

  if (!card) {
    return (
      <section className="account-details" aria-label="Account details">
        {rows.map(({ icon: Icon, label, value }) => (
          <span key={label}><Icon size={16} aria-hidden="true" />{label === 'Member since' ? `Member since ${value}` : value}</span>
        ))}
      </section>
    )
  }

  return (
    <section className="account-card" aria-labelledby="account-card-title">
      <h2 id="account-card-title">Account details</h2>
      <dl>
        {rows.map(({ icon: Icon, label, value }) => (
          <div className="account-card__row" key={label}>
            <dt><Icon size={16} aria-hidden="true" />{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

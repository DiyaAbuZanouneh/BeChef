import styles from './AdminPageHeader.module.css'

export default function AdminPageHeader({ title, description, variant }) {
  const className = [styles.header, variant && styles.workspace, variant === 'moderation' && styles.moderation]
    .filter(Boolean)
    .join(' ')

  return (
    <header className={className}>
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  )
}

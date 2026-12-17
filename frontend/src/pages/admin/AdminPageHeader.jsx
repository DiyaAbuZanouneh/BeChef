import './AdminPageHeader.css'

export default function AdminPageHeader({ title, description }) {
  return (
    <header className="admin-page-header">
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  )
}

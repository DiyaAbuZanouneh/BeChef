import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAppSelector } from '../app/hooks'
import { PUBLIC_LINKS } from '../config/navigation'
import { selectUser } from '../features/auth/authSelectors'
import { dashboardPath } from '../features/auth/roles'
import '../components/ui/Button.css'
import './PublicLayout.css'

/** Navbar + footer for every public page. Pages render inside <Outlet />. */
export default function PublicLayout() {
  const user = useAppSelector(selectUser)
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)

  return (
    <div className="public">
      <header className="public__header">
        <div className="public__bar">
          <Link to="/" className="public__brand">BeChef</Link>
          <button type="button" className="public__toggle" onClick={() => setOpen((v) => !v)} aria-label="Toggle menu" aria-expanded={open}>
            ☰
          </button>

          <nav className={`public__nav${open ? ' public__nav--open' : ''}`} aria-label="Main navigation">
            {PUBLIC_LINKS.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.end} className="public__link" onClick={close}>
                {link.label}
              </NavLink>
            ))}
            {user ? (
              // Links that look like buttons reuse the Button classes (a <button> inside an <a> is invalid HTML).
              <Link to={dashboardPath(user.role)} className="btn btn--primary btn--sm" onClick={close}>My dashboard</Link>
            ) : (
              <>
                <NavLink to="/login" className="public__link" onClick={close}>Log in</NavLink>
                <Link to="/register" className="btn btn--primary btn--sm" onClick={close}>Register</Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="public__main">
        <Outlet />
      </main>

      <footer className="public__footer">© {new Date().getFullYear()} BeChef. Learn to cook with the best chefs.</footer>
    </div>
  )
}

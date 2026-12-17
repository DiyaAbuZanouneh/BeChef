import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { dashboardPath } from '../../features/auth/roles'
import {
  selectAuthError,
  selectAuthStatus,
  selectUser,
} from '../../features/auth/authSelectors'
import { clearAuthError, login } from '../../features/auth/authSlice'

export default function Login() {
  const dispatch = useAppDispatch()
  const user = useAppSelector(selectUser)
  const status = useAppSelector(selectAuthStatus)
  const error = useAppSelector(selectAuthError)
  const [form, setForm] = useState({ email: '', password: '' })

  // Don't show an old error when the page is opened again.
  useEffect(() => () => { dispatch(clearAuthError()) }, [dispatch])

  if (user) return <Navigate to={dashboardPath(user.role)} replace />

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))

  const handleSubmit = (e) => {
    e.preventDefault()
    dispatch(login(form))
  }

  return (
    <main className="page auth-page">
      <h1>Log in</h1>
      <form onSubmit={handleSubmit} noValidate>
        {error && !error.errors?.email && <p className="form-error">{error.message}</p>}

        <label>
          Email
          <input type="email" name="email" value={form.email} onChange={handleChange} required autoComplete="email" />
          {error?.errors?.email && <span className="field-error">{error.errors.email[0]}</span>}
        </label>

        <label>
          Password
          <input type="password" name="password" value={form.password} onChange={handleChange} required autoComplete="current-password" />
          {error?.errors?.password && <span className="field-error">{error.errors.password[0]}</span>}
        </label>

        <button type="submit" disabled={status === 'loading'}>
          {status === 'loading' ? 'Logging in...' : 'Log in'}
        </button>
      </form>
      <p>
        No account yet? <Link to="/register">Register</Link>
      </p>
    </main>
  )
}

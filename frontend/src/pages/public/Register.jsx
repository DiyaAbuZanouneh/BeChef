import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { dashboardPath } from '../../features/auth/roles'
import {
  selectAuthError,
  selectAuthStatus,
  selectUser,
} from '../../features/auth/authSelectors'
import { clearAuthError, register } from '../../features/auth/authSlice'

const FIELDS = [
  { name: 'name', label: 'Name', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password (min 8 characters)', type: 'password', autoComplete: 'new-password' },
  { name: 'password_confirmation', label: 'Confirm password', type: 'password', autoComplete: 'new-password' },
]

export default function Register() {
  const dispatch = useAppDispatch()
  const user = useAppSelector(selectUser)
  const status = useAppSelector(selectAuthStatus)
  const error = useAppSelector(selectAuthError)
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    password_confirmation: '',
    role: 'student',
  })

  useEffect(() => () => { dispatch(clearAuthError()) }, [dispatch])

  if (user) return <Navigate to={dashboardPath(user.role)} replace />

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))

  const handleSubmit = (e) => {
    e.preventDefault()
    dispatch(register(form))
  }

  // The API reports password confirmation errors under "password".
  const fieldError = (name) => error?.errors?.[name]?.[0]

  return (
    <main className="page auth-page">
      <h1>Create an account</h1>
      <form onSubmit={handleSubmit} noValidate>
        {error && Object.keys(error.errors ?? {}).length === 0 && (
          <p className="form-error">{error.message}</p>
        )}

        <fieldset>
          <legend>I want to join as</legend>
          <label className="inline">
            <input type="radio" name="role" value="student" checked={form.role === 'student'} onChange={handleChange} />
            Student
          </label>
          <label className="inline">
            <input type="radio" name="role" value="chef" checked={form.role === 'chef'} onChange={handleChange} />
            Chef
          </label>
          {fieldError('role') && <span className="field-error">{fieldError('role')}</span>}
        </fieldset>

        {FIELDS.map(({ name, label, type, autoComplete }) => (
          <label key={name}>
            {label}
            <input type={type} name={name} value={form[name]} onChange={handleChange} required autoComplete={autoComplete} />
            {fieldError(name) && <span className="field-error">{fieldError(name)}</span>}
          </label>
        ))}

        <button type="submit" disabled={status === 'loading'}>
          {status === 'loading' ? 'Creating account...' : 'Register'}
        </button>
      </form>
      <p>
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </main>
  )
}

import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import FormInput from '../../components/ui/FormInput'
import { selectAuthError, selectAuthStatus, selectUser } from '../../features/auth/authSelectors'
import { clearAuthError, register } from '../../features/auth/authSlice'
import { dashboardPath } from '../../features/auth/roles'

export default function Register() {
  const dispatch = useAppDispatch()
  const user = useAppSelector(selectUser)
  const status = useAppSelector(selectAuthStatus)
  const error = useAppSelector(selectAuthError)
  const [form, setForm] = useState({ name: '', email: '', password: '', password_confirmation: '', role: 'student' })

  useEffect(() => () => { dispatch(clearAuthError()) }, [dispatch])

  if (user) return <Navigate to={dashboardPath(user.role)} replace />

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  const handleSubmit = (e) => {
    e.preventDefault()
    dispatch(register(form))
  }
  const fieldError = (name) => error?.errors?.[name]?.[0]

  return (
    <div className="page page--narrow">
      <Card title="Create an account">
        <form className="stack" onSubmit={handleSubmit} noValidate>
          <FormInput as="select" label="I want to join as" name="role" value={form.role} onChange={handleChange} error={fieldError('role')}>
            <option value="student">Student</option>
            <option value="chef">Chef</option>
          </FormInput>
          <FormInput label="Name" name="name" value={form.name} onChange={handleChange} autoComplete="name" error={fieldError('name')} />
          <FormInput label="Email" type="email" name="email" value={form.email} onChange={handleChange} autoComplete="email" error={fieldError('email')} />
          <FormInput label="Password" type="password" name="password" value={form.password} onChange={handleChange} autoComplete="new-password" hint="At least 8 characters" error={fieldError('password')} />
          <FormInput label="Confirm password" type="password" name="password_confirmation" value={form.password_confirmation} onChange={handleChange} autoComplete="new-password" />
          {error && Object.keys(error.errors ?? {}).length === 0 && <p className="field__error">{error.message}</p>}
          <Button type="submit" block loading={status === 'loading'}>Register</Button>
        </form>
        <p className="text-muted">Already have an account? <Link to="/login">Log in</Link></p>
      </Card>
    </div>
  )
}

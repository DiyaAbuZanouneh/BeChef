
import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import FormInput from '../../components/ui/FormInput'
import {
  selectAuthError,
  selectAuthStatus,
  selectUser,
} from '../../features/auth/authSelectors'
import {
  clearAuthError,
  clearRegistrationMessage,
  register,
} from '../../features/auth/authSlice'
import { dashboardPath } from '../../features/auth/roles'

export default function Register() {
  const dispatch = useAppDispatch()

  const user = useAppSelector(selectUser)
  const status = useAppSelector(selectAuthStatus)
  const error = useAppSelector(selectAuthError)
  const registrationMessage = useAppSelector(
    (state) => state.auth.registrationMessage
  )

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    password_confirmation: '',
    role: 'student',
    specialty: '',
    bio: '',
    certificate: null,
  })

  useEffect(() => {
    return () => {
      dispatch(clearAuthError())
      dispatch(clearRegistrationMessage())
    }
  }, [dispatch])

  if (user) {
    return <Navigate to={dashboardPath(user.role)} replace />
  }

  // Show success message for chef applications.
  if (registrationMessage) {
    return (
      <div className="page page--narrow">
        <Card title="Application Submitted Successfully">
          <div className="stack">
            <p>{registrationMessage}</p>

            <p className="text-muted">
              Your chef application is waiting for admin approval.
              You will be able to log in after your application is approved.
            </p>

            <p className="text-muted">
              We appreciate your interest in joining BeChef!
            </p>

            <Link to="/login">
              Go to Login
            </Link>
          </div>
        </Card>
      </div>
    )
  }

  const handleChange = (e) => {
    const { name, value, files, type } = e.target

    setForm((prev) => ({
      ...prev,
      [name]: type === 'file' ? files[0] : value,
    }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()

    const formData = new FormData()

    formData.append('name', form.name)
    formData.append('email', form.email)
    formData.append('password', form.password)
    formData.append(
      'password_confirmation',
      form.password_confirmation
    )
    formData.append('role', form.role)

    if (form.role === 'chef') {
      formData.append('specialty', form.specialty)
      formData.append('bio', form.bio)

      if (form.certificate) {
        formData.append('certificate', form.certificate)
      }
    }

    dispatch(register(formData))
  }

  const fieldError = (name) => error?.errors?.[name]?.[0]

  return (
    <div className="page page--narrow">
      <Card title="Create an account">
        <form
          className="stack"
          onSubmit={handleSubmit}
          encType="multipart/form-data"
          noValidate
        >
          <FormInput
            as="select"
            label="I want to join as"
            name="role"
            value={form.role}
            onChange={handleChange}
            error={fieldError('role')}
          >
            <option value="student">Student</option>
            <option value="chef">Chef</option>
          </FormInput>

          <FormInput
            label="Name"
            name="name"
            value={form.name}
            onChange={handleChange}
            autoComplete="name"
            error={fieldError('name')}
          />

          <FormInput
            label="Email"
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            autoComplete="email"
            error={fieldError('email')}
          />

          <FormInput
            label="Password"
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            autoComplete="new-password"
            hint="At least 8 characters"
            error={fieldError('password')}
          />

          <FormInput
            label="Confirm password"
            type="password"
            name="password_confirmation"
            value={form.password_confirmation}
            onChange={handleChange}
            autoComplete="new-password"
            error={fieldError('password_confirmation')}
          />

          {form.role === 'chef' && (
            <>
              <FormInput
                label="Specialty"
                name="specialty"
                value={form.specialty}
                onChange={handleChange}
                placeholder="e.g. Italian Cuisine"
                error={fieldError('specialty')}
              />

              <FormInput
                as="textarea"
                label="About Me"
                name="bio"
                value={form.bio}
                onChange={handleChange}
                error={fieldError('bio')}
              />

              <div className="stack">
                <label htmlFor="certificate">
                  Chef Certificate (PDF or Image)
                </label>

                <input
                  id="certificate"
                  type="file"
                  name="certificate"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handleChange}
                />

                {form.certificate && (
                  <p className="text-muted">
                    Selected file: {form.certificate.name}
                  </p>
                )}

                {fieldError('certificate') && (
                  <p className="field__error">
                    {fieldError('certificate')}
                  </p>
                )}

                <p className="text-muted">
                  Maximum file size: 5 MB.
                </p>
              </div>

              <p className="text-muted">
                Your chef application will be reviewed by the admin
                before your account is approved.
              </p>
            </>
          )}

          {error && Object.keys(error.errors ?? {}).length === 0 && (
            <p className="field__error">{error.message}</p>
          )}

          <Button type="submit" block loading={status === 'loading'}>
            Register
          </Button>
        </form>

        <p className="text-muted">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </Card>
    </div>
  )
}

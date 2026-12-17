import { useState } from 'react'
import { useAppDispatch } from '../../app/hooks'
import { Button, Card, FormInput } from '../../components/ui'
import { sendContactMessage } from '../../features/contactReviews/contactReviewsSlice'

const fields = [
  { name: 'name', label: 'Name', autoComplete: 'name', required: true, maxLength: 150 },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', required: true, maxLength: 190 },
  { name: 'subject', label: 'Subject', hint: 'Optional', maxLength: 200 },
  { name: 'message', label: 'Message', as: 'textarea', rows: 5, required: true, maxLength: 5000 },
]

export default function Contact() {
  const dispatch = useAppDispatch()
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const [confirmation, setConfirmation] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending) return

    const form = event.currentTarget
    const payload = Object.fromEntries(new FormData(form))
    setSending(true)
    setError(null)
    setConfirmation('')

    try {
      const response = await dispatch(sendContactMessage(payload)).unwrap()
      form.reset()
      setConfirmation(response.message)
    } catch (failure) {
      setError(failure)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="page page--narrow">
      <h1 className="page__title">Contact us</h1>
      <Card>
        <form className="stack" onSubmit={handleSubmit}>
          {fields.map(({ name, ...field }) => (
            <FormInput key={name} name={name} {...field} disabled={sending} error={error?.errors?.[name]?.[0]} />
          ))}
          {error && <p role="alert" className="field__error">{error.message}</p>}
          {confirmation && <p role="status">{confirmation}</p>}
          <Button type="submit" loading={sending}>Send message</Button>
        </form>
      </Card>
    </div>
  )
}

import { useState } from 'react'
import { useAppDispatch } from '../../app/hooks'
import { Button, Card, FormInput } from '../../components/ui'
import { sendContactMessage } from '../../features/contactReviews/contactReviewsSlice'
import styles from './Contact.module.css'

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
    <div className={`page ${styles.page}`}>
      <div className={styles.layout}>
        <header className={styles.intro}>
          <h1>Contact us</h1>
          <p>Have a question about a course, your account, or applying to teach? Send a message to the BeChef team.</p>
        </header>

        <Card className={styles.card}>
          <div className={styles.formHeading}>
            <h2>Send a message</h2>
            <p>Use an email address where we can reach you.</p>
          </div>
          <form className={styles.form} onSubmit={handleSubmit}>
            {fields.map(({ name, ...field }) => (
              <div className={name === 'name' || name === 'email' ? undefined : styles.wide} key={name}>
                <FormInput name={name} {...field} disabled={sending} error={error?.errors?.[name]?.[0]} />
              </div>
            ))}
            <div className={`${styles.wide} ${styles.actions}`}>
              {error && <p role="alert" className={`${styles.feedback} ${styles.feedbackError}`}>{error.message}</p>}
              {confirmation && <p role="status" className={`${styles.feedback} ${styles.feedbackSuccess}`}>{confirmation}</p>}
              <Button type="submit" loading={sending}>Send message</Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  )
}

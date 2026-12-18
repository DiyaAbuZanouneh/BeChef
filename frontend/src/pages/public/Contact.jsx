import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Send } from 'lucide-react'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { Button, FormInput } from '../../components/ui'
import { selectUser } from '../../features/auth/authSelectors'
import { sendContactMessage } from '../../features/contactReviews/contactReviewsSlice'
import AuthLayout from '../../layouts/AuthLayout'
import kitchen from '../../assets/home/cooking.jpg'
import styles from './Contact.module.css'

const TOPICS = ['Course question', 'Account help', 'Payments', 'Become a chef', 'Something else']
const MAX_MESSAGE = 5000

export default function Contact() {
  const dispatch = useAppDispatch()
  const user = useAppSelector(selectUser)
  const [values, setValues] = useState({ name: user?.name ?? '', email: user?.email ?? '', subject: '', message: '' })
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const [sent, setSent] = useState(false)

  const change = (event) => setValues((previous) => ({ ...previous, [event.target.name]: event.target.value }))
  const fieldError = (name) => error?.errors?.[name]?.[0]

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending) return
    setSending(true)
    setError(null)

    try {
      await dispatch(sendContactMessage(values)).unwrap()
      setSent(true)
    } catch (failure) {
      setError(failure)
    } finally {
      setSending(false)
    }
  }

  function writeAnother() {
    setValues((previous) => ({ ...previous, subject: '', message: '' }))
    setSent(false)
  }

  const footer = (
    <>
      Looking for a quick answer? <Link to="/faq">Read the FAQ</Link> · Want to teach? <Link to="/register">Apply as a chef</Link>
    </>
  )

  return (
    <AuthLayout
      wide
      image={kitchen}
      eyebrow="Contact us"
      quote="Questions, ideas or feedback? Our team is here to help you cook with confidence."
      points={['We read every message', 'Most replies within two business days', 'Help with courses, accounts and payments']}
      title={sent ? 'Message sent' : 'Get in touch'}
      subtitle={sent ? undefined : 'Fields marked with * are required.'}
      footer={footer}
    >
      {sent ? (
        <div className={styles.sent} role="status">
          <CheckCircle2 size={48} aria-hidden="true" />
          <p>Thank you, {values.name.split(' ')[0] || 'friend'}. We will reply to <strong>{values.email}</strong> as soon as we can.</p>
          <div className={styles.sentActions}>
            <Link className="btn btn--primary" to="/courses">Browse courses</Link>
            <Button variant="secondary" onClick={writeAnother}>Send another message</Button>
          </div>
        </div>
      ) : (
        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.wide}>
            <p className={styles.topicLabel} id="topic-label">What is this about?</p>
            <div className={styles.topics} role="group" aria-labelledby="topic-label">
              {TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  aria-pressed={values.subject === topic}
                  className={`${styles.topic}${values.subject === topic ? ` ${styles.topicActive}` : ''}`}
                  onClick={() => setValues((previous) => ({ ...previous, subject: previous.subject === topic ? '' : topic }))}
                  disabled={sending}
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>

          <FormInput label="Name *" name="name" autoComplete="name" required maxLength={150} value={values.name} onChange={change} disabled={sending} error={fieldError('name')} />
          <FormInput label="Email *" name="email" type="email" autoComplete="email" required maxLength={190} value={values.email} onChange={change} disabled={sending} error={fieldError('email')} />
          <div className={styles.wide}>
            <FormInput label="Subject" name="subject" maxLength={200} placeholder="Optional" value={values.subject} onChange={change} disabled={sending} error={fieldError('subject')} />
          </div>
          <div className={styles.wide}>
            <FormInput label="Message *" name="message" as="textarea" rows={5} required maxLength={MAX_MESSAGE} placeholder="Tell us how we can help" value={values.message} onChange={change} disabled={sending} error={fieldError('message')} />
            <p className={styles.counter} aria-live="polite">{values.message.length} / {MAX_MESSAGE}</p>
          </div>

          <div className={`${styles.wide} ${styles.actions}`}>
            {error && <p role="alert" className={styles.feedbackError}>{error.message}</p>}
            <Button type="submit" loading={sending} block><Send size={16} aria-hidden="true" /> Send message</Button>
          </div>
        </form>
      )}
    </AuthLayout>
  )
}

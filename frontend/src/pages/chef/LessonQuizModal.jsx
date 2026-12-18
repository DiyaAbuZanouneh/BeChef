import { useEffect, useState } from 'react'
import { CheckCircle2, Sparkles } from 'lucide-react'
import { Button, FormInput, Loader, Modal, notify } from '../../components/ui'
import { chefQuizService } from '../../features/chefCourses/chefQuizService'
import './LessonQuizModal.css'

function errorMessage(error) {
  return Object.values(error.response?.data?.errors ?? {}).flat().join(' ')
    || error.response?.data?.message || 'Could not complete the request. Please try again.'
}

function QuestionEditor({ question, index, onChange, disabled }) {
  return (
    <fieldset className="quiz-question" disabled={disabled}>
      <legend>Question {index + 1}</legend>
      <FormInput label="Question" as="textarea" rows={2} required maxLength={500}
        value={question.question} onChange={(event) => onChange({ ...question, question: event.target.value })} />
      <div className="quiz-question__options">
        {question.options.map((option, choice) => (
          <div className={`quiz-question__option${question.correct_index === choice ? ' quiz-question__option--correct' : ''}`} key={choice}>
            <input type="radio" name={`correct-${index}`} aria-label={`Mark option ${choice + 1} correct for question ${index + 1}`}
              checked={question.correct_index === choice} onChange={() => onChange({ ...question, correct_index: choice })} />
            <FormInput label={`Option ${String.fromCharCode(65 + choice)}`} required maxLength={250}
              value={option} onChange={(event) => onChange({ ...question, options: question.options.map((value, i) => i === choice ? event.target.value : value) })} />
            {question.correct_index === choice && <CheckCircle2 size={18} aria-hidden="true" />}
          </div>
        ))}
      </div>
    </fieldset>
  )
}

export default function LessonQuizModal({ courseId, lesson, onClose, onSaved }) {
  const [quiz, setQuiz] = useState([])
  const [source, setSource] = useState('video')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [locked, setLocked] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const [reload, setReload] = useState(0)
  const [reviewed, setReviewed] = useState(false)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    chefQuizService.get(courseId, lesson.id, controller.signal).then((data) => {
      if (controller.signal.aborted) return
      setQuiz(Array.isArray(data.quiz) ? data.quiz : [])
      setLocked(data.locked)
      setLoading(false)
    }).catch((error) => {
      if (!controller.signal.aborted) {
        setError(errorMessage(error))
        setLoadFailed(true)
        setLoading(false)
      }
    })
    return () => controller.abort()
  }, [courseId, lesson.id, reload])

  function close() {
    if (!busy && (!dirty || window.confirm('Discard your unsaved quiz changes?'))) onClose()
  }

  async function generate() {
    if (busy || locked) return
    if (dirty && !window.confirm('Replace the unsaved questions with a new draft?')) return
    setBusy('generate')
    setError('')
    try {
      setQuiz(await chefQuizService.generate(courseId, lesson.id, source, notes.trim()))
      setDirty(true)
      setReviewed(false)
      notify.success('Three questions generated. Review them before saving.')
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setBusy('')
    }
  }

  async function save(event) {
    event.preventDefault()
    if (!reviewed || !dirty || locked || busy) return
    setBusy('save')
    setError('')
    try {
      await chefQuizService.save(courseId, lesson.id, quiz)
      notify.success('Quiz saved.')
      onSaved()
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setBusy('')
    }
  }

  function editQuestion(index, question) {
    setQuiz((current) => current.map((item, i) => i === index ? question : item))
    setReviewed(false)
    setDirty(true)
  }

  return (
    <Modal open onClose={close} title="Lesson quiz" size="lg">
      <div className="lesson-quiz">
        <h3>{lesson.title}</h3>
        {loading && <Loader label="Loading quiz…" />}
        {error && <p role="alert" className="lesson-quiz__error">{error}</p>}
        {loadFailed && <Button variant="secondary" onClick={() => { setError(''); setLoadFailed(false); setLoading(true); setReload(reload + 1) }}>Retry</Button>}
        {!loading && !loadFailed && <>
          {locked ? <p className="lesson-quiz__notice">Students have attempted this quiz. It is read-only to preserve their results.</p> : (
            <div className="lesson-quiz__generate">
              <div className="lesson-quiz__heading"><Sparkles size={20} aria-hidden="true" /><strong>Generate with Gemini</strong></div>
              <FormInput as="select" label="Question source" value={source} disabled={!!busy} onChange={(event) => setSource(event.target.value)}>
                <option value="video">Public YouTube video</option>
                <option value="notes">Lesson notes</option>
              </FormInput>
              {source === 'notes' && <FormInput label="Lesson notes" as="textarea" rows={4} maxLength={5000} value={notes} disabled={!!busy}
                hint="Describe the actual techniques taught in the lesson (at least 30 characters)." onChange={(event) => setNotes(event.target.value)} />}
              <p className="lesson-quiz__hint">Creates three multiple-choice questions. Your saved quiz is not changed until you review and save.</p>
              <Button variant="primary" loading={busy === 'generate'} disabled={!!busy || (source === 'notes' && notes.trim().length < 30)} onClick={generate}><Sparkles size={17} aria-hidden="true" />{quiz.length ? 'Generate new questions' : 'Generate questions'}</Button>
              {busy === 'generate' && <p role="status" className="lesson-quiz__hint">Generating questions. Video analysis may take a minute.</p>}
            </div>
          )}
          {quiz.length > 0 && (
            <form className="lesson-quiz__editor" onSubmit={save}>
              <div><h3>{dirty ? 'Review quiz draft' : 'Saved questions'}</h3><p className="lesson-quiz__hint">Select the radio button beside each correct answer.</p></div>
              {quiz.map((question, index) => (
                <QuestionEditor key={index} question={question} index={index} onChange={(value) => editQuestion(index, value)} disabled={locked || !!busy} />
              ))}
              {!locked && <>
                <label className="lesson-quiz__review"><input type="checkbox" checked={reviewed} disabled={!dirty || !!busy} onChange={(event) => setReviewed(event.target.checked)} /> I reviewed all questions, options and correct answers.</label>
                <div className="lesson-quiz__actions">
                  <Button variant="secondary" disabled={!!busy} onClick={close}>Cancel</Button>
                  <Button type="submit" loading={busy === 'save'} disabled={!reviewed || !dirty || !!busy}>Save quiz</Button>
                </div>
              </>}
            </form>
          )}
        </>}
      </div>
    </Modal>
  )
}

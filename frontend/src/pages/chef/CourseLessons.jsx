import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import axios from '../../api/axiosClient'
import { Button, FormInput, Loader, Modal, notify } from '../../components/ui'
import { CheckCircle2, Sparkles } from 'lucide-react'
import LessonQuizModal from './LessonQuizModal'

function videoId(value) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:') return ''
    let id = ''
    if (url.hostname === 'youtu.be') id = url.pathname.slice(1)
    if (['www.youtube.com', 'youtube.com', 'm.youtube.com'].includes(url.hostname)) {
      id = url.pathname === '/watch' ? url.searchParams.get('v') : url.pathname.match(/^\/(?:shorts|embed)\/([^/]+)$/)?.[1]
    }
    return /^[\w-]{11}$/.test(id ?? '') ? id : ''
  } catch { return '' }
}

function durationText(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

function LessonVideo({ id, setDraft }) {
  const container = useRef(null)
  useEffect(() => {
    const frame = document.createElement('iframe')
    frame.title = 'Lesson video preview'
    frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?enablejsapi=1&origin=' + encodeURIComponent(window.location.origin)
    frame.allowFullscreen = true
    frame.style.cssText = 'width:100%;aspect-ratio:16/9;min-height:200px;border:0'
    container.current.append(frame)

    let player
    let active = true
    function finish(seconds) {
      if (!active) return
      clearInterval(poll)
      clearTimeout(timeout)
      setDraft(current => {
        if (!current || videoId(current.youtube_url) !== id || current.mode !== 'reading') return current
        return seconds ? { ...current, mode: 'ready', duration: durationText(seconds) } : { ...current, mode: 'manual' }
      })
    }
    function readDuration() {
      const seconds = Math.round(player?.getDuration?.())
      if (Number.isFinite(seconds) && seconds > 0) finish(seconds)
    }
    const poll = setInterval(() => {
      if (!player && window.YT?.Player) {
        player = new window.YT.Player(frame, {
          events: { onReady: readDuration, onStateChange: readDuration, onError: () => finish(0) },
        })
      }
      readDuration()
    }, 250)
    const timeout = setTimeout(() => finish(0), 10000)
    if (!window.YT?.Player && !document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement('script')
      script.src = 'https://www.youtube.com/iframe_api'
      script.onerror = () => script.remove()
      document.head.append(script)
    }
    return () => {
      active = false
      clearInterval(poll)
      clearTimeout(timeout)
      player?.destroy()
      frame.remove()
    }
  }, [id, setDraft])
  return <div ref={container} />
}

export default function CourseLessons() {
  const { courseId } = useParams()
  return <LessonList key={courseId} courseId={courseId} />
}

function LessonList({ courseId }) {
  const path = '/chef/courses/' + courseId + '/lessons'
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState(null)
  const [lessonToDelete, setLessonToDelete] = useState(null)
  const [quizLesson, setQuizLesson] = useState(null)
  const [drag, setDrag] = useState(null)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    axios.get(path, { signal: controller.signal }).then(r => setData(r.data)).catch(e => {
      if (!controller.signal.aborted) setError(e.response?.data?.message || 'Could not load lessons.')
    })
    return () => controller.abort()
  }, [path, reload])

  async function change(request) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await request()
      setDraft(null)
      setData((await axios.get(path)).data)
      return true
    } catch (e) {
      setError(Object.values(e.response?.data?.errors || {}).flat().join(' ') || e.response?.data?.message || 'Could not refresh lessons. Please reload.')
      return false
    } finally { setBusy(false) }
  }

  async function deleteLesson() {
    if (await change(() => axios.delete(path + '/' + lessonToDelete.id))) {
      setLessonToDelete(null)
      notify.success('Lesson deleted.')
    }
  }

  function move(from, to) {
    if (from === null || from === to || to < 0 || to >= data.lessons.length) return
    const ids = data.lessons.map(l => l.id)
    ids.splice(to, 0, ids.splice(from, 1)[0])
    change(() => axios.patch(path + '/reorder', { ids }))
  }

  function edit(item = {}) {
    setError('')
    const seconds = item.duration_seconds || 0
    setDraft({ id: item.id, title: item.title || '', youtube_url: item.youtube_url || '', duration: seconds ? durationText(seconds) : '', mode: seconds ? 'ready' : 'reading' })
  }

  function save(event) {
    event.preventDefault()
    const body = { title: draft.title, youtube_url: draft.youtube_url }
    if (!videoId(body.youtube_url)) {
      setError('Enter a valid YouTube video link.')
      return
    }
    if (draft.duration) {
      const [min, sec] = draft.duration.split(':').map(Number)
      body.duration_seconds = min * 60 + sec
      if (!body.duration_seconds) {
        setError('Enter a positive duration or leave it blank.')
        return
      }
    }
    const wasEditing = !!draft.id
    change(() => draft.id ? axios.put(path + '/' + draft.id, body) : axios.post(path, body)).then((saved) => {
      if (saved) notify.success(wasEditing ? 'Lesson updated.' : 'Lesson added.')
    })
  }

  function field(event) {
    const { name, value } = event.target
    setDraft(current => {
      if (name === 'youtube_url' && videoId(value) !== videoId(current.youtube_url)) {
        return { ...current, youtube_url: value, duration: '', mode: 'reading' }
      }
      return { ...current, [name]: value }
    })
  }
  return <section className="page stack">
    <Link to="/chef/courses">← My courses</Link>
    <h1>{data?.title} · Lessons</h1>
    {error && !draft && !lessonToDelete && <div role="alert">{error} <Button onClick={() => {setError(''); setReload(reload + 1)}}>Reload</Button></div>}
    {!data && !error && <Loader label="Loading lessons…" />}
    {data && <>
      <div><Button disabled={busy} onClick={() => edit()}>Add lesson</Button></div>
      {!data.lessons.length && <p>Add your introductory lesson first.</p>}
      {data.lessons.map((item, i) => <article className="card" key={item.id} draggable={!busy}
        onDragStart={() => setDrag(i)} onDragEnd={() => setDrag(null)} onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); move(drag, i); setDrag(null) }}>
        <div className="card__body"><h2>{i + 1}. {item.title}</h2>
          {item.has_quiz && <span className="lesson-quiz__badge"><CheckCircle2 size={14} aria-hidden="true" />Quiz ready</span>}
          {i === 0 && <p>Introductory lesson</p>}
          {item.duration_seconds > 0 && <p>{durationText(item.duration_seconds)}</p>}
          <div className="row">
            <Button variant="secondary" disabled={busy} onClick={() => edit(item)}>Edit lesson</Button>
            <Button variant="secondary" className="lesson-quiz__button" disabled={busy} onClick={() => setQuizLesson(item)}><Sparkles size={16} aria-hidden="true" />{item.has_quiz ? 'View / edit quiz' : 'Generate quiz'}</Button>
            <Button variant="ghost" disabled={busy || !i} onClick={() => move(i,i-1)}>Move up</Button>
            <Button variant="ghost" disabled={busy || i === data.lessons.length-1} onClick={() => move(i,i+1)}>Move down</Button>
            <Button variant="danger" disabled={busy} onClick={() => { setError(''); setLessonToDelete(item) }}>Delete</Button>
          </div>
        </div>
      </article>)}
    </>}
    {quizLesson && <LessonQuizModal key={quizLesson.id} courseId={courseId} lesson={quizLesson}
      onClose={() => setQuizLesson(null)} onSaved={() => { setQuizLesson(null); setReload((value) => value + 1) }} />}
    <Modal open={!!lessonToDelete} onClose={() => { if (!busy) setLessonToDelete(null) }} title="Delete this lesson?">
      <div className="stack">
        <p>“{lessonToDelete?.title}” will be permanently deleted. This cannot be undone.</p>
        {error && <p role="alert">{error}</p>}
        <Button variant="danger" loading={busy} onClick={deleteLesson}>Yes, delete lesson</Button>
        <Button variant="secondary" disabled={busy} onClick={() => setLessonToDelete(null)}>Cancel</Button>
      </div>
    </Modal>
    <Modal open={!!draft} title={draft?.id ? 'Edit lesson' : 'Add lesson'} onClose={() => !busy && setDraft(null)}>
      {draft && <form onSubmit={save} className="stack">
        <FormInput label="Lesson title" name="title" required maxLength={200} value={draft.title} onChange={field}/>
        <FormInput label="YouTube video link" name="youtube_url" required type="url" value={draft.youtube_url} onChange={field}/>
        {videoId(draft.youtube_url) && <>
          <LessonVideo id={videoId(draft.youtube_url)} setDraft={setDraft} />
          {draft.mode === 'reading' && <p role="status">Checking video duration. You can save now.</p>}
          {draft.mode === 'ready' && <p role="status">Duration: {draft.duration}</p>}
          {draft.mode === 'manual' && <FormInput label="Duration (optional)" name="duration" placeholder="02:30" pattern="[0-9]+:[0-5][0-9]" value={draft.duration} onChange={field}/>}
        </>}
        {error && <p role="alert">{error}</p>}
        <Button loading={busy} type="submit">Save lesson</Button>
      </form>}
    </Modal>
  </section>
}

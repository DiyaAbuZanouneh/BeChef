import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button, FormInput, ImageUpload, Loader, notify } from '../../components/ui'
import { chefCoursesService } from '../../features/chefCourses/chefCoursesService'
import { toErrorPayload } from '../../api/axiosClient'
import './CreateCourse.css'

const emptyForm = { title: '', description: '', category_id: '', price: '0', image: null }

export default function CreateCourse() {
  const { courseId } = useParams()
  return <CourseForm key={courseId ?? 'new'} courseId={courseId} />
}

function CourseForm({ courseId }) {
  const navigate = useNavigate()
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [course, setCourse] = useState(null)
  const [ready, setReady] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      chefCoursesService.categories(),
      courseId ? chefCoursesService.get(courseId) : null,
    ]).then(([options, existing]) => {
      if (!active) return
      setCategories(options)
      if (existing) {
        setCourse(existing)
        setForm({
          title: existing.title,
          description: existing.description ?? '',
          category_id: existing.category_id,
          price: existing.price,
          image: null,
        })
      }
      setReady(true)
    }).catch(error => {
      if (active) setMessage(toErrorPayload(error).message)
    })
    return () => { active = false }
  }, [courseId])

  function change(event) {
    const { name, value } = event.target
    setForm(current => ({ ...current, [name]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    if (!ready || saving) return
    setSaving(true)
    setMessage('')
    const payload = new FormData()
    Object.entries(form).forEach(([key, value]) => {
      if (value !== null) payload.append(key, value)
    })
    try {
      if (courseId) await chefCoursesService.update(courseId, payload)
      else await chefCoursesService.create(payload)
      notify.success(courseId ? 'Course changes saved.' : 'Course saved as a draft.')
      navigate('/chef/courses')
    } catch (error) {
      const details = toErrorPayload(error)
      setMessage(Object.values(details.errors).flat().join(' ') || details.message)
      setSaving(false)
    }
  }

  return (
    <section className="create-course">
      <Link className="create-course__back" to="/chef/courses">← Back to my courses</Link>
      <div className="create-course__title">
        <h1>{courseId ? 'Edit course' : 'Create course'}</h1>
        {ready && <span>{course?.is_published ? 'Published' : 'Draft'}</span>}
      </div>
      {!courseId && <p className="text-muted">Save your course as a draft, then add lessons before publishing.</p>}
      {message && <p role="alert">{message}</p>}
      {!ready && !message && <Loader label="Loading course details…" />}
      {ready && <form className="create-course__panel" onSubmit={submit}>
        <div className="create-course__details">
          <h2>Course details</h2>
          <FormInput label="Course title" name="title" required maxLength={200} value={form.title} onChange={change} />
          <FormInput label="Description (optional)" name="description" as="textarea" rows={5} value={form.description} onChange={change} />
          <div className="create-course__row">
            <FormInput label="Category" name="category_id" as="select" required value={form.category_id} onChange={change}>
              <option value="">Choose category</option>
              {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
            </FormInput>
            <FormInput label="Price (USD)" name="price" type="number" min="0" max="999999.99" step="0.01" required value={form.price} onChange={change} />
          </div>
          <small className="text-muted">Enter 0 for a free course.</small>
        </div>
        <div className="create-course__cover">
          <h2>Course cover</h2>
          <ImageUpload label="Change image" value={course?.image_url} onChange={file => setForm(current => ({ ...current, image: file }))} />
          <small className="text-muted">JPG, PNG or WebP up to 2 MB</small>
        </div>
        <div className="create-course__footer">
          <Link className="btn btn--secondary" to="/chef/courses">Cancel</Link>
          <Button type="submit" loading={saving}>{courseId ? 'Save changes' : 'Save draft'}</Button>
        </div>
      </form>}
    </section>
  )
}

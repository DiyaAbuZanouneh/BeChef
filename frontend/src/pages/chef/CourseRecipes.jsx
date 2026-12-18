import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button, FormInput, ImageUpload, Modal, notify } from '../../components/ui'
import { chefCoursesService } from '../../features/chefCourses/chefCoursesService'
import { chefRecipesService } from '../../features/chefCourses/chefRecipesService'
import './CourseRecipes.css'

const emptyForm = { id: null, title: '', description: '', prep_time_minutes: '', ingredients: [''], steps: [''], image: null, image_url: null }

// First validation message from the API, or a fallback.
function errorText(error, fallback) {
  return Object.values(error.response?.data?.errors || {}).flat()[0] || error.response?.data?.message || fallback
}

function ImageIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m4 18 5-5 4 4 3-3 4 4" />
    </svg>
  )
}

// A growing list of text rows, used for ingredients and steps.
function ListField({ legend, items, numbered, addLabel, multiline, onChange }) {
  const setItem = (index, value) => onChange(items.map((item, i) => (i === index ? value : item)))
  const removeItem = (index) => onChange(items.filter((_, i) => i !== index))

  return (
    <fieldset className="recipe-list-field">
      <legend>{legend}s</legend>
      {items.map((item, index) => (
        <div className="recipe-list-field__item" key={index}>
          {numbered && <span className="recipe-list-field__number">{index + 1}.</span>}
          <FormInput
            as={multiline ? 'textarea' : undefined}
            label={`${legend} ${index + 1}`}
            value={item}
            onChange={(event) => setItem(index, event.target.value)}
          />
          <Button variant="ghost" disabled={items.length === 1} onClick={() => removeItem(index)} aria-label={`Remove ${legend.toLowerCase()} ${index + 1}`}>
            Remove
          </Button>
        </div>
      ))}
      <div>
        <Button variant="secondary" onClick={() => onChange([...items, ''])}>{addLabel}</Button>
      </div>
    </fieldset>
  )
}

export default function CourseRecipes() {
  const { courseId } = useParams()
  return <RecipeList key={courseId} courseId={courseId} />
}

function RecipeList({ courseId }) {
  const [courseTitle, setCourseTitle] = useState('')
  const [recipes, setRecipes] = useState([])
  const [status, setStatus] = useState('loading') // loading | ready | failed
  const [form, setForm] = useState(null) // null = form closed
  const [formError, setFormError] = useState('')
  const [recipeToDelete, setRecipeToDelete] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [busy, setBusy] = useState(false)

  const [reload, setReload] = useState(0) // bump to fetch the list again

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([chefCoursesService.get(courseId), chefRecipesService.list(courseId, controller.signal)])
      .then(([course, list]) => {
        setCourseTitle(course.title)
        setRecipes(list)
        setStatus('ready')
      })
      .catch((error) => {
        if (error.code !== 'ERR_CANCELED') setStatus('failed')
      })
    return () => controller.abort()
  }, [courseId, reload])

  function openForm(recipe) {
    setFormError('')
    setForm(recipe ? { ...recipe, prep_time_minutes: recipe.prep_time_minutes ?? '', image: null } : { ...emptyForm })
  }

  async function saveRecipe(event) {
    event.preventDefault()
    if (busy) return
    const ingredients = form.ingredients.map((item) => item.trim()).filter(Boolean)
    const steps = form.steps.map((item) => item.trim()).filter(Boolean)
    if (!form.title.trim() || !ingredients.length || !steps.length) {
      setFormError('Add a title, at least one ingredient and at least one step.')
      return
    }

    const payload = new FormData()
    payload.append('title', form.title.trim())
    payload.append('description', form.description)
    if (form.prep_time_minutes !== '') payload.append('prep_time_minutes', form.prep_time_minutes)
    ingredients.forEach((item) => payload.append('ingredients[]', item))
    steps.forEach((item) => payload.append('steps[]', item))
    if (form.image) payload.append('image', form.image)

    setBusy(true)
    setFormError('')
    try {
      if (form.id) await chefRecipesService.update(courseId, form.id, payload)
      else await chefRecipesService.create(courseId, payload)
      notify.success(form.id ? 'Recipe updated.' : 'Recipe added.')
      setForm(null)
      setReload((count) => count + 1)
    } catch (error) {
      setFormError(errorText(error, 'Could not save this recipe. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  async function deleteRecipe() {
    if (busy) return
    setBusy(true)
    setDeleteError('')
    try {
      await chefRecipesService.remove(courseId, recipeToDelete.id)
      setRecipeToDelete(null)
      notify.success('Recipe deleted.')
      setReload((count) => count + 1)
    } catch (error) {
      setDeleteError(errorText(error, 'Could not delete this recipe. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  const closeForm = () => { if (!busy) setForm(null) }
  const closeDelete = () => { if (!busy) setRecipeToDelete(null) }

  return (
    <section className="page stack">
      <Link to="/chef/courses">← My courses</Link>
      <div className="recipes__header">
        <h1>{courseTitle ? `${courseTitle} · Recipes` : 'Recipes'}</h1>
        {status === 'ready' && <Button onClick={() => openForm()}>Add recipe</Button>}
      </div>

      {status === 'loading' && (
        <div className="recipes__grid" aria-busy="true">
          {[1, 2, 3].map((n) => <div className="recipe-skeleton" key={n} />)}
        </div>
      )}

      {status === 'failed' && (
        <div className="recipes__message" role="alert">
          <h2>Could not load recipes</h2>
          <p>Check your connection and try again.</p>
          <Button variant="secondary" onClick={() => { setStatus('loading'); setReload((count) => count + 1) }}>Try again</Button>
        </div>
      )}

      {status === 'ready' && recipes.length === 0 && (
        <div className="recipes__message">
          <h2>Add your first recipe</h2>
          <p>Recipes give your students ingredients and steps to follow along with the course.</p>
          <Button onClick={() => openForm()}>Add recipe</Button>
        </div>
      )}

      {status === 'ready' && recipes.length > 0 && (
        <div className="recipes__grid">
          {recipes.map((recipe) => (
            <article className="recipe-card" key={recipe.id}>
              <div className="recipe-card__image">
                {recipe.image_url ? (
                  <img src={recipe.image_url} alt="" loading="lazy" />
                ) : (
                  <div className="recipe-card__placeholder"><ImageIcon />No photo yet</div>
                )}
              </div>
              <div className="recipe-card__body">
                <h2>{recipe.title}</h2>
                <p>{recipe.description || 'No description yet.'}</p>
                <div className="recipe-card__meta">
                  {recipe.prep_time_minutes && <span>{recipe.prep_time_minutes} min</span>}
                  <span>{recipe.ingredients.length} ingredients</span>
                  <span>{recipe.steps.length} steps</span>
                </div>
              </div>
              <div className="recipe-card__footer">
                <Button variant="secondary" onClick={() => openForm(recipe)}>Edit</Button>
                <Button variant="danger" onClick={() => { setDeleteError(''); setRecipeToDelete(recipe) }}>Delete</Button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal open={!!form} onClose={closeForm} title={form?.id ? 'Edit recipe' : 'Add recipe'} size="lg">
        {form && (
          <form className="stack" onSubmit={saveRecipe} noValidate>
            <FormInput label="Recipe title" required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <FormInput as="textarea" label="Description (optional)" value={form.description ?? ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <div className="recipe-form__row">
              <FormInput label="Prep time in minutes (optional)" type="number" min="1" value={form.prep_time_minutes} onChange={(e) => setForm({ ...form, prep_time_minutes: e.target.value })} />
              <ImageUpload label="Photo (optional)" value={form.image_url} onChange={(file) => setForm({ ...form, image: file })} />
            </div>
            <ListField legend="Ingredient" addLabel="Add ingredient" items={form.ingredients} onChange={(ingredients) => setForm({ ...form, ingredients })} />
            <ListField legend="Step" addLabel="Add step" numbered multiline items={form.steps} onChange={(steps) => setForm({ ...form, steps })} />
            {formError && <p role="alert">{formError}</p>}
            <div className="row">
              <Button type="submit" loading={busy}>Save recipe</Button>
              <Button variant="secondary" disabled={busy} onClick={closeForm}>Cancel</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!recipeToDelete} onClose={closeDelete} title="Delete this recipe?">
        <div className="stack">
          <p>“{recipeToDelete?.title}” will be permanently deleted. This cannot be undone.</p>
          {deleteError && <p role="alert">{deleteError}</p>}
          <Button variant="danger" loading={busy} onClick={deleteRecipe}>Yes, delete recipe</Button>
          <Button variant="secondary" disabled={busy} onClick={closeDelete}>Cancel</Button>
        </div>
      </Modal>
    </section>
  )
}

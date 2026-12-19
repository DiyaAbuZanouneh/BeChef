import { useEffect, useRef, useState } from 'react'
import { Bookmark, ScanLine } from 'lucide-react'
import { Link } from 'react-router-dom'
import axiosClient, { toErrorPayload } from '../../api/axiosClient'
import { Button, FormInput, ImageUpload, Loader } from '../../components/ui'
import FoodAnalysisResult from './FoodAnalysisResult'
import styles from './StudentFoodAnalyzer.module.css'

export default function StudentFoodAnalyzer() {
  const [image, setImage] = useState(null)
  const [dishHint, setDishHint] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const [save, setSave] = useState(null)
  const activeRequest = useRef(null)
  const saving = save?.status === 'saving'

  useEffect(() => () => activeRequest.current?.abort(), [])

  function chooseImage(file) {
    setImage(file)
    setDishHint('')
    setAnalysis(null)
    setError(null)
    setSave(null)
  }

  async function analyzeImage(event) {
    event.preventDefault()
    if (!image || activeRequest.current) return

    const controller = new AbortController()
    activeRequest.current = controller
    setAnalysis(null)
    setError(null)
    setSave(null)
    setPending(true)

    const form = new FormData()
    form.append('image', image)
    if (dishHint.trim()) form.append('dish_hint', dishHint.trim())

    try {
      const { data } = await axiosClient.post('/student/ai/analyze', form, { signal: controller.signal })
      if (typeof data?.data?.is_food !== 'boolean') throw new Error('The server returned an invalid analysis. Please try again.')
      if (!controller.signal.aborted) setAnalysis(data.data)
    } catch (requestError) {
      if (!controller.signal.aborted) setError(toErrorPayload(requestError))
    } finally {
      activeRequest.current = null
      if (!controller.signal.aborted) setPending(false)
    }
  }

  async function saveReport() {
    if (!analysis?.save_token || activeRequest.current || save?.status === 'saved') return

    const controller = new AbortController()
    activeRequest.current = controller
    setSave({ status: 'saving' })

    try {
      const { data } = await axiosClient.post('/student/ai/reports', { save_token: analysis.save_token }, {
        signal: controller.signal,
      })
      if (!Number.isInteger(data?.data?.id)) throw new Error('Could not confirm the save. Please try again.')
      if (!controller.signal.aborted) setSave({ status: 'saved', id: data.data.id })
    } catch (requestError) {
      if (!controller.signal.aborted) setSave({ status: 'failed', message: toErrorPayload(requestError).message })
    } finally {
      activeRequest.current = null
    }
  }

  const imageError = error?.errors?.image?.[0]
  const dishHintError = error?.errors?.dish_hint?.[0]

  return (
    <div className={`page ${styles.page}`}>
      <header className={styles.header}>
        <h1>Analyze food</h1>
        <p>Upload a dish photo to see its likely ingredients and find a cooking lesson on BeChef.</p>
      </header>

      <div className={styles.workspace}>
        <section className={styles.panel} aria-labelledby="food-photo-heading">
          <h2 id="food-photo-heading">Food photo</h2>
          <p className={styles.hint}>Choose a JPG, PNG or WebP image of one dish.</p>
          <form onSubmit={analyzeImage}>
            <fieldset className={styles.picker} disabled={pending || saving} aria-label="Dish photo">
              <ImageUpload onChange={chooseImage} error={imageError} />
            </fieldset>
            <div className={styles.dishHint}>
              <FormInput
                label="Dish name (optional)"
                name="dish_hint"
                value={dishHint}
                onChange={(event) => setDishHint(event.target.value)}
                hint="Enter the name if you know the dish or want to correct the result."
                maxLength={150}
                disabled={pending || saving}
                error={dishHintError}
              />
            </div>
            {error && !imageError && !dishHintError && <p className={styles.error} role="alert">{error.message}</p>}
            <Button className={styles.submit} type="submit" disabled={!image || pending || saving}>
              <ScanLine size={17} aria-hidden="true" />
              {pending ? 'Analyzing…' : 'Analyze food'}
            </Button>
          </form>
        </section>

        <section className={styles.panel} aria-labelledby="food-result-heading">
          <h2 id="food-result-heading">Analysis results</h2>
          <div className={styles.results} aria-live="polite">
            {pending && <Loader label="Analyzing your photo…" />}
            {analysis && <FoodAnalysisResult analysis={analysis} />}
            {!pending && !analysis && (
              <p className={styles.state}>
                {error ? 'You can try again or choose another photo.' : 'Your dish and ingredient estimates will appear here.'}
              </p>
            )}
          </div>
          {analysis?.save_token && (
            <div className={styles.saveActions}>
              {save?.status === 'saved' ? (
                <>
                  <span className={styles.hint} role="status">Saved to Analysis History.</span>
                  <Link className="btn btn--secondary btn--sm" to={`/student/history/${save.id}`}>View report</Link>
                </>
              ) : (
                <Button size="sm" onClick={saveReport} loading={saving}>
                  {!saving && <Bookmark size={16} aria-hidden="true" />}
                  {saving ? 'Saving…' : 'Save analysis'}
                </Button>
              )}
              {save?.status === 'failed' && <p className={styles.error} role="alert">{save.message}</p>}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

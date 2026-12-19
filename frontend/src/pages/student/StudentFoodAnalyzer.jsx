import { useEffect, useRef, useState } from 'react'
import { ArrowRight, BookOpen, ScanLine } from 'lucide-react'
import { Link } from 'react-router-dom'
import axiosClient, { toErrorPayload } from '../../api/axiosClient'
import { Button, ImageUpload, Loader } from '../../components/ui'
import styles from './StudentFoodAnalyzer.module.css'

const quantityFormat = new Intl.NumberFormat('en', { maximumFractionDigits: 3 })

function formatQuantity({ estimated_quantity: quantity, unit }) {
  if (quantity == null) return 'Unknown'

  return [quantityFormat.format(quantity), unit].filter(Boolean).join(' ')
}

function AnalysisResult({ analysis }) {
  if (!analysis.is_food) {
    return <p className={styles.state}>We couldn’t identify a dish. Try a clearer photo of one plate.</p>
  }

  const { dish_name: dishName, ingredients, video } = analysis

  return (
    <div className={styles.analysis}>
      <h3 className={styles.dish}>{dishName}</h3>
      {ingredients.length > 0 ? (
        <>
          <table className={styles.ingredients}>
            <thead>
              <tr><th scope="col">Ingredient</th><th scope="col">Estimated quantity</th></tr>
            </thead>
            <tbody>
              {ingredients.map((ingredient, index) => (
                <tr key={`${ingredient.name}-${index}`}>
                  <th scope="row">{ingredient.name}</th>
                  <td>{formatQuantity(ingredient)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={styles.hint}>Ingredients and amounts are estimates for one serving.</p>
        </>
      ) : <p className={styles.hint}>No ingredients could be identified.</p>}

      {video ? (
        <div className={styles.video}>
          <div className={styles.videoTitle}>
            <BookOpen size={18} aria-hidden="true" />
            <span>{video.title}</span>
          </div>
          <Link className="btn btn--secondary btn--sm" to={video.url}>
            {video.can_watch ? 'Watch lesson' : 'View course'}
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      ) : <p className={styles.hint}>No matching video in BeChef yet.</p>}
    </div>
  )
}

export default function StudentFoodAnalyzer() {
  const [image, setImage] = useState(null)
  const [analysis, setAnalysis] = useState(null)
  const [error, setError] = useState(null)
  const [pending, setPending] = useState(false)
  const activeRequest = useRef(null)

  useEffect(() => () => activeRequest.current?.abort(), [])

  function chooseImage(file) {
    setImage(file)
    setAnalysis(null)
    setError(null)
  }

  async function analyzeImage(event) {
    event.preventDefault()
    if (!image || activeRequest.current) return

    const controller = new AbortController()
    activeRequest.current = controller
    setAnalysis(null)
    setError(null)
    setPending(true)

    const form = new FormData()
    form.append('image', image)

    try {
      const response = await axiosClient.post('/student/ai/analyze', form, { signal: controller.signal })
      if (!controller.signal.aborted) setAnalysis(response.data.data)
    } catch (requestError) {
      if (!controller.signal.aborted) setError(toErrorPayload(requestError))
    } finally {
      activeRequest.current = null
      if (!controller.signal.aborted) setPending(false)
    }
  }

  const imageError = error?.errors?.image?.[0]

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
            <fieldset className={styles.picker} disabled={pending} aria-label="Dish photo">
              <ImageUpload onChange={chooseImage} error={imageError} />
            </fieldset>
            {error && !imageError && <p className={styles.error} role="alert">{error.message}</p>}
            <Button className={styles.submit} type="submit" disabled={!image || pending}>
              <ScanLine size={17} aria-hidden="true" />
              {pending ? 'Analyzing…' : 'Analyze food'}
            </Button>
          </form>
        </section>

        <section className={styles.panel} aria-labelledby="food-result-heading">
          <h2 id="food-result-heading">Analysis results</h2>
          <div className={styles.results} aria-live="polite">
            {pending && <Loader label="Analyzing your photo…" />}
            {analysis && <AnalysisResult analysis={analysis} />}
            {!pending && !analysis && (
              <p className={styles.state}>
                {error ? 'You can try again or choose another photo.' : 'Your dish and ingredient estimates will appear here.'}
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

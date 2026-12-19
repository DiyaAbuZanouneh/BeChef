import { ArrowRight, BookOpen } from 'lucide-react'
import { Link } from 'react-router-dom'
import styles from './StudentFoodAnalyzer.module.css'

const quantityFormat = new Intl.NumberFormat('en', { maximumFractionDigits: 3 })

function formatQuantity({ estimated_quantity: quantity, quantity: savedQuantity, unit }) {
  if (quantity == null) return savedQuantity ?? 'Unknown'

  return [quantityFormat.format(quantity), unit].filter(Boolean).join(' ')
}

export default function FoodAnalysisResult({ analysis }) {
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
              {ingredients.map((item, index) => {
                const ingredient = typeof item === 'string' ? { name: item } : item
                return (
                  <tr key={`${ingredient.name}-${index}`}>
                    <th scope="row">{ingredient.name}</th>
                    <td>{formatQuantity(ingredient)}</td>
                  </tr>
                )
              })}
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

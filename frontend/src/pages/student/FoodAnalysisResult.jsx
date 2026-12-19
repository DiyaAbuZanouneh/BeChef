import { ArrowRight, BookOpen } from 'lucide-react'
import { Link } from 'react-router-dom'
import styles from './StudentFoodAnalyzer.module.css'

const quantityFormat = new Intl.NumberFormat('en', { maximumFractionDigits: 3 })

function formatQuantity({ estimated_quantity: quantity, quantity: savedQuantity, unit, basis }) {
  if (quantity == null) return savedQuantity ?? 'Unknown'

  const amount = [quantityFormat.format(quantity), unit].filter(Boolean).join(' ')
  return basis ? `${amount} (recipe estimate)` : amount
}

function IngredientsTable({ ingredients, quantityHeading }) {
  return (
    <table className={styles.ingredients}>
      <thead>
        <tr><th scope="col">Ingredient</th><th scope="col">{quantityHeading}</th></tr>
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
  )
}

export default function FoodAnalysisResult({ analysis }) {
  if (!analysis.is_food) {
    return <p className={styles.state}>We couldn’t identify a dish. Try a clearer photo of one plate.</p>
  }

  const { dish_name: dishName, ingredients, recipe_reference: recipeReference, video } = analysis
  const recipeIngredients = ingredients.some((item) => item.basis === 'recipe_ingredient')

  return (
    <div className={styles.analysis}>
      <h3 className={styles.dish}>{dishName}</h3>
      {analysis.dish_name_source === 'student' && <p className={styles.hint}>Dish name provided by you.</p>}
      {recipeReference && (
        <>
          <h4>{recipeReference.full_recipe ? 'Ingredients for the full recipe' : 'Typical recipe ingredients for one serving'}</h4>
          <IngredientsTable ingredients={recipeReference.ingredients} quantityHeading="Recipe quantity" />
          <p className={styles.hint}>
            Recipe quantities may differ from the dish in the photo. Source:{' '}
            <a href={recipeReference.source_url} target="_blank" rel="noreferrer">{recipeReference.source_name}</a>.
          </p>
        </>
      )}
      {ingredients.length > 0 ? (
        <>
          {recipeReference && <h4>Ingredients identified from the photo</h4>}
          {recipeIngredients && <h4>Likely ingredients for one serving</h4>}
          <IngredientsTable ingredients={ingredients} quantityHeading="Estimated quantity" />
          <p className={styles.hint}>Recipe estimates are for one typical serving. Unknown means the quantity could not be determined.</p>
        </>
      ) : <p className={styles.hint}>No ingredients could be identified from the photo.</p>}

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

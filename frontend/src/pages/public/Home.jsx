import { Link } from 'react-router-dom'

// Placeholder: the landing page is built in Phase 3 (Course browsing).
export default function Home() {
  return (
    <main className="page">
      <h1>BeChef</h1>
      <p>Learn to cook with chefs, one lesson at a time.</p>
      <p>
        <Link to="/login">Log in</Link> · <Link to="/register">Register</Link>
      </p>
    </main>
  )
}

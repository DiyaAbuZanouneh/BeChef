import { useAppDispatch, useAppSelector } from '../app/hooks'
import { selectUser } from '../features/auth/authSelectors'
import { logout } from '../features/auth/authSlice'

// Temporary page body. Member 4's dashboard layout and each phase's real pages replace it.
export default function DashboardPlaceholder({ title }) {
  const dispatch = useAppDispatch()
  const user = useAppSelector(selectUser)

  return (
    <main className="page">
      <h1>{title}</h1>
      <p>
        Signed in as <strong>{user?.name}</strong> ({user?.email}), role: <strong>{user?.role}</strong>
      </p>
      <button type="button" onClick={() => dispatch(logout())}>
        Log out
      </button>
    </main>
  )
}

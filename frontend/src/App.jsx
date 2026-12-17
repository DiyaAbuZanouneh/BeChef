import { useEffect } from 'react'
import { useAppDispatch } from './app/hooks'
import { ToastProvider } from './components/ui'
import { fetchMe } from './features/auth/authSlice'
import AppRoutes from './routes/AppRoutes'

export default function App() {
  const dispatch = useAppDispatch()

  // On every page load: if a token is stored, ask the API who it belongs to.
  // (fetchMe skips itself when there is no token.)
  useEffect(() => {
    dispatch(fetchMe())
  }, [dispatch])

  return (
    <>
      <AppRoutes />
      <ToastProvider />
    </>
  )
}

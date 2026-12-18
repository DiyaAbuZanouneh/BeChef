import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { titleFor } from './documentTitles'

/** Sets the browser tab title from the current route. Render once inside the router. */
export default function DocumentTitle() {
  const { pathname } = useLocation()

  useEffect(() => {
    document.title = titleFor(pathname)
  }, [pathname])

  return null
}

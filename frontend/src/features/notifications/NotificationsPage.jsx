import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { useAppDispatch } from '../../app/hooks'
import Button from '../../components/ui/Button'
import Loader from '../../components/ui/Loader'
import { notificationsService } from './notificationsService'
import { fetchUnreadCount } from './notificationsSlice'
import NotificationIcon from './NotificationIcon'
import { timeAgo } from './timeAgo'
import './NotificationsPage.css'

const PER_PAGE = 15

/** Full list of the signed-in user's notifications. Used under /admin, /chef and /student. */
export default function NotificationsPage() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [state, setState] = useState({ status: 'loading', items: [], meta: null, unread: 0 })

  // Only the newest request may update the screen, so a slow old answer cannot overwrite a newer one.
  const latestRequest = useRef(0)

  const load = useCallback((nextFilter, nextPage) => {
    const request = ++latestRequest.current
    return notificationsService
      .list({ page: nextPage, per_page: PER_PAGE, unread: nextFilter === 'unread' ? 1 : undefined })
      .then((data) => {
        if (request === latestRequest.current) {
          setState({ status: 'ready', items: data.data, meta: data.meta, unread: data.unread_count })
        }
      })
      .catch(() => {
        if (request === latestRequest.current) setState((previous) => ({ ...previous, status: 'failed' }))
      })
  }, [])

  useEffect(() => {
    load(filter, page)
  }, [filter, page, load])

  function changeFilter(next) {
    setState((previous) => ({ ...previous, status: 'loading' }))
    setPage(1)
    setFilter(next)
  }

  function changePage(next) {
    setState((previous) => ({ ...previous, status: 'loading' }))
    setPage(next)
  }

  async function open(item) {
    if (!item.read_at) {
      await notificationsService.markRead(item.id).catch(() => null)
      dispatch(fetchUnreadCount())
    }
    if (item.url) navigate(item.url)
    else load(filter, page)
  }

  async function markAll() {
    await notificationsService.markAllRead()
    dispatch(fetchUnreadCount())
    load(filter, page)
  }

  const { status, items, meta, unread } = state

  return (
    <div className="page notif-page">
      <header className="notif-page__header">
        <div>
          <h1>Notifications</h1>
          <p className="text-muted">{unread ? `${unread} unread` : 'You are all caught up.'}</p>
        </div>
        <Button variant="secondary" size="sm" onClick={markAll} disabled={unread === 0}>
          Mark all as read
        </Button>
      </header>

      <div className="notif-page__tabs" role="tablist" aria-label="Filter notifications">
        {[['all', 'All'], ['unread', 'Unread']].map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            className={`notif-page__tab${filter === value ? ' notif-page__tab--active' : ''}`}
            onClick={() => changeFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {status === 'loading' && <Loader label="Loading notifications…" />}
      {status === 'failed' && <p className="notif-page__empty" role="alert">Could not load notifications.</p>}

      {status === 'ready' && items.length === 0 && (
        <p className="notif-page__empty" role="status">
          <Bell size={28} aria-hidden="true" />
          {filter === 'unread' ? 'No unread notifications.' : 'No notifications yet.'}
        </p>
      )}

      {status === 'ready' && items.length > 0 && (
        <ul className="notif-page__list">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={`notif-page__item${item.read_at ? '' : ' notif-page__item--unread'}`}
                onClick={() => open(item)}
              >
                <NotificationIcon type={item.key} />
                <span className="notif-page__text">
                  <strong>{item.title}</strong>
                  <span>{item.body}</span>
                </span>
                <span className="notif-page__meta">
                  <time dateTime={item.created_at}>{timeAgo(item.created_at)}</time>
                  {!item.read_at && <span className="notif-page__dot" role="img" aria-label="Unread" />}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {status === 'ready' && meta && meta.last_page > 1 && (
        <nav className="notif-page__pager" aria-label="Notifications pages">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => changePage(page - 1)}>
            Previous
          </Button>
          <span className="text-muted">Page {meta.current_page} of {meta.last_page}</span>
          <Button variant="secondary" size="sm" disabled={page >= meta.last_page} onClick={() => changePage(page + 1)}>
            Next
          </Button>
        </nav>
      )}
    </div>
  )
}

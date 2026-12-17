import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { Button, Card, Loader } from '../../components/ui'
import {
  selectAdminStats,
  selectAdminStatsError,
  selectAdminStatsStatus,
} from '../../features/adminStats/adminStatsSelectors'
import { fetchAdminStats } from '../../features/adminStats/adminStatsSlice'
import AdminDashboardCharts from './AdminDashboardCharts'
import AdminPageHeader from './AdminPageHeader'
import './AdminDashboard.css'

const wholeNumber = new Intl.NumberFormat('en')
const amount = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function DashboardSummary({ stats }) {
  return (
    <section className="admin-dashboard__summary" aria-label="Platform totals">
      <Card className="admin-dashboard__featured" title="Total revenue">
        <p className="admin-dashboard__value">{amount.format(Number(stats.total_revenue))}</p>
      </Card>
      <Card title="Total users">
        <p className="admin-dashboard__value">{wholeNumber.format(stats.total_users)}</p>
        <ul className="admin-dashboard__roles">
          <li>Students <strong>{wholeNumber.format(stats.users_by_role.student)}</strong></li>
          <li>Chefs <strong>{wholeNumber.format(stats.users_by_role.chef)}</strong></li>
          <li>Admins <strong>{wholeNumber.format(stats.users_by_role.admin)}</strong></li>
        </ul>
      </Card>
      <Card title="Enrollments">
        <p className="admin-dashboard__value">{wholeNumber.format(stats.total_enrollments)}</p>
      </Card>
      <Card title="Pending chef requests">
        <p className="admin-dashboard__value">{wholeNumber.format(stats.pending_chef_requests)}</p>
      </Card>
      <Card title="Unread messages">
        <Link className="admin-dashboard__stat-link" to="/admin/messages?unread=1">
          <span className="admin-dashboard__value">{wholeNumber.format(stats.unread_contact_messages)}</span>
          <span className="admin-dashboard__stat-action">View unread messages</span>
        </Link>
      </Card>
    </section>
  )
}

export default function AdminDashboard() {
  const dispatch = useAppDispatch()
  const stats = useAppSelector(selectAdminStats)
  const status = useAppSelector(selectAdminStatsStatus)
  const error = useAppSelector(selectAdminStatsError)

  useEffect(() => {
    dispatch(fetchAdminStats())
  }, [dispatch])

  return (
    <div className="page admin-dashboard">
      <AdminPageHeader title="Admin dashboard" description="Track platform activity and items that need your attention." />

      <div className="stack">
        {(status === 'idle' || status === 'loading') && (
          <Loader label={stats ? 'Refreshing dashboard statistics…' : 'Loading dashboard statistics…'} />
        )}

        {status === 'failed' && (
          <div className="admin-dashboard__error row">
            <p role="alert">{error?.message ?? 'Could not load dashboard statistics.'}</p>
            <Button variant="secondary" size="sm" onClick={() => dispatch(fetchAdminStats())}>Try again</Button>
          </div>
        )}

        {stats && (
          <>
            <DashboardSummary stats={stats} />
            <AdminDashboardCharts
              revenueByMonth={stats.revenue_by_month}
              newUsersByMonth={stats.new_users_by_month}
              topCourses={stats.top_courses}
            />
          </>
        )}
      </div>
    </div>
  )
}

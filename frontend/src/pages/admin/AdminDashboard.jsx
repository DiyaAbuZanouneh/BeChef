<<<<<<< HEAD
import DashboardPlaceholder from "../../components/DashboardPlaceholder";

export default function AdminDashboard() {
  return <DashboardPlaceholder title="Admin dashboard" />;
=======
import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { Button, Card, Loader } from '../../components/ui'
import {
  selectAdminStats,
  selectAdminStatsError,
  selectAdminStatsStatus,
} from '../../features/adminStats/adminStatsSelectors'
import { fetchAdminStats } from '../../features/adminStats/adminStatsSlice'
import AdminDashboardCharts from './AdminDashboardCharts'
import './AdminDashboard.css'

const wholeNumber = new Intl.NumberFormat('en')
const amount = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function DashboardSummary({ stats }) {
  return (
    <section className="admin-dashboard__summary" aria-label="Platform totals">
      <Card title="Total users">
        <p className="admin-dashboard__value">{wholeNumber.format(stats.total_users)}</p>
        <ul className="admin-dashboard__roles">
          <li>{wholeNumber.format(stats.users_by_role.student)} students</li>
          <li>{wholeNumber.format(stats.users_by_role.chef)} chefs</li>
          <li>{wholeNumber.format(stats.users_by_role.admin)} admins</li>
        </ul>
      </Card>
      <Card title="Total revenue">
        <p className="admin-dashboard__value">{amount.format(Number(stats.total_revenue))}</p>
      </Card>
      <Card title="Enrollments">
        <p className="admin-dashboard__value">{wholeNumber.format(stats.total_enrollments)}</p>
      </Card>
      <Card title="Pending chef requests">
        <p className="admin-dashboard__value">{wholeNumber.format(stats.pending_chef_requests)}</p>
      </Card>
      <Card title="Unread messages">
        <p className="admin-dashboard__value">{wholeNumber.format(stats.unread_contact_messages)}</p>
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
      <h1 className="page__title">Admin dashboard</h1>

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
>>>>>>> 01d0b0c2037ee26763e18f4a50a9c3cfe34a9812
}

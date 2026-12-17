import { useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { Button, Card, DataTable, Loader } from '../../components/ui'
import {
  selectAdminStats,
  selectAdminStatsError,
  selectAdminStatsStatus,
} from '../../features/adminStats/adminStatsSelectors'
import { fetchAdminStats } from '../../features/adminStats/adminStatsSlice'
import AdminDashboardCharts, { MetricSparkline, TopCoursesCard } from './AdminDashboardCharts'
import AdminPageHeader from './AdminPageHeader'
import './AdminDashboard.css'

const wholeNumber = new Intl.NumberFormat('en')
const decimalAmount = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const shortDate = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' })

function DashboardMetric({ title, value, detail, trend, dataKey, children }) {
  return (
    <Card className="admin-dashboard__metric" title={title}>
      <p className="admin-dashboard__value">{value}</p>
      {detail && <p className="admin-dashboard__card-period">{detail}</p>}
      {children}
      <MetricSparkline data={trend} dataKey={dataKey} />
    </Card>
  )
}

function DashboardShortcut({ title, count, to, label }) {
  return (
    <div className="admin-dashboard__shortcut">
      <h4>{title}</h4>
      <Link className="admin-dashboard__stat-link" to={to}>
        <span className="admin-dashboard__value">{wholeNumber.format(count)}</span>
        <span className="admin-dashboard__stat-action">{label}</span>
      </Link>
    </div>
  )
}

function DashboardSummary({ stats, formatRevenue }) {
  return (
    <section className="admin-dashboard__summary" aria-label="Platform totals">
      <DashboardMetric title="Total users" value={wholeNumber.format(stats.total_users)} trend={stats.new_users_by_month} dataKey="count">
        <ul className="admin-dashboard__roles">
          <li>Students <strong>{wholeNumber.format(stats.users_by_role.student)}</strong></li>
          <li>Chefs <strong>{wholeNumber.format(stats.users_by_role.chef)}</strong></li>
          <li>Admins <strong>{wholeNumber.format(stats.users_by_role.admin)}</strong></li>
        </ul>
      </DashboardMetric>
      <DashboardMetric title="Enrollments" value={wholeNumber.format(stats.total_enrollments)} detail="All-time enrollments" trend={stats.enrollments_by_month} dataKey="count" />
      <DashboardMetric title="Total revenue" value={formatRevenue(stats.total_revenue).replace(/\u00a0/g, ' ')} detail="All-time recorded revenue" trend={stats.revenue_by_month} dataKey="revenue" />
      <Card className="admin-dashboard__actions" title="Needs attention">
        <DashboardShortcut title="Pending chef requests" count={stats.pending_chef_requests} to="/admin/chefs" label="Review pending requests" />
        <DashboardShortcut title="Unread messages" count={stats.unread_contact_messages} to="/admin/messages?unread=1" label="View unread messages" />
      </Card>
    </section>
  )
}

function RecentEnrollments({ enrollments, formatRevenue }) {
  const columns = [
    {
      key: 'course_title', header: 'Course',
      render: ({ course_title: course, student_name: student, created_at: date }) => (
        <>
          {course}
          <span className="admin-dashboard__enrollment-detail">{student} · <time dateTime={date}>{shortDate.format(new Date(date))}</time></span>
        </>
      ),
    },
    { key: 'student_name', header: 'Student' },
    { key: 'created_at', header: 'Date', render: ({ created_at: date }) => <time dateTime={date}>{shortDate.format(new Date(date))}</time> },
    { key: 'amount_paid', header: 'Paid', render: ({ amount_paid: amount }) => Number(amount) === 0 ? 'Free' : formatRevenue(amount) },
  ]

  return (
    <Card className="admin-dashboard__recent" title="Recent enrollments">
      <DataTable columns={columns} data={enrollments} emptyMessage="No enrollments yet." />
    </Card>
  )
}

export default function AdminDashboard() {
  const dispatch = useAppDispatch()
  const stats = useAppSelector(selectAdminStats)
  const status = useAppSelector(selectAdminStatsStatus)
  const error = useAppSelector(selectAdminStatsError)
  const currency = stats?.revenue_currency
  const formatRevenue = useMemo(() => {
    if (!/^[A-Z]{3}$/.test(currency ?? '')) return decimalAmount.format

    return new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'code' }).format
  }, [currency])

  useEffect(() => {
    dispatch(fetchAdminStats())
  }, [dispatch])

  return (
    <div className="page admin-dashboard">
      <AdminPageHeader title="Admin dashboard" description="Track platform activity and items that need your attention." />

      <div className="admin-dashboard__content">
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
            <DashboardSummary stats={stats} formatRevenue={formatRevenue} />
            <AdminDashboardCharts
              revenueByMonth={stats.revenue_by_month}
              newUsersByMonth={stats.new_users_by_month}
              enrollmentsByMonth={stats.enrollments_by_month}
              currency={currency}
              formatRevenue={formatRevenue}
            />
            <section className="admin-dashboard__activity" aria-label="Enrollment activity">
              <RecentEnrollments enrollments={stats.recent_enrollments} formatRevenue={formatRevenue} />
              <TopCoursesCard courses={stats.top_courses} />
            </section>
          </>
        )}
      </div>
    </div>
  )
}

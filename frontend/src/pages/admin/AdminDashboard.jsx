import { useEffect, useMemo } from 'react'
import { Star } from 'lucide-react'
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
import styles from './AdminDashboard.module.css'

const wholeNumber = new Intl.NumberFormat('en')
const decimalAmount = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const shortDate = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' })

function DashboardMetric({ title, value, detail, trend, dataKey, children }) {
  return (
    <Card className={styles.metric} title={title}>
      <p className={styles.value}>{value}</p>
      {detail && <p className={styles.cardPeriod}>{detail}</p>}
      {children}
      <MetricSparkline data={trend} dataKey={dataKey} />
    </Card>
  )
}

function DashboardShortcut({ title, count, to, label }) {
  return (
    <div className={styles.shortcut}>
      <h4>{title}</h4>
      <Link className={styles.statLink} to={to}>
        <span className={styles.value}>{wholeNumber.format(count)}</span>
        <span className={styles.statAction}>{label}</span>
      </Link>
    </div>
  )
}

function DashboardSummary({ stats, formatRevenue }) {
  return (
    <section className={styles.summary} aria-label="Platform totals">
      <DashboardMetric title="Total users" value={wholeNumber.format(stats.total_users)} trend={stats.new_users_by_month} dataKey="count">
        <ul className={styles.roles}>
          <li>Students <strong>{wholeNumber.format(stats.users_by_role.student)}</strong></li>
          <li>Chefs <strong>{wholeNumber.format(stats.users_by_role.chef)}</strong></li>
          <li>Admins <strong>{wholeNumber.format(stats.users_by_role.admin)}</strong></li>
        </ul>
      </DashboardMetric>
      <DashboardMetric title="Enrollments" value={wholeNumber.format(stats.total_enrollments)} detail="All-time enrollments" trend={stats.enrollments_by_month} dataKey="count" />
      <DashboardMetric title="Total revenue" value={formatRevenue(stats.total_revenue).replace(/\u00a0/g, ' ')} detail="All-time recorded revenue" trend={stats.revenue_by_month} dataKey="revenue" />
      <Card className={styles.actions} title="Needs attention">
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
          <span className={styles.enrollmentDetail}>{student} · <time dateTime={date}>{shortDate.format(new Date(date))}</time></span>
        </>
      ),
    },
    { key: 'student_name', header: 'Student' },
    { key: 'created_at', header: 'Date', render: ({ created_at: date }) => <time dateTime={date}>{shortDate.format(new Date(date))}</time> },
    { key: 'amount_paid', header: 'Paid', render: ({ amount_paid: amount }) => Number(amount) === 0 ? 'Free' : formatRevenue(amount) },
  ]

  return (
    <Card className={styles.recent} title="Recent enrollments">
      <DataTable columns={columns} data={enrollments} emptyMessage="No enrollments yet." />
    </Card>
  )
}

function RecentReviews({ reviews = [] }) {
  return (
    <Card
      className={styles.panel}
      title="Recent reviews"
      footer={<Link className="btn btn--secondary btn--sm" to="/admin/reviews">View all reviews</Link>}
    >
      {reviews.length === 0 ? (
        <p className="page-message">No reviews yet.</p>
      ) : (
        <ul className={styles.reviewList} role="list">
          {reviews.map(({ id, student_name: student, course_title: course, rating, comment }) => (
            <li key={id} className={styles.review}>
              <div className={styles.reviewIdentity}>
                <strong>{student}</strong>
                <span>{course}</span>
              </div>
              <span className={styles.reviewRating}>
                <Star size={14} aria-hidden="true" />
                {rating} / 5
              </span>
              <p className={styles.reviewComment}>{comment?.trim() || 'No written comment.'}</p>
            </li>
          ))}
        </ul>
      )}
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
    <div className={`page ${styles.dashboard}`}>
      <AdminPageHeader variant="dashboard" title="Admin dashboard" description="Track platform activity and items that need your attention." />

      <div className={styles.content}>
        {(status === 'idle' || status === 'loading') && (
          <Loader label={stats ? 'Refreshing dashboard statistics…' : 'Loading dashboard statistics…'} />
        )}

        {status === 'failed' && (
          <div className={`${styles.error} row`}>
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
            <section className={styles.activity} aria-label="Recent course activity">
              <RecentEnrollments enrollments={stats.recent_enrollments} formatRevenue={formatRevenue} />
              <RecentReviews reviews={stats.recent_reviews} />
            </section>
            <TopCoursesCard courses={stats.top_courses} />
          </>
        )}
      </div>
    </div>
  )
}

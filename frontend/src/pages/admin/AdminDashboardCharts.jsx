import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { Card } from '../../components/ui'

const shortMonth = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' })
const monthAndYear = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const monthRange = new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric', timeZone: 'UTC' })
const compactNumber = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })

const monthDate = (month) => new Date(`${month}-01T00:00:00Z`)
const monthTick = (month) => shortMonth.format(monthDate(month))
const monthLabel = (month) => monthAndYear.format(monthDate(month))
const numberTick = (value) => compactNumber.format(value)

const gridColor = 'var(--color-border)'
const axisTick = { fill: 'var(--color-text-muted)' }
const brandColor = 'var(--color-brand-600)'
const enrollmentColor = 'var(--color-text)'
const chartTooltip = { borderColor: gridColor, borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-md)' }

function periodLabel(data) {
  if (data.length === 0) return 'Last 6 months'

  return monthRange.formatRange(monthDate(data[0].month), monthDate(data.at(-1).month))
}

export function MetricSparkline({ data, dataKey }) {
  if (!data?.length) return null

  const points = data.map((point) => ({ value: Number(point[dataKey]) }))

  return (
    <div className="admin-dashboard__sparkline" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} accessibilityLayer={false} margin={{ top: 2, left: 0, right: 0, bottom: 0 }}>
          <Area type="monotone" dataKey="value" stroke={brandColor} fill={brandColor} fillOpacity={0.12} strokeWidth={1.5} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

function RevenueChart({ data, currency, formatRevenue }) {
  const title = currency ? `Revenue by month (${currency})` : 'Revenue by month'

  return (
    <Card className="admin-dashboard__panel" title={title}>
      <p className="admin-dashboard__chart-period">{periodLabel(data)}</p>
      <div className="admin-dashboard__chart">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} title={title} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 4" />
            <XAxis dataKey="month" tickFormatter={monthTick} tick={axisTick} tickLine={false} axisLine={false} />
            <YAxis
              width={52}
              domain={[0, 'auto']}
              tickFormatter={numberTick}
              tick={axisTick}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip labelFormatter={monthLabel} formatter={formatRevenue} contentStyle={chartTooltip} />
            <Area
              type="monotone"
              dataKey="revenue"
              name="Revenue"
              stroke={brandColor}
              fill={brandColor}
              fillOpacity={0.18}
              strokeWidth={2}
              dot={{ r: 3, fill: brandColor, stroke: 'var(--color-surface)' }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

function MonthlyActivityChart({ data }) {
  return (
    <Card className="admin-dashboard__panel" title="New users and enrollments">
      <p className="admin-dashboard__chart-period">{periodLabel(data)}</p>
      <div className="admin-dashboard__chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} title="New users and enrollments by month" margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 4" />
            <XAxis dataKey="month" tickFormatter={monthTick} tick={axisTick} tickLine={false} axisLine={false} />
            <YAxis width={36} allowDecimals={false} tickFormatter={numberTick} tick={axisTick} tickLine={false} axisLine={false} />
            <Tooltip labelFormatter={monthLabel} contentStyle={chartTooltip} cursor={{ fill: 'var(--color-brand-50)' }} />
            <Legend />
            <Bar dataKey="users" name="New users" fill={brandColor} maxBarSize={16} radius={[3, 3, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="enrollments" name="Enrollments" fill={enrollmentColor} maxBarSize={16} radius={[3, 3, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

function TopCoursesChart({ courses }) {
  if (courses.length === 0) {
    return <p className="page-message">No course enrollments yet.</p>
  }

  const courseTitles = new Map(courses.map(({ id, title }) => [id, title]))

  function courseTick(id) {
    const title = courseTitles.get(id)
    return title.length > 16 ? `${title.slice(0, 15)}…` : title
  }

  return (
    <div className="admin-dashboard__chart admin-dashboard__chart--ranking">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={courses} layout="vertical" title="Top courses by enrollments">
          <CartesianGrid horizontal={false} stroke={gridColor} strokeDasharray="3 4" />
          <XAxis type="number" allowDecimals={false} tickFormatter={numberTick} tick={axisTick} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="id" tickFormatter={courseTick} width={116} tick={axisTick} tickLine={false} axisLine={false} />
          <Tooltip labelFormatter={(id) => courseTitles.get(id)} contentStyle={chartTooltip} cursor={{ fill: 'var(--color-brand-50)' }} />
          <Bar dataKey="enrollments_count" name="Enrollments" fill={brandColor} radius={[0, 4, 4, 0]} maxBarSize={24} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function TopCoursesCard({ courses }) {
  return (
    <Card className="admin-dashboard__panel" title="Top courses by enrollments">
      <p className="admin-dashboard__chart-period">All time</p>
      <TopCoursesChart courses={courses} />
    </Card>
  )
}

export default function AdminDashboardCharts({ revenueByMonth, newUsersByMonth, enrollmentsByMonth = [], currency, formatRevenue }) {
  const revenuePoints = revenueByMonth.map(({ month, revenue }) => ({ month, revenue: Number(revenue) }))
  const enrollments = new Map(enrollmentsByMonth.map(({ month, count }) => [month, count]))
  const activity = newUsersByMonth.map(({ month, count }) => ({ month, users: count, enrollments: enrollments.get(month) }))

  return (
    <section className="admin-dashboard__charts" aria-label="Platform charts">
      <RevenueChart data={revenuePoints} currency={currency} formatRevenue={formatRevenue} />
      <MonthlyActivityChart data={activity} />
    </section>
  )
}

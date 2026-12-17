import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { Card } from '../../components/ui'

const shortMonth = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' })
const monthAndYear = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const compactNumber = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
const revenueAmount = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const monthTick = (month) => shortMonth.format(new Date(`${month}-01T00:00:00Z`))
const monthLabel = (month) => monthAndYear.format(new Date(`${month}-01T00:00:00Z`))
const numberTick = (value) => compactNumber.format(value)

const gridColor = 'var(--color-border)'
const axisTick = { fill: 'var(--color-text-muted)' }
const brandColor = 'var(--color-brand-600)'
const chartTooltip = { borderColor: gridColor, borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-md)' }

function MonthlyChart({ title, data, dataKey, label, formatValue, color, allowDecimals = true }) {
  return (
    <Card title={title}>
      <p className="admin-dashboard__chart-period">Last 6 months</p>
      <div className="admin-dashboard__chart">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} title={title} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 4" />
            <XAxis dataKey="month" tickFormatter={monthTick} tick={axisTick} tickLine={false} axisLine={false} />
            <YAxis
              width={52}
              allowDecimals={allowDecimals}
              domain={[0, 'auto']}
              tickFormatter={numberTick}
              tick={axisTick}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip labelFormatter={monthLabel} formatter={formatValue} contentStyle={chartTooltip} />
            <Area
              dataKey={dataKey}
              name={label}
              stroke={color}
              fill={color}
              fillOpacity={0.1}
              strokeWidth={2}
              dot={{ r: 3, fill: color, stroke: 'var(--color-surface)' }}
              isAnimationActive={false}
            />
          </AreaChart>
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
    <div className="admin-dashboard__chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={courses} layout="vertical" title="Top courses by enrollments">
          <CartesianGrid horizontal={false} stroke={gridColor} />
          <XAxis type="number" allowDecimals={false} tickFormatter={numberTick} tick={axisTick} tickLine={false} />
          <YAxis type="category" dataKey="id" tickFormatter={courseTick} width={116} tick={axisTick} tickLine={false} />
          <Tooltip labelFormatter={(id) => courseTitles.get(id)} contentStyle={chartTooltip} cursor={{ fill: 'var(--color-brand-50)' }} />
          <Bar dataKey="enrollments_count" name="Enrollments" fill={brandColor} radius={[0, 4, 4, 0]} maxBarSize={24} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export default function AdminDashboardCharts({ revenueByMonth, newUsersByMonth, topCourses }) {
  const revenuePoints = revenueByMonth.map(({ month, revenue }) => ({ month, revenue: Number(revenue) }))

  return (
    <section className="admin-dashboard__charts" aria-label="Platform charts">
      <MonthlyChart
        title="Revenue by month"
        data={revenuePoints}
        dataKey="revenue"
        label="Revenue"
        color={brandColor}
        formatValue={(value) => revenueAmount.format(value)}
      />
      <MonthlyChart title="New users by month" data={newUsersByMonth} dataKey="count" label="New users" color="var(--color-text)" allowDecimals={false} />
      <Card className="admin-dashboard__rankings" title="Top courses by enrollments">
        <TopCoursesChart courses={topCourses} />
      </Card>
    </section>
  )
}

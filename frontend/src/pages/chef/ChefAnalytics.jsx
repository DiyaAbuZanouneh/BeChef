import { useId, useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BarChart3, Star, TrendingUp } from 'lucide-react'
import './ChefAnalytics.css'

const numberFormat = new Intl.NumberFormat()
const shortMonth = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' })
const fullMonth = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const shortDate = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const fullDate = new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const monthDate = (value) => new Date(`${value}-01T00:00:00Z`)
const dayDate = (value) => new Date(`${value}T00:00:00Z`)
const total = (data) => data.reduce((sum, point) => sum + point.count, 0)
const axisTick = { fill: 'var(--color-text-muted)', fontSize: 11 }
const gridColor = 'var(--color-border)'
const brand = 'var(--color-brand-600)'
const tooltipStyle = { borderColor: gridColor, borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-md)', fontSize: 12 }
const margin = { top: 12, right: 12, left: 0, bottom: 0 }

function ChartPanel({ title, description, children, summary }) {
  return (
    <section className="chef-analytics__panel">
      <header className="chef-analytics__panel-head">
        <div><h3>{title}</h3><p>{description}</p></div>
        {summary && <span className="chef-analytics__summary">{summary}</span>}
      </header>
      {children}
    </section>
  )
}

function ChartEmpty({ children }) {
  return <div className="chef-analytics__empty"><BarChart3 size={26} aria-hidden="true" /><p>{children}</p></div>
}

function EnrollmentChart({ data, animate }) {
  const count = total(data)

  return (
    <ChartPanel title="Enrollment growth" description="New enrollments by month · Last 6 months" summary={`${numberFormat.format(count)} total`}>
      {count === 0 ? <ChartEmpty>No enrollments in this period yet.</ChartEmpty> : (
        <div className="chef-analytics__chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={margin} title="Monthly new enrollments">
              <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 4" />
              <XAxis dataKey="month" tickFormatter={(month) => shortMonth.format(monthDate(month))} tick={axisTick} tickLine={false} axisLine={false} />
              <YAxis width={38} allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip labelFormatter={(month) => fullMonth.format(monthDate(month))} contentStyle={tooltipStyle} cursor={{ fill: 'var(--color-brand-50)' }} />
              <Bar dataKey="count" name="Enrollments" fill={brand} radius={[5, 5, 0, 0]} maxBarSize={42} isAnimationActive={animate} animationDuration={650} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <p className="chef-analytics__note">Current month is month-to-date; earlier months are complete.</p>
    </ChartPanel>
  )
}

function ActivityChart({ data, animate, days }) {
  const gradientId = useId()
  const count = total(data)
  const peak = data.reduce((best, point) => point.count > (best?.count ?? 0) ? point : best, null)

  return (
    <ChartPanel title="Learning activity" description={`Daily lesson completions · Last ${days} days`} summary={`${numberFormat.format(count)} completed`}>
      {count === 0 ? <ChartEmpty>No lessons completed in this period yet.</ChartEmpty> : (
        <>
          <div className="chef-analytics__chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={margin} title="Daily lesson completions">
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={brand} stopOpacity={0.28} />
                    <stop offset="100%" stopColor={brand} stopOpacity={0.015} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={gridColor} strokeDasharray="3 4" />
                <XAxis dataKey="date" tickFormatter={(date) => shortDate.format(dayDate(date))} tick={axisTick} tickLine={false} axisLine={false} minTickGap={20} />
                <YAxis width={38} allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} />
                <Tooltip labelFormatter={(date) => fullDate.format(dayDate(date))} contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="count" name="Lessons completed" stroke={brand} strokeWidth={2.5} fill={`url(#${gradientId})`} activeDot={{ r: 5 }} isAnimationActive={animate} animationDuration={700} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {peak && <p className="chef-analytics__note"><TrendingUp size={16} aria-hidden="true" /> Peak day: {fullDate.format(dayDate(peak.date))} · {peak.count} completed</p>}
        </>
      )}
    </ChartPanel>
  )
}

function CompletionChart({ courses, rate }) {
  const [showAll, setShowAll] = useState(false)
  const sorted = [...courses].sort((a, b) => b.enrollments - a.enrollments)
  return (
    <ChartPanel title="Course completion" description="Students who finished every current lesson" summary={rate === null ? 'No data' : `${rate}% overall`}>
      {sorted.length === 0 ? <ChartEmpty>No courses yet.</ChartEmpty> : (
        <div className="chef-analytics__completion">
          {(showAll ? sorted : sorted.slice(0, 5)).map((course) => (
            <div key={course.id}>
              <div className="chef-analytics__completion-label">
                <strong>{course.title}</strong>
                <span>{course.rate === null ? (course.enrollments ? 'No lessons yet' : 'No enrollments') : `${course.completed}/${course.eligible} · ${course.rate}%`}</span>
              </div>
              <div className="chef-analytics__track" role="img" aria-label={course.rate === null ? 'Completion unavailable' : `${course.completed} of ${course.eligible} enrollments completed`}>
                <span style={{ width: `${course.rate ?? 0}%` }} />
              </div>
            </div>
          ))}
          <div className="chef-analytics__legend"><span><i /> Completed</span><span><i /> Not completed</span></div>
          {sorted.length > 5 && <button className="btn btn--ghost" type="button" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show less' : `View all ${sorted.length} courses`}</button>}
        </div>
      )}
      <p className="chef-analytics__note">Courses without lessons are excluded from the completion rate.</p>
    </ChartPanel>
  )
}

function RatingChart({ data, average, count }) {
  return (
    <ChartPanel title="Student satisfaction" description="Rating distribution across selected courses">
      {count === 0 ? <ChartEmpty>No student reviews yet.</ChartEmpty> : (
        <div className="chef-analytics__ratings">
          <div className="chef-analytics__rating-score">
            <strong>{average?.toFixed(1)}<small> / 5</small></strong>
            <span><Star size={16} fill="currentColor" aria-hidden="true" /> {count} {count === 1 ? 'review' : 'reviews'}</span>
          </div>
          <div className="chef-analytics__distribution">
            {data.map(({ rating, count: votes }) => (
              <div key={rating} className="chef-analytics__rating-row">
                <span>{rating} <Star size={12} aria-hidden="true" /></span>
                <div className="chef-analytics__track" role="img" aria-label={`${votes} reviews rated ${rating} stars`}><span style={{ width: `${votes * 100 / count}%` }} /></div>
                <span>{votes}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <p className="chef-analytics__note">All recorded ratings for the selected courses.</p>
    </ChartPanel>
  )
}

export function RecentReviews({ reviews }) {
  return (
    <section className="chef-dash__section">
      <h2>Recent student feedback</h2>
      <div className="chef-dash__panel chef-analytics__reviews">
        {reviews.length === 0 ? <ChartEmpty>No student reviews yet.</ChartEmpty> : reviews.map((review) => (
          <article className="chef-analytics__review" key={review.id}>
            <div className="chef-analytics__review-top">
              <strong>{review.student_name}</strong>
              <span aria-label={`${review.rating} out of 5 stars`}><Star size={15} fill="currentColor" aria-hidden="true" /> {review.rating}/5</span>
            </div>
            <p>{review.course_title} · {shortDate.format(new Date(review.created_at))}</p>
            {review.comment && <p className="chef-analytics__comment">{review.comment}</p>}
          </article>
        ))}
      </div>
    </section>
  )
}

export default function ChefAnalytics({ analytics, days }) {
  const [reduceMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const { stats } = analytics
  return (
    <div className="chef-analytics">
      <EnrollmentChart data={analytics.enrollment_trend} animate={!reduceMotion} />
      <ActivityChart data={analytics.learning_activity} days={days} animate={!reduceMotion} />
      <CompletionChart courses={analytics.course_completion} rate={stats.completion_rate} />
      <RatingChart data={analytics.rating_distribution} average={stats.average_rating} count={stats.review_count} />
    </div>
  )
}

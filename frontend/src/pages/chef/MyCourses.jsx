import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '../../app/hooks'
import { Button } from '../../components/ui'
import {
  selectChefCourses,
  selectChefCoursesError,
  selectChefCoursesStatus,
} from '../../features/chefCourses/chefCoursesSelectors'
import { fetchChefCourses } from '../../features/chefCourses/chefCoursesSlice'
import CourseCard from './CourseCard'
import './MyCourses.css'

export default function MyCourses() {
  const dispatch = useAppDispatch()
  const courses = useAppSelector(selectChefCourses)
  const status = useAppSelector(selectChefCoursesStatus)
  const error = useAppSelector(selectChefCoursesError)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    dispatch(fetchChefCourses())
  }, [dispatch])

  const loading = status === 'idle' || status === 'loading'
  const published = courses.filter((course) => course.is_published).length
  const filters = [
    { id: 'all', label: 'All courses', count: courses.length },
    { id: 'published', label: 'Published', count: published },
    { id: 'drafts', label: 'Drafts', count: courses.length - published },
  ]
  const query = search.trim().toLowerCase()
  const visibleCourses = courses.filter((course) => {
    const matchesStatus = filter === 'all' || (filter === 'published' ? course.is_published : !course.is_published)
    return matchesStatus && course.title.toLowerCase().includes(query)
  })

  function clearFilters() {
    setFilter('all')
    setSearch('')
  }

  return (
    <section className="my-courses" aria-labelledby="courses-heading">
      <div className="my-courses__heading">
        <h1 id="courses-heading">My courses</h1>
        <Link className="btn btn--primary" to="/chef/courses/new">
          <span aria-hidden="true">＋</span> Create course
        </Link>
      </div>

      <div className="my-courses__toolbar">
        <div className="my-courses__filters" role="group" aria-label="Course status">
          {filters.map(({ id, label, count }) => (
            <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
              {label} <span>{loading ? '–' : count}</span>
            </button>
          ))}
        </div>
        <label className="my-courses__search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="10" cy="10" r="7" />
            <path d="m15 15 6 6" />
          </svg>
          <input type="search" aria-label="Search courses" placeholder="Search courses"
            value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
      </div>

      {loading && (
        <div className="my-courses__grid" role="status">
          <span className="sr-only">Loading courses</span>
          {[1, 2, 3].map((id) => <div className="my-courses__skeleton" key={id} />)}
        </div>
      )}
      {status === 'failed' && (
        <div className="my-courses__message" role="alert">
          <h2>Could not load courses</h2>
          <p>{error?.message}</p>
          <Button variant="secondary" onClick={() => dispatch(fetchChefCourses())}>Try again</Button>
        </div>
      )}
      {status === 'succeeded' && (
        <div aria-live="polite">
          {visibleCourses.length > 0 ? (
            <div className="my-courses__grid">
              {visibleCourses.map((course) => <CourseCard key={course.id} course={course} />)}
            </div>
          ) : courses.length === 0 ? (
            <div className="my-courses__message">
              <h2>No courses yet</h2>
              <p>Your drafts and published courses will appear here.</p>
            </div>
          ) : (
            <div className="my-courses__message">
              <h2>No matching courses</h2>
              <Button variant="secondary" onClick={clearFilters}>Clear filters</Button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

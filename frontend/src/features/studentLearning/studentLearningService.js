import axiosClient from '../../api/axiosClient'

export const studentLearningService = {
  // Numbers, "continue learning" card and latest badges for the dashboard home.
  async dashboard(signal) {
    const { data } = await axiosClient.get('/student/dashboard', { signal })
    return data.data
  },
  // Enrolled courses with progress. status: in_progress | completed | not_started (omit for all).
  async courses(status, signal) {
    const { data } = await axiosClient.get('/student/courses', { signal, params: { status: status || undefined } })
    return data.data
  },
  // Every badge with earned state and progress toward it.
  async badges(signal) {
    const { data } = await axiosClient.get('/student/badges', { signal })
    return data.data
  },
}

/** Where the "Continue" button goes: the player, on the next unfinished lesson. */
export function learnPath(course) {
  const base = `/courses/${course.id}/learn`
  return course.next_lesson_id ? `${base}?lesson=${course.next_lesson_id}` : base
}

export function minutesLabel(minutes) {
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  return `${hours} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`
}

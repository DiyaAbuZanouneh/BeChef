import axiosClient from '../../api/axiosClient'

const path = (courseId, lessonId) => `/chef/courses/${courseId}/lessons/${lessonId}/quiz`

export const chefQuizService = {
  async get(courseId, lessonId, signal) {
    const { data } = await axiosClient.get(path(courseId, lessonId), { signal })
    return data
  },
  async generate(courseId, lessonId, source, notes) {
    const { data } = await axiosClient.post(`${path(courseId, lessonId)}/generate`, {
      source,
      notes: source === 'notes' ? notes : undefined,
    }, { timeout: 100000 })
    return data.quiz
  },
  async save(courseId, lessonId, quiz) {
    const { data } = await axiosClient.put(path(courseId, lessonId), { quiz })
    return data.quiz
  },
}

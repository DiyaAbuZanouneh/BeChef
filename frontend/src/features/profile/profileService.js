import axiosClient from '../../api/axiosClient'

export const profileService = {
  // Learning statistics and enrolled courses of the signed-in student.
  async student(signal) {
    const { data } = await axiosClient.get('/student/profile', { signal })
    return data.data
  },
  // Name and avatar of the signed-in user, any role.
  async updateAccount(payload) {
    // Laravel reads a file upload only on POST, so PUT is sent as a spoofed field.
    payload.set('_method', 'PUT')
    await axiosClient.post('/me/profile', payload)
  },
}

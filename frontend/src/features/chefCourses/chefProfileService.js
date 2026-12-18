import axiosClient from '../../api/axiosClient'

export const chefProfileService = {
  async get(signal) {
    const { data } = await axiosClient.get('/chef/profile', { signal })
    return data.data
  },
  async update(payload) {
    // Laravel reads a file upload only on POST, so PUT is sent as a spoofed field.
    payload.set('_method', 'PUT')
    await axiosClient.post('/chef/profile', payload)
  },
  // The certificate is private, so it is fetched with the login token and returned as a blob.
  async certificate() {
    const { data } = await axiosClient.get('/chef/profile/certificate', { responseType: 'blob' })
    return data
  },
}

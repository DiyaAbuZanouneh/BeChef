import axiosClient from '../../api/axiosClient'

const inboxPath = '/admin/contact-messages'
const reviewsPath = '/admin/reviews'

async function listPage(path, params) {
  const { data } = await axiosClient.get(path, { params })
  const { current_page: currentPage, last_page: lastPage } = data.meta

  // A read or delete can remove the last item on the current page.
  if (currentPage > lastPage) {
    const response = await axiosClient.get(path, { params: { ...params, page: lastPage } })
    return response.data
  }

  return data
}

export const contactReviewsService = {
  sendMessage: (fields) => axiosClient.post('/contact', fields).then(({ data }) => data),
  listMessages: ({ page, perPage, unread }) => listPage(inboxPath, { page, per_page: perPage, unread: unread ? 1 : undefined }),
  markMessageRead: (id) => axiosClient.patch(`${inboxPath}/${id}/read`).then(({ data }) => data.data),
  deleteMessage: (id) => axiosClient.delete(`${inboxPath}/${id}`).then(() => undefined),
  listReviews: ({ page, perPage }) => listPage(reviewsPath, { page, per_page: perPage }),
  deleteReview: (id) => axiosClient.delete(`${reviewsPath}/${id}`).then(() => undefined),
}

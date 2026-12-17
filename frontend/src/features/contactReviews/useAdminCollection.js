import { useCallback, useEffect, useState } from 'react'
import { useAppDispatch, useAppSelector } from '../../app/hooks'

export default function useAdminCollection(fetchList, selectList, unread) {
  const dispatch = useAppDispatch()
  const [perPage, setPerPage] = useState(5)
  const { result, status, error, requestedPage } = useAppSelector(selectList)
  const loadPage = useCallback((page) => dispatch(fetchList({ page, perPage, unread })), [dispatch, fetchList, perPage, unread])

  useEffect(() => {
    loadPage(1)
  }, [loadPage])

  const page = result?.meta.current_page ?? 1

  return {
    items: status === 'succeeded' ? result.data : [],
    total: status === 'succeeded' ? result.meta.total : null,
    loading: status === 'idle' || status === 'loading',
    error: status === 'failed' ? error : null,
    reload: () => loadPage(status === 'succeeded' ? page : requestedPage),
    perPage,
    setPerPage,
    pagination: result ? { page, lastPage: result.meta.last_page, onPageChange: loadPage, showOnSinglePage: true } : undefined,
  }
}

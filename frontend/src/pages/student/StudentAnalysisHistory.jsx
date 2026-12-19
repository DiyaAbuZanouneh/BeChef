import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Download } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import axiosClient, { toErrorPayload } from '../../api/axiosClient'
import { Button, Loader } from '../../components/ui'
import FoodAnalysisResult from './FoodAnalysisResult'
import styles from './StudentFoodAnalyzer.module.css'

const historyPath = '/student/history'
const reportsEndpoint = '/student/ai/reports'
const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium' })

function ReportDate({ date }) {
  return <time className={styles.hint} dateTime={date}>{dateFormat.format(new Date(date))}</time>
}

function ReportPdfDownload({ reportId }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const activeRequest = useRef(null)

  useEffect(() => () => activeRequest.current?.abort(), [])

  async function downloadPdf() {
    if (activeRequest.current) return

    const controller = new AbortController()
    activeRequest.current = controller
    setBusy(true)
    setError(null)

    try {
      const { data } = await axiosClient.get(`${reportsEndpoint}/${reportId}/pdf`, {
        responseType: 'blob',
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      if (data.type !== 'application/pdf') throw new Error('Invalid report PDF')

      const fileUrl = URL.createObjectURL(data)
      const link = document.createElement('a')
      link.href = fileUrl
      link.download = `bechef-analysis-${reportId}.pdf`
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000)
    } catch {
      if (!controller.signal.aborted) setError('Could not download the PDF. Please try again.')
    } finally {
      activeRequest.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return (
    <>
      <Button size="sm" variant="secondary" onClick={downloadPdf} loading={busy}>
        {!busy && <Download size={16} aria-hidden="true" />}
        {busy ? 'Preparing PDF…' : 'Download PDF'}
      </Button>
      {error && <p className={styles.error} role="alert">{error}</p>}
    </>
  )
}

function HistoryList({ reports, search }) {
  const { data: entries, current_page: page, has_more_pages: hasMore } = reports

  return (
    <section className={styles.panel} aria-labelledby="saved-analyses-heading">
      <h2 id="saved-analyses-heading">Saved analyses</h2>
      {entries.length ? (
        <ul className={styles.historyList}>
          {entries.map((report) => (
            <li key={report.id}>
              <Link className={styles.reportLink} to={`${historyPath}/${report.id}${search}`}>
                <span><strong>{report.dish_name}</strong><ReportDate date={report.created_at} /></span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className={styles.state}>
          <p>{page > 1 ? 'No reports on this page.' : 'You haven’t saved any analyses yet.'}</p>
          {page === 1 && <Link to="/student/analyze">Analyze a photo</Link>}
        </div>
      )}
      {(page > 1 || hasMore) && (
        <nav className={styles.historyPagination} aria-label="Analysis history pages">
          <span className={styles.hint}>Page {page}</span>
          {page > 1 && <Link className="btn btn--secondary btn--sm" to={`${historyPath}?page=${page - 1}`}>Previous</Link>}
          {hasMore && <Link className="btn btn--secondary btn--sm" to={`${historyPath}?page=${page + 1}`}>Next</Link>}
        </nav>
      )}
    </section>
  )
}

export default function StudentAnalysisHistory() {
  const { reportId } = useParams()
  const [params] = useSearchParams()
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)
  const requestedPage = Number(params.get('page') ?? 1)
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const search = page > 1 ? `?page=${page}` : ''
  const endpoint = reportId ? `${reportsEndpoint}/${encodeURIComponent(reportId)}` : `${reportsEndpoint}${search}`
  const current = result?.endpoint === endpoint && result.attempt === attempt ? result : null

  useEffect(() => {
    const controller = new AbortController()

    axiosClient.get(endpoint, { signal: controller.signal })
      .then(({ data }) => {
        if (!data?.data) throw new Error('Could not read the saved analysis. Please try again.')
        if (!controller.signal.aborted) setResult({ endpoint, attempt, data })
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ endpoint, attempt, error: toErrorPayload(error) })
      })

    return () => controller.abort()
  }, [endpoint, attempt])

  return (
    <div className={`page ${styles.page}`}>
      <header className={styles.header}>
        {reportId && (
          <Link className={styles.backLink} to={`${historyPath}${search}`}>
            <ArrowLeft size={16} aria-hidden="true" /> Back to analysis history
          </Link>
        )}
        <h1>{reportId ? 'Saved report' : 'Analysis history'}</h1>
      </header>

      {!current && <Loader label={reportId ? 'Loading report…' : 'Loading saved analyses…'} />}
      {current?.error && (
        <div className={styles.panel}>
          <p role="alert" className={styles.error}>
            {current.error.status === 404 && reportId ? 'This report is unavailable.' : current.error.message}
          </p>
          {current.error.status !== 404 && <Button size="sm" onClick={() => setAttempt((value) => value + 1)}>Try again</Button>}
        </div>
      )}
      {current?.data && (reportId ? (
        <section className={styles.panel} aria-labelledby="saved-analysis-heading">
          <div className={styles.savedHeading}>
            <div>
              <h2 id="saved-analysis-heading">Analysis results</h2>
              <ReportDate date={current.data.data.created_at} />
            </div>
            <ReportPdfDownload key={current.data.data.id} reportId={current.data.data.id} />
          </div>
          <FoodAnalysisResult analysis={current.data.data} />
        </section>
      ) : <HistoryList reports={current.data} search={search} />)}
    </div>
  )
}

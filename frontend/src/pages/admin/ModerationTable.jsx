import { Avatar, Button, DataTable } from '../../components/ui'
import styles from './ContactReviews.module.css'

const dateFormatter = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })
const dateOnlyFormatter = new Intl.DateTimeFormat('en', { dateStyle: 'medium' })
const pageSizes = [5, 10, 15, 25]

export function RecordDate({ value, dateOnly = false }) {
  const formatter = dateOnly ? dateOnlyFormatter : dateFormatter

  return <time dateTime={value}>{formatter.format(new Date(value))}</time>
}

export function RecordIdentity({ name, detail }) {
  return (
    <div className={styles.identity}>
      <Avatar user={{ name }} />
      <div>
        <strong>{name}</strong>
        {detail && <p>{detail}</p>}
      </div>
    </div>
  )
}

export default function ModerationTable({ collection, columns, emptyMessage, recordLabel, filter }) {
  const { items, total, loading, error, reload, pagination, perPage, setPerPage } = collection

  return (
    <div className={styles.table}>
      <div className={styles.toolbar}>
        {filter}
        <p className={styles.count} aria-live="polite">
          {total !== null && `${total.toLocaleString('en')} ${recordLabel}${total === 1 ? '' : 's'}`}
        </p>
      </div>
      {error ? (
        <div className={`${styles.error} row`}>
          <p role="alert">{error.message}</p>
          <Button size="sm" variant="secondary" onClick={reload}>Try again</Button>
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={items}
          loading={loading}
          emptyMessage={emptyMessage}
          pagination={pagination}
          paginationControl={
            <label className={styles.pageSize}>
              Rows
              <select aria-label="Rows per page" value={perPage} onChange={(event) => setPerPage(Number(event.target.value))}>
                {pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
          }
        />
      )}
    </div>
  )
}

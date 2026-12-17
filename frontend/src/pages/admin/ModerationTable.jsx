import { Button, DataTable } from '../../components/ui'
import './ContactReviews.css'

const dateFormatter = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })

export function RecordDate({ value }) {
  return <time dateTime={value}>{dateFormatter.format(new Date(value))}</time>
}

export default function ModerationTable({ collection, columns, emptyMessage, recordLabel, filter }) {
  const { items, total, loading, error, reload, pagination } = collection

  return (
    <div className="moderation__table">
      <div className="moderation__toolbar">
        {filter}
        {total !== null && <p className="moderation__count">{total.toLocaleString('en')} {recordLabel}{total === 1 ? '' : 's'}</p>}
      </div>
      {error ? (
        <div className="moderation__error row">
          <p role="alert">{error.message}</p>
          <Button size="sm" variant="secondary" onClick={reload}>Try again</Button>
        </div>
      ) : (
        <DataTable columns={columns} data={items} loading={loading} emptyMessage={emptyMessage} pagination={pagination} />
      )}
    </div>
  )
}

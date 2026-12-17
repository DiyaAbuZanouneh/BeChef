import { Button, DataTable } from '../../components/ui'
import './ContactReviews.css'

const dateFormatter = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })

export function RecordDate({ value }) {
  return <time dateTime={value}>{dateFormatter.format(new Date(value))}</time>
}

export default function ModerationTable({ collection, columns, emptyMessage }) {
  const { items, loading, error, reload, pagination } = collection

  if (error) {
    return (
      <div className="moderation__error row">
        <p role="alert">{error.message}</p>
        <Button size="sm" variant="secondary" onClick={reload}>Try again</Button>
      </div>
    )
  }

  return (
    <div className="moderation__table">
      <DataTable columns={columns} data={items} loading={loading} emptyMessage={emptyMessage} pagination={pagination} />
    </div>
  )
}

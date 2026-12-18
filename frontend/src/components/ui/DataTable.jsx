import Button from "./Button";
import Loader from "./Loader";
import "./DataTable.css";

/**
 * columns: [{ key: 'name', header: 'Name', render?: (row) => node }]
 * pagination (optional, matches Laravel's paginator): { page: current_page, lastPage: last_page, onPageChange }
 * paginationControl (optional): a control shown beside the page navigation.
 *
 *   <DataTable columns={columns} data={users} loading={status === 'loading'}
 *     emptyMessage="No users found" pagination={{ page, lastPage, onPageChange: setPage }} />
 */
export default function DataTable({
  columns,
  data = [],
  rowKey = "id",
  loading = false,
  emptyMessage = "Nothing to show yet.",
  pagination,
  paginationControl,
}) {
  const showPagination = pagination && (pagination.lastPage > 1 || pagination.showOnSinglePage);

  return (
    <div className="table">
      <div className="table__scroll">
        <table className="table__grid">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key} scope="col">
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          {!loading && data.length > 0 && (
            <tbody>
              {data.map((row) => (
                <tr key={row[rowKey]}>
                  {columns.map((col) => (
                    <td key={col.key}>
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          )}
        </table>
      </div>

      {loading && <Loader label="Loading..." />}
      {!loading && data.length === 0 && (
        <p className="table__state">{emptyMessage}</p>
      )}

      {(paginationControl || showPagination) && (
        <div className="table__pagination">
          {paginationControl}
          {showPagination && (
            <>
              <span aria-live="polite">Page {pagination.page} of {pagination.lastPage}</span>
              <div className="table__pages">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={loading || pagination.page <= 1}
                  onClick={() => pagination.onPageChange(pagination.page - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={loading || pagination.page >= pagination.lastPage}
                  onClick={() => pagination.onPageChange(pagination.page + 1)}
                >
                  Next
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

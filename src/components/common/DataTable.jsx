// A scrollable table. "rows" is null while loading; "renderCells" returns the <td>s of one row.
export function DataTable({ id, label, columns, rows, empty, renderCells }) {
  return (
    <div id={id} className="table-scroll" role="region" aria-label={label} tabIndex={0}>
      {rows && (rows.length ? (
        <table>
          <thead>
            <tr>{columns.map((column, index) => <th key={index}>{column}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row) => <tr key={row.id}>{renderCells(row)}</tr>)}
          </tbody>
        </table>
      ) : <p>{empty}</p>)}
    </div>
  );
}

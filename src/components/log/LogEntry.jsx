export function LogEntry({ entry }) {
  return (
    <li className={`log-${entry.level}`}>
      <time dateTime={entry.at}>{new Date(entry.at).toLocaleString()}</time> <strong>{entry.level}</strong>{" "}
      <span className="log-category">{entry.category}</span> <span>{entry.message}</span>
      {entry.detail && (
        <details>
          <summary>Details</summary>
          <pre>{entry.detail}</pre>
        </details>
      )}
    </li>
  );
}

export function Header({ activeRecordings, children }) {
  return (
    <header>
      <div className="brand">
        <h1>Web Video Recorder</h1>
        <div id="status" className="status" role="status" aria-live="polite" aria-atomic="true"
          hidden={!activeRecordings} data-active={activeRecordings > 0}>
          {activeRecordings > 0 && `${activeRecordings} active recording${activeRecordings === 1 ? "" : "s"}`}
        </div>
      </div>
      {children}
    </header>
  );
}

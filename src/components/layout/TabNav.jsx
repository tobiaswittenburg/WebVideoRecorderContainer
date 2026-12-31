export function TabNav({ tabs, activeTab, onSelect }) {
  return (
    <nav aria-label="Recorder sections">
      {tabs.map(({ id, label, badge }) => (
        <button key={id} type="button" className={id === activeTab ? "tab active" : "tab"} data-tab={id}
          aria-controls={id} aria-pressed={id === activeTab} onClick={() => onSelect(id)}>
          {label} {badge && <span className="badge">{badge}</span>}
        </button>
      ))}
    </nav>
  );
}

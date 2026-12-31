import { Panel } from "../common/Panel.jsx";
import { LogList } from "./LogList.jsx";

export function LogPanel({ active, level, onLevelChange, entries, connection }) {
  return (
    <Panel id="log" title="Log" active={active}>
      <div className="log-toolbar">
        <label>Show
          <select id="log-filter" value={level} onChange={(event) => onLevelChange(event.target.value)}>
            <option value="">Everything</option>
            <option value="warning">Warnings and errors</option>
            <option value="error">Errors only</option>
          </select>
        </label>
        <p id="log-state" role="status" className={connection.offline ? "log-offline" : undefined}>{connection.message}</p>
      </div>
      <LogList entries={entries} visible={active} />
    </Panel>
  );
}

import { api, alertOnError } from "../../lib/api.js";
import { formatDateTime } from "../../lib/dates.js";
import { DataTable } from "../common/DataTable.jsx";

export function ScheduleTable({ schedules, onChange }) {
  const change = (action) => alertOnError(action.then(onChange));

  return (
    <DataTable id="schedules" label="Scheduled recordings" empty="No schedules." rows={schedules}
      columns={["Channel", "Description", "Start", "End", "Recurrence", ""]}
      renderCells={(schedule) => (
        <>
          <td>{schedule.channel_name}</td>
          <td>{schedule.description}</td>
          <td>{formatDateTime(schedule.start_at)}</td>
          <td>{formatDateTime(schedule.stop_at)}</td>
          <td>{schedule.recurrence}</td>
          <td className="actions">
            {/* A running one-time schedule must not be re-enabled, as that would record it twice. */}
            {!(schedule.running && schedule.recurrence === "once") && (
              <button className="secondary" onClick={() => change(api.schedules.setEnabled(schedule.id, !schedule.enabled))}>
                {schedule.enabled ? "Disable" : "Enable"}
              </button>
            )}
            <button className="danger" onClick={() => change(api.schedules.remove(schedule.id))}>Delete</button>
          </td>
        </>
      )} />
  );
}

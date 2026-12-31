import { Panel } from "../common/Panel.jsx";
import { ScheduleForm } from "./ScheduleForm.jsx";
import { ScheduleTable } from "./ScheduleTable.jsx";

export function SchedulePanel({ active, channels, schedules, onChange }) {
  return (
    <Panel id="schedule" title="Schedule Recording" active={active}>
      <ScheduleForm channels={channels} onCreated={onChange} />
      <h3>Scheduled</h3>
      <ScheduleTable schedules={schedules} onChange={onChange} />
    </Panel>
  );
}

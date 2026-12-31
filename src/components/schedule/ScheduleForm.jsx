import { useState } from "react";
import { api, alertOnError } from "../../lib/api.js";
import { toLocalInput } from "../../lib/dates.js";
import { ChannelSelect } from "../common/ChannelSelect.jsx";

export function ScheduleForm({ channels, onCreated }) {
  const [defaults] = useState(() => ({
    start: toLocalInput(new Date()),
    stop: toLocalInput(new Date(Date.now() + 60 * 60 * 1000))
  }));

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    await alertOnError((async () => {
      await api.schedules.create({
        channel_id: Number(data.get("channel_id")),
        start_at: new Date(data.get("start_at")).toISOString(),
        stop_at: new Date(data.get("stop_at")).toISOString(),
        recurrence: data.get("recurrence"),
        description: data.get("description")
      });
      form.elements.description.value = "";
      await onCreated();
    })());
  }

  return (
    <form id="schedule-form" onSubmit={submit}>
      <ChannelSelect channels={channels} />
      <label>Description (optional)<input name="description" maxLength={200} /></label>
      <div className="field-pair">
        <label>Start time<input name="start_at" type="datetime-local" defaultValue={defaults.start} required /></label>
        <label>Stop time<input name="stop_at" type="datetime-local" defaultValue={defaults.stop} required /></label>
      </div>
      <label>Recurrence
        <select name="recurrence">
          <option value="once">One time</option>
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
        </select>
      </label>
      <button type="submit">Schedule Recording</button>
    </form>
  );
}

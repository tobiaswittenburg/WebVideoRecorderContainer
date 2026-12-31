import { api, alertOnError } from "../../lib/api.js";
import { ChannelSelect } from "../common/ChannelSelect.jsx";
import { Panel } from "../common/Panel.jsx";

export function RecordPanel({ active, channels, onStarted }) {
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    await alertOnError((async () => {
      const recording = { channel_id: Number(data.get("channel_id")), description: data.get("description") };
      if (data.get("duration_minutes")) recording.duration_minutes = Number(data.get("duration_minutes"));
      else if (data.get("stop_at")) recording.stop_at = new Date(data.get("stop_at")).toISOString();
      await api.recordings.startNow(recording);
      form.elements.description.value = "";
      await onStarted();
    })());
  }

  return (
    <Panel id="record" title="Record Now" active={active}>
      <form id="record-form" onSubmit={submit}>
        <ChannelSelect channels={channels} />
        <label>Description (optional)<input name="description" maxLength={200} /></label>
        <div className="field-pair">
          <label>Absolute stop time<input name="stop_at" type="datetime-local" /></label>
          <label>Or duration (minutes)<input name="duration_minutes" type="number" min="1" /></label>
        </div>
        <button type="submit">Start Recording</button>
      </form>
    </Panel>
  );
}

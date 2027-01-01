import { api, alertOnError } from "../../lib/api.js";
import { DataTable } from "../common/DataTable.jsx";
import { Panel } from "../common/Panel.jsx";

function RecordingAction({ recording, onChange }) {
  if (recording.status === "stopping") return null;
  if (recording.status === "recording") {
    return <button className="danger" onClick={() => alertOnError(api.recordings.stop(recording.id).then(onChange))}>Stop</button>;
  }
  async function remove() {
    if (!confirm(`Delete "${recording.name}"?\n\nThis deletes the data and the file.`)) return;
    await alertOnError(api.recordings.remove(recording.id));
    await onChange();
  }
  return <button className="danger" onClick={remove}>Delete</button>;
}

export function RecordingsPanel({ active, recordings, onChange }) {
  return (
    <Panel id="recordings" title="Recordings" active={active}>
      <DataTable id="recording-list" label="Recordings" empty="No recordings." rows={recordings}
        columns={["Channel", "Description", "File", "Status", "Started", ""]}
        renderCells={(recording) => (
          <>
            <td>{recording.channel_name || "Unknown"}</td>
            <td>{recording.description}</td>
            <td><a href={api.recordings.fileUrl(recording.id)}>{recording.name}</a></td>
            <td>{recording.status}</td>
            <td>{recording.started_at}</td>
            <td><RecordingAction recording={recording} onChange={onChange} /></td>
          </>
        )} />
    </Panel>
  );
}

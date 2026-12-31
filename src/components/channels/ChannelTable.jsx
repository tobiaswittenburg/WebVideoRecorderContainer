import { api, alertOnError } from "../../lib/api.js";
import { DataTable } from "../common/DataTable.jsx";

export function ChannelTable({ channels, onChange }) {
  return (
    <DataTable id="channel-list" label="Saved channels" empty="No channels saved." rows={channels}
      columns={["Name", "URL", ""]}
      renderCells={(channel) => (
        <>
          <td>{channel.name}</td>
          <td>{channel.url}</td>
          <td>
            <button className="danger" onClick={() => alertOnError(api.channels.remove(channel.id).then(onChange))}>Delete</button>
          </td>
        </>
      )} />
  );
}

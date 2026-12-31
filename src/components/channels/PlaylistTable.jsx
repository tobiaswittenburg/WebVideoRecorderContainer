import { api, alertOnError } from "../../lib/api.js";
import { DataTable } from "../common/DataTable.jsx";

export function PlaylistTable({ playlists, onChange }) {
  const change = (action) => alertOnError(action.then(onChange));

  return (
    <DataTable id="playlist-list" label="Playlist sources" empty="No playlists added." rows={playlists}
      columns={["Name", "URL", "Last refresh", ""]}
      renderCells={(playlist) => (
        <>
          <td>{playlist.name}</td>
          <td>{playlist.url}</td>
          <td>{playlist.last_refreshed || "Never"}</td>
          <td className="actions">
            <button onClick={() => change(api.playlists.refresh(playlist.id))}>Refresh</button>
            <button className="danger" onClick={() => change(api.playlists.remove(playlist.id))}>Delete</button>
          </td>
        </>
      )} />
  );
}

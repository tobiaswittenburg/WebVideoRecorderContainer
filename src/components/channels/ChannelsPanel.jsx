import { Panel } from "../common/Panel.jsx";
import { ChannelForm } from "./ChannelForm.jsx";
import { ChannelTable } from "./ChannelTable.jsx";
import { PlaylistForm } from "./PlaylistForm.jsx";
import { PlaylistTable } from "./PlaylistTable.jsx";

export function ChannelsPanel({ active, channels, playlists, onChange }) {
  return (
    <Panel id="channels" title="Channels" active={active}>
      <div className="grid">
        <ChannelForm onSaved={onChange} />
        <PlaylistForm onImported={onChange} />
      </div>
      <h3>Saved channels</h3>
      <ChannelTable channels={channels} onChange={onChange} />
      <h3>Playlist sources</h3>
      <PlaylistTable playlists={playlists} onChange={onChange} />
    </Panel>
  );
}

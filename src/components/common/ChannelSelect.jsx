export function ChannelSelect({ channels }) {
  return (
    <label>Channel
      <select name="channel_id" required>
        {channels?.map((channel) => <option key={channel.id} value={channel.id}>{channel.name}</option>)}
      </select>
    </label>
  );
}

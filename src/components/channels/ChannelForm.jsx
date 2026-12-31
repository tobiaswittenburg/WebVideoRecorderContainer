import { api, alertOnError } from "../../lib/api.js";

export function ChannelForm({ onSaved }) {
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    let headers = {};
    try { headers = data.get("headers").trim() ? JSON.parse(data.get("headers")) : {}; }
    catch { alert("HTTP headers must be valid JSON"); return; }
    await alertOnError((async () => {
      await api.channels.create({ name: data.get("name"), url: data.get("url"), headers });
      form.reset();
      await onSaved();
    })());
  }

  return (
    <form id="channel-form" onSubmit={submit}>
      <h3>Add one channel</h3>
      <label>Name<input name="name" required /></label>
      <label>Stream URL<input name="url" type="url" required /></label>
      <label>HTTP headers (JSON)<textarea name="headers" placeholder='{"User-Agent":"Example"}' /></label>
      <button type="submit">Save Channel</button>
    </form>
  );
}

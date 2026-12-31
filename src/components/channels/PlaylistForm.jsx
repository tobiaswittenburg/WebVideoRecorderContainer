import { api, alertOnError } from "../../lib/api.js";

export function PlaylistForm({ onImported }) {
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    await alertOnError((async () => {
      await api.playlists.create({ name: data.get("name"), url: data.get("url") });
      form.reset();
      await onImported();
    })());
  }

  return (
    <form id="playlist-form" onSubmit={submit}>
      <h3>Import playlist</h3>
      <label>Name<input name="name" /></label>
      <label>Playlist URL<input name="url" type="url" required /></label>
      <button type="submit">Import Playlist</button>
    </form>
  );
}

import { describeError } from "./errors.js";
import { parseM3u } from "./m3u.js";

export class PlaylistService {
  constructor(db, logger) {
    this.db = db;
    this.logger = logger;
  }

  async import(url, name, replace = false) {
    const response = await fetch(url, { headers: { "User-Agent": "WebVideoRecorder/1.0" } });
    if (!response.ok) throw new Error(`Playlist fetch failed: HTTP ${response.status}`);
    const channels = parseM3u(await response.text());
    if (!channels.length) throw new Error("No channels found in playlist");

    const insert = this.db.prepare("INSERT INTO channels (name, url, headers, source) VALUES (?, ?, ?, ?)");
    if (replace) {
      this.db.prepare("DELETE FROM channels WHERE source = ?").run(url);
    }
    for (const channel of channels) {
      const existing = this.db.prepare("SELECT id FROM channels WHERE url = ?").get(channel.url);
      if (existing) {
        this.db.prepare("UPDATE channels SET name = ?, headers = ?, source = ? WHERE id = ?")
          .run(channel.name, JSON.stringify(channel.headers), url, existing.id);
      } else {
        insert.run(channel.name, channel.url, JSON.stringify(channel.headers), url);
      }
    }
    this.db.prepare("UPDATE playlists SET last_refreshed = datetime('now') WHERE url = ?").run(url);
    this.logger.info("playlist", `Imported ${channels.length} channels from ${name}`);
    return channels.length;
  }

  async refreshAll() {
    for (const playlist of this.db.prepare("SELECT * FROM playlists").all()) {
      try {
        await this.import(playlist.url, playlist.name, true);
      } catch (error) {
        this.logger.error("playlist", `Playlist refresh failed for ${playlist.name}: ${describeError(error)}`);
      }
    }
  }
}

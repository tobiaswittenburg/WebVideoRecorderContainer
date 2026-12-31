import { Router } from "express";
import { describeError } from "../errors.js";

export function playlistRoutes({ db, logger, playlists }) {
  const router = Router();
  const find = (id) => db.prepare("SELECT * FROM playlists WHERE id = ?").get(id);

  router.get("/", (_req, res) => {
    res.json(db.prepare("SELECT * FROM playlists ORDER BY name COLLATE NOCASE").all());
  });

  router.post("/", async (req, res) => {
    const url = String(req.body.url || "").trim();
    const name = String(req.body.name || "").trim() || "Imported playlist";
    if (!url) return res.status(400).json({ error: "Playlist URL is required" });
    try {
      const existing = db.prepare("SELECT id FROM playlists WHERE url = ?").get(url);
      if (!existing) db.prepare("INSERT INTO playlists (name, url) VALUES (?, ?)").run(name, url);
      const count = await playlists.import(url, name, true);
      res.status(201).json({ name, url, imported: count });
    } catch (error) {
      res.status(400).json({ error: describeError(error) });
    }
  });

  router.post("/:id/refresh", async (req, res) => {
    const playlist = find(req.params.id);
    if (!playlist) return res.status(404).json({ error: "Playlist not found" });
    try {
      const count = await playlists.import(playlist.url, playlist.name, true);
      res.json({ imported: count });
    } catch (error) {
      res.status(400).json({ error: describeError(error) });
    }
  });

  router.delete("/:id", (req, res) => {
    const playlist = find(req.params.id);
    if (!playlist) return res.status(404).json({ error: "Playlist not found" });
    db.prepare("DELETE FROM playlists WHERE id = ?").run(req.params.id);
    db.prepare("DELETE FROM channels WHERE source = ?").run(playlist.url);
    logger.info("playlist", `Deleted playlist: ${playlist.name}`);
    res.status(204).end();
  });

  return router;
}

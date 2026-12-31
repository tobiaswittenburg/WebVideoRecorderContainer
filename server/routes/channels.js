import { Router } from "express";

const channelRow = (row) => ({ ...row, headers: JSON.parse(row.headers || "{}") });

export function channelRoutes({ db, logger }) {
  const router = Router();

  router.get("/", (_req, res) => {
    res.json(db.prepare("SELECT * FROM channels ORDER BY name COLLATE NOCASE").all().map(channelRow));
  });

  router.post("/", (req, res) => {
    const name = String(req.body.name || "").trim();
    const url = String(req.body.url || "").trim();
    if (!name || !url) return res.status(400).json({ error: "Name and URL are required" });
    const headers = req.body.headers && typeof req.body.headers === "object" ? req.body.headers : {};
    const result = db.prepare("INSERT INTO channels (name, url, headers, source) VALUES (?, ?, ?, NULL)")
      .run(name, url, JSON.stringify(headers));
    logger.info("channel", `Added channel: ${name}`);
    res.status(201).json({ id: Number(result.lastInsertRowid), name, url, headers });
  });

  router.delete("/:id", (req, res) => {
    db.prepare("DELETE FROM channels WHERE id = ?").run(req.params.id);
    logger.info("channel", `Deleted channel ${req.params.id}`);
    res.status(204).end();
  });

  return router;
}

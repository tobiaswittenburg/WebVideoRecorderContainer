import { Router } from "express";
import { cleanDescription } from "./validation.js";

export function scheduleRoutes({ db, logger }) {
  const router = Router();

  router.get("/", (_req, res) => {
    // One-time schedules drop out once their recording has ended or their time has passed.
    res.json(db.prepare(`
      SELECT * FROM (
        SELECT schedules.*, channels.name AS channel_name, EXISTS (
          SELECT 1 FROM recordings
          WHERE recordings.schedule_id = schedules.id AND recordings.status IN ('recording', 'stopping')
        ) AS running
        FROM schedules JOIN channels ON channels.id = schedules.channel_id
      )
      WHERE recurrence != 'once' OR running OR (fired = 0 AND stop_at > ?)
      ORDER BY next_run
    `).all(new Date().toISOString()));
  });

  router.post("/", (req, res) => {
    const channelId = Number(req.body.channel_id);
    const startAt = new Date(req.body.start_at);
    const stopAt = new Date(req.body.stop_at);
    const recurrence = ["once", "daily", "weekly"].includes(req.body.recurrence)
      ? req.body.recurrence
      : "once";
    if (!channelId || Number.isNaN(startAt.getTime()) || Number.isNaN(stopAt.getTime())) {
      return res.status(400).json({ error: "Valid channel, start time, and stop time are required" });
    }
    if (stopAt <= startAt) return res.status(400).json({ error: "Stop time must be after start time" });
    if (recurrence === "once" && stopAt <= new Date()) {
      return res.status(400).json({ error: "Stop time must be in the future" });
    }
    if (!db.prepare("SELECT id FROM channels WHERE id = ?").get(channelId)) {
      return res.status(400).json({ error: "Channel not found" });
    }
    const result = db.prepare(`
      INSERT INTO schedules (channel_id, start_at, stop_at, recurrence, next_run, description)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(channelId, startAt.toISOString(), stopAt.toISOString(), recurrence, startAt.toISOString(), cleanDescription(req.body.description));
    logger.info("schedule", `Created ${recurrence} schedule ${result.lastInsertRowid} starting ${startAt.toISOString()}`);
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  });

  router.patch("/:id", (req, res) => {
    const enabled = req.body.enabled ? 1 : 0;
    const result = db.prepare("UPDATE schedules SET enabled = ? WHERE id = ?").run(enabled, req.params.id);
    if (!result.changes) return res.status(404).json({ error: "Schedule not found" });
    logger.info("schedule", `${enabled ? "Enabled" : "Disabled"} schedule ${req.params.id}`);
    res.json({ ok: true });
  });

  router.delete("/:id", (req, res) => {
    db.prepare("DELETE FROM schedules WHERE id = ?").run(req.params.id);
    logger.info("schedule", `Deleted schedule ${req.params.id}`);
    res.status(204).end();
  });

  return router;
}

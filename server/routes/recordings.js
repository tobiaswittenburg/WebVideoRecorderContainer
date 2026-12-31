import { Router } from "express";
import fsp from "node:fs/promises";
import path from "node:path";
import { cleanDescription } from "./validation.js";

export function recordingRoutes({ db, logger, recorder, config }) {
  const router = Router();
  const { recordingsDir } = config;

  router.get("/recordings", (_req, res) => {
    res.json(db.prepare(`
      SELECT recordings.*, channels.name AS channel_name
      FROM recordings LEFT JOIN channels ON channels.id = recordings.channel_id
      ORDER BY recordings.id DESC LIMIT 200
    `).all());
  });

  router.get("/recordings/:id/file", async (req, res, next) => {
    const recordingId = Number(req.params.id);
    if (!Number.isSafeInteger(recordingId) || recordingId < 1) {
      return res.status(400).json({ error: "Invalid recording ID" });
    }

    const recording = db.prepare("SELECT name, file_path FROM recordings WHERE id = ?").get(recordingId);
    if (!recording) return res.status(404).json({ error: "Recording not found" });

    const recordingsRoot = await fsp.realpath(recordingsDir);
    const candidatePath = path.resolve(recordingsRoot, path.basename(recording.file_path || recording.name));
    let filePath;
    try {
      filePath = await fsp.realpath(candidatePath);
    } catch (error) {
      if (error.code === "ENOENT") return res.status(404).json({ error: "Recording file not found" });
      return next(error);
    }

    const relativePath = path.relative(recordingsRoot, filePath);
    if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
      return res.status(404).json({ error: "Recording file not found" });
    }
    if (!(await fsp.stat(filePath)).isFile()) {
      return res.status(404).json({ error: "Recording file not found" });
    }

    res.download(filePath, path.basename(recording.name), (error) => {
      if (!error) return;
      if (res.headersSent) return next(error);
      if (error.code === "ENOENT") return res.status(404).json({ error: "Recording file not found" });
      return next(error);
    });
  });

  router.delete("/recordings/:id", async (req, res, next) => {
    const recordingId = Number(req.params.id);
    if (!Number.isSafeInteger(recordingId) || recordingId < 1) {
      return res.status(400).json({ error: "Invalid recording ID" });
    }

    const recording = db.prepare("SELECT name, file_path, status FROM recordings WHERE id = ?").get(recordingId);
    if (!recording) return res.status(404).json({ error: "Recording not found" });
    if (["recording", "stopping"].includes(recording.status)) {
      return res.status(409).json({ error: "Stop the recording before deleting it" });
    }

    // The base name keeps the deletion inside the recordings directory; unlink never follows symlinks.
    try {
      await fsp.unlink(path.join(recordingsDir, path.basename(recording.file_path || recording.name)));
    } catch (error) {
      if (error.code !== "ENOENT") return next(error);
    }
    db.prepare("DELETE FROM recordings WHERE id = ?").run(recordingId);
    logger.info("recording", `Deleted recording: ${recording.name}`);
    res.status(204).end();
  });

  router.post("/record-now", async (req, res) => {
    const channelId = Number(req.body.channel_id);
    let stopAt;
    if (req.body.stop_at) stopAt = new Date(req.body.stop_at);
    if (req.body.duration_minutes) {
      stopAt = new Date(Date.now() + Number(req.body.duration_minutes) * 60 * 1000);
    }
    if (!channelId || !stopAt || Number.isNaN(stopAt.getTime())) {
      return res.status(400).json({ error: "Channel and a valid stop time or duration are required" });
    }
    if (stopAt <= new Date()) return res.status(400).json({ error: "Stop time must be in the future" });
    try {
      const recording = await recorder.start(channelId, null, stopAt.toISOString(), cleanDescription(req.body.description));
      res.status(201).json(recording);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  router.post("/recordings/:id/stop", (req, res) => {
    if (recorder.stop(Number(req.params.id))) return res.json({ ok: true });
    res.status(404).json({ error: "Recording is not active" });
  });

  return router;
}

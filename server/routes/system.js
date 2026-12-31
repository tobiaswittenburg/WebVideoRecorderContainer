import { Router } from "express";
import { parseM3u } from "../m3u.js";

export function systemRoutes({ db, logger, config }) {
  const router = Router();

  router.get("/status", (_req, res) => {
    const result = db.prepare("SELECT COUNT(*) AS count FROM recordings WHERE status = 'recording'").get();
    res.json({ ok: true, version: config.version, activeRecordings: result.count, messages: logger.recent() });
  });

  router.get("/logs", (req, res) => {
    res.json(logger.list(req.query.level, Number(req.query.after) || 0));
  });

  router.post("/parse-m3u", (req, res) => {
    res.json(parseM3u(String(req.body.text || "")));
  });

  return router;
}

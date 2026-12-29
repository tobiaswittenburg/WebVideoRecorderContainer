import express from "express";
import { DatabaseSync } from "node:sqlite";
import { spawn } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const app = express();
const { version } = JSON.parse(fs.readFileSync(new URL("./package.json", import.meta.url), "utf8"));
app.use(express.json({ limit: "10mb" }));

const configDir = process.env.CONFIG_DIR || "/config";
const recordingsDir = process.env.RECORDINGS_DIR || "/recordings";
const port = Number(process.env.PORT || 3000);
const bindHost = process.env.BIND_HOST || "0.0.0.0";
const refreshIntervalMinutes = Number(process.env.PLAYLIST_REFRESH_MINUTES || 360);
const minFreeBytes = Number(process.env.MIN_FREE_BYTES || 1024 * 1024 * 1024);
const stopGraceMs = Number(process.env.STOP_GRACE_MS || 30_000);
const killGraceMs = Number(process.env.KILL_GRACE_MS || 10_000);

await fsp.mkdir(configDir, { recursive: true });
await fsp.mkdir(recordingsDir, { recursive: true });

const db = new DatabaseSync(path.join(configDir, "app.sqlite"));
db.exec(`
  CREATE TABLE IF NOT EXISTS channels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    headers TEXT NOT NULL DEFAULT '{}',
    source TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS playlists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    url TEXT NOT NULL UNIQUE,
    last_refreshed TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    channel_id INTEGER NOT NULL,
    start_at TEXT NOT NULL,
    stop_at TEXT NOT NULL,
    recurrence TEXT NOT NULL DEFAULT 'once',
    next_run TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS recordings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    channel_id INTEGER,
    schedule_id INTEGER,
    name TEXT NOT NULL,
    file_path TEXT,
    status TEXT NOT NULL,
    error TEXT,
    started_at TEXT,
    stop_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Columns added after the first release; existing databases are upgraded in place.
for (const [table, column, definition] of [
  // fired tells a one-time schedule that has run apart from one the user disabled.
  ["schedules", "fired", "INTEGER NOT NULL DEFAULT 0"],
  ["schedules", "description", "TEXT NOT NULL DEFAULT ''"],
  ["recordings", "description", "TEXT NOT NULL DEFAULT ''"]
]) {
  if (!db.prepare(`PRAGMA table_info(${table})`).all().some((existing) => existing.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

const cleanDescription = (value) => String(value ?? "").trim().slice(0, 200);

const activeJobs = new Map();
const messages = [];

// No FFmpeg process survives a restart, so unfinished rows would otherwise never change.
db.prepare(`
  UPDATE recordings SET status = 'failed', error = 'Interrupted by a server restart; the file may be incomplete'
  WHERE status IN ('recording', 'stopping')
`).run();

function addMessage(level, message) {
  messages.unshift({ level, message, at: new Date().toISOString() });
  if (messages.length > 100) messages.pop();
  console.log(`[${level}] ${message}`);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function parseM3u(text) {
  const channels = [];
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  let current = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("#EXTINF")) {
      const match = line.match(/#EXTINF[^,]*,(.*)$/);
      const name = match?.[1]?.trim() || "Unnamed channel";
      current = { name, url: "", headers: {} };
      const attributeMatch = [...line.matchAll(/([a-zA-Z0-9_-]+)="([^"]*)"/g)];
      for (const [, key, value] of attributeMatch) {
        if (/^(tvg-name|name)$/i.test(key) && value) current.name = value;
      }
      continue;
    }
    if (line.startsWith("#EXTVLCOPT:")) {
      if (current) {
        const match = line.match(/^#EXTVLCOPT:([^=]+)=(.*)$/);
        if (match) {
          const key = match[1].trim();
          const value = match[2].trim();
          if (/http-user-agent/i.test(key)) current.headers["User-Agent"] = value;
          else if (/http-referrer/i.test(key)) current.headers["Referer"] = value;
          else current.headers[key] = value;
        }
      }
      continue;
    }
    if (line.startsWith("#")) continue;
    if (current) {
      current.url = line;
      channels.push(current);
      current = null;
    }
  }
  return channels.filter((channel) => channel.url);
}

async function importPlaylist(url, name, replace = false) {
  const response = await fetch(url, { headers: { "User-Agent": "WebVideoRecorder/1.0" } });
  if (!response.ok) throw new Error(`Playlist fetch failed: HTTP ${response.status}`);
  const channels = parseM3u(await response.text());
  if (!channels.length) throw new Error("No channels found in playlist");

  const insert = db.prepare("INSERT INTO channels (name, url, headers, source) VALUES (?, ?, ?, ?)");
  if (replace) {
    db.prepare("DELETE FROM channels WHERE source = ?").run(url);
  }
  for (const channel of channels) {
    const existing = db.prepare("SELECT id FROM channels WHERE url = ?").get(channel.url);
    if (existing) {
      db.prepare("UPDATE channels SET name = ?, headers = ?, source = ? WHERE id = ?")
        .run(channel.name, JSON.stringify(channel.headers), url, existing.id);
    } else {
      insert.run(channel.name, channel.url, JSON.stringify(channel.headers), url);
    }
  }
  db.prepare("UPDATE playlists SET last_refreshed = datetime('now') WHERE url = ?").run(url);
  addMessage("info", `Imported ${channels.length} channels from ${name}`);
  return channels.length;
}

function channelRow(row) {
  return { ...row, headers: JSON.parse(row.headers || "{}") };
}

async function freeBytes() {
  try {
    const stats = await fsp.statfs(recordingsDir);
    return stats.bavail * stats.bsize;
  } catch {
    const temp = await fsp.stat(recordingsDir);
    return temp.size;
  }
}

function safeFileName(channelName, start) {
  const timestamp = start.toISOString().replace(/[:.]/g, "-").replace("T", "_").replace("Z", "");
  const base = channelName
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120) || "Recording";
  let file = path.join(recordingsDir, `${base}_${timestamp}.mkv`);
  let suffix = 1;
  while (fs.existsSync(file)) {
    file = path.join(recordingsDir, `${base}_${timestamp}_${suffix}.mkv`);
    suffix++;
  }
  return file;
}

function ffmpegHeaders(headers) {
  if (!headers || !Object.keys(headers).length) return [];
  const value = Object.entries(headers).map(([key, header]) => `${key}: ${header}\r\n`).join("");
  return ["-headers", value];
}

async function startRecording(channelId, scheduleId = null, stopAt = null, description = "") {
  const channel = db.prepare("SELECT * FROM channels WHERE id = ?").get(channelId);
  if (!channel) throw new Error("Channel not found");

  const free = await freeBytes();
  if (free < minFreeBytes) {
    const message = `Recording blocked: less than ${Math.round(minFreeBytes / 1024 / 1024)} MB free in recordings volume`;
    addMessage("warning", message);
    throw new Error(message);
  }

  const started = new Date();
  const effectiveStop = stopAt ? new Date(stopAt) : new Date(started.getTime() + 60 * 60 * 1000);
  if (!(effectiveStop instanceof Date) || Number.isNaN(effectiveStop.getTime())) throw new Error("Invalid stop time");

  const duration = Math.max(1, Math.ceil((effectiveStop.getTime() - started.getTime()) / 1000));
  const filePath = safeFileName(channel.name, started);
  const result = db.prepare(`
    INSERT INTO recordings (channel_id, schedule_id, name, file_path, status, started_at, stop_at, description)
    VALUES (?, ?, ?, ?, 'recording', ?, ?, ?)
  `).run(channelId, scheduleId, path.basename(filePath), filePath, started.toISOString(), effectiveStop.toISOString(), description);
  const recordingId = Number(result.lastInsertRowid);

  const args = [
    "-hide_banner",
    "-loglevel", "warning",
    ...ffmpegHeaders(JSON.parse(channel.headers || "{}")),
    "-i", channel.url,
    // Subtitle tracks in live HLS can stay empty, which makes FFmpeg wait forever and ignore -t.
    "-map", "0:v?",
    "-map", "0:a?",
    "-c", "copy",
    "-t", String(duration),
    "-f", "matroska",
    "-y",
    filePath
  ];
  const child = spawn("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"] });
  const job = { child, stopRequested: false };
  // -t counts stream time, so a stalled stream also needs a wall-clock limit.
  job.deadline = setTimeout(() => {
    addMessage("warning", `Recording overran its stop time, stopping: ${channel.name}`);
    stopActiveRecording(recordingId);
  }, duration * 1000 + stopGraceMs);
  activeJobs.set(recordingId, job);
  const finishJob = () => {
    clearTimeout(job.deadline);
    clearTimeout(job.killTimer);
    activeJobs.delete(recordingId);
  };
  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr = (stderr + chunk.toString()).slice(-4000);
  });
  child.on("error", (error) => {
    finishJob();
    db.prepare("UPDATE recordings SET status = 'failed', error = ? WHERE id = ?")
      .run(error.message, recordingId);
    addMessage("error", `Recording failed: ${channel.name}: ${error.message}`);
  });
  child.on("exit", (code, signal) => {
    finishJob();
    const stoppedCleanly = job.stopRequested && signal !== "SIGKILL" && fs.existsSync(filePath) && fs.statSync(filePath).size > 0;
    if (code === 0 || stoppedCleanly) {
      db.prepare("UPDATE recordings SET status = 'completed', error = NULL WHERE id = ?").run(recordingId);
      addMessage("info", `Completed recording: ${channel.name}`);
    } else {
      const reason = signal === "SIGKILL"
        ? "FFmpeg did not respond and was force-stopped; the file may be incomplete"
        : stderr || `ffmpeg exited with code ${code}`;
      db.prepare("UPDATE recordings SET status = 'failed', error = ? WHERE id = ?").run(reason, recordingId);
      addMessage("error", `Recording failed: ${channel.name}`);
    }
  });
  addMessage("info", `Started recording: ${channel.name}`);
  return { id: recordingId, name: path.basename(filePath), status: "recording" };
}

function stopActiveRecording(recordingId) {
  const job = activeJobs.get(recordingId);
  if (!job) return false;
  job.stopRequested = true;
  job.child.kill("SIGTERM");
  job.killTimer ??= setTimeout(() => job.child.kill("SIGKILL"), killGraceMs);
  db.prepare("UPDATE recordings SET status = 'stopping' WHERE id = ?").run(recordingId);
  return true;
}

function nextRecurringDate(current, recurrence) {
  const date = new Date(current);
  if (recurrence === "daily") date.setDate(date.getDate() + 1);
  if (recurrence === "weekly") date.setDate(date.getDate() + 7);
  return date;
}

async function runScheduledJobs() {
  const now = Date.now();
  const rows = db.prepare("SELECT * FROM schedules WHERE enabled = 1").all();
  for (const schedule of rows) {
    const nextRun = new Date(schedule.next_run).getTime();
    if (!Number.isFinite(nextRun) || nextRun > now) continue;
    try {
      const startAt = new Date(schedule.start_at);
      const stopAt = new Date(schedule.stop_at);
      const durationMs = Math.max(1000, stopAt.getTime() - startAt.getTime());
      // End at the scheduled time, even if this run starts late.
      const endAt = nextRun + durationMs;
      if (endAt > Date.now()) {
        await startRecording(schedule.channel_id, schedule.id, new Date(endAt).toISOString(), schedule.description);
      } else {
        addMessage("warning", `Scheduled recording missed: its stop time ${new Date(endAt).toISOString()} has passed`);
      }
      if (schedule.recurrence === "once") {
        db.prepare("UPDATE schedules SET enabled = 0, fired = 1 WHERE id = ?").run(schedule.id);
      } else {
        const following = nextRecurringDate(new Date(schedule.next_run), schedule.recurrence);
        db.prepare("UPDATE schedules SET next_run = ?, start_at = ?, stop_at = ? WHERE id = ?")
          .run(
            following.toISOString(),
            following.toISOString(),
            new Date(following.getTime() + durationMs).toISOString(),
            schedule.id
          );
      }
    } catch (error) {
      addMessage("warning", `Scheduled recording skipped: ${error.message}`);
    }
  }
}

app.use(express.static(fileURLToPath(new URL("./dist", import.meta.url))));

app.get("/api/status", (_req, res) => {
  const result = db.prepare("SELECT COUNT(*) AS count FROM recordings WHERE status = 'recording'").get();
  res.json({ ok: true, version, activeRecordings: result.count, messages });
});

app.get("/api/channels", (_req, res) => {
  res.json(db.prepare("SELECT * FROM channels ORDER BY name COLLATE NOCASE").all().map(channelRow));
});

app.post("/api/channels", (req, res) => {
  const name = String(req.body.name || "").trim();
  const url = String(req.body.url || "").trim();
  if (!name || !url) return res.status(400).json({ error: "Name and URL are required" });
  const headers = req.body.headers && typeof req.body.headers === "object" ? req.body.headers : {};
  const result = db.prepare("INSERT INTO channels (name, url, headers, source) VALUES (?, ?, ?, NULL)")
    .run(name, url, JSON.stringify(headers));
  res.status(201).json({ id: Number(result.lastInsertRowid), name, url, headers });
});

app.delete("/api/channels/:id", (req, res) => {
  db.prepare("DELETE FROM channels WHERE id = ?").run(req.params.id);
  res.status(204).end();
});

app.get("/api/playlists", (_req, res) => {
  res.json(db.prepare("SELECT * FROM playlists ORDER BY name COLLATE NOCASE").all());
});

app.post("/api/playlists", async (req, res) => {
  const url = String(req.body.url || "").trim();
  const name = String(req.body.name || "").trim() || "Imported playlist";
  if (!url) return res.status(400).json({ error: "Playlist URL is required" });
  try {
    const existing = db.prepare("SELECT id FROM playlists WHERE url = ?").get(url);
    if (!existing) db.prepare("INSERT INTO playlists (name, url) VALUES (?, ?)").run(name, url);
    const count = await importPlaylist(url, name, true);
    res.status(201).json({ name, url, imported: count });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post("/api/playlists/:id/refresh", async (req, res) => {
  const playlist = db.prepare("SELECT * FROM playlists WHERE id = ?").get(req.params.id);
  if (!playlist) return res.status(404).json({ error: "Playlist not found" });
  try {
    const count = await importPlaylist(playlist.url, playlist.name, true);
    res.json({ imported: count });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete("/api/playlists/:id", (req, res) => {
  const playlist = db.prepare("SELECT * FROM playlists WHERE id = ?").get(req.params.id);
  if (!playlist) return res.status(404).json({ error: "Playlist not found" });
  db.prepare("DELETE FROM playlists WHERE id = ?").run(req.params.id);
  db.prepare("DELETE FROM channels WHERE source = ?").run(playlist.url);
  res.status(204).end();
});

app.get("/api/schedules", (_req, res) => {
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

app.post("/api/schedules", (req, res) => {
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
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

app.patch("/api/schedules/:id", (req, res) => {
  const enabled = req.body.enabled ? 1 : 0;
  const result = db.prepare("UPDATE schedules SET enabled = ? WHERE id = ?").run(enabled, req.params.id);
  if (!result.changes) return res.status(404).json({ error: "Schedule not found" });
  res.json({ ok: true });
});

app.delete("/api/schedules/:id", (req, res) => {
  db.prepare("DELETE FROM schedules WHERE id = ?").run(req.params.id);
  res.status(204).end();
});

app.get("/api/recordings", (_req, res) => {
  res.json(db.prepare(`
    SELECT recordings.*, channels.name AS channel_name
    FROM recordings LEFT JOIN channels ON channels.id = recordings.channel_id
    ORDER BY recordings.id DESC LIMIT 200
  `).all());
});

app.get("/api/recordings/:id/file", async (req, res, next) => {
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

app.delete("/api/recordings/:id", async (req, res, next) => {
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
  res.status(204).end();
});

app.post("/api/record-now", async (req, res) => {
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
    const recording = await startRecording(channelId, null, stopAt.toISOString(), cleanDescription(req.body.description));
    res.status(201).json(recording);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post("/api/recordings/:id/stop", (req, res) => {
  if (stopActiveRecording(Number(req.params.id))) return res.json({ ok: true });
  res.status(404).json({ error: "Recording is not active" });
});

app.post("/api/parse-m3u", (req, res) => {
  const text = String(req.body.text || "");
  res.json(parseM3u(text));
});

setInterval(runScheduledJobs, 1000).unref();
setInterval(async () => {
  const playlists = db.prepare("SELECT * FROM playlists").all();
  for (const playlist of playlists) {
    try {
      await importPlaylist(playlist.url, playlist.name, true);
    } catch (error) {
      addMessage("warning", `Playlist refresh failed for ${playlist.name}: ${error.message}`);
    }
  }
}, refreshIntervalMinutes * 60 * 1000).unref();

app.listen(port, bindHost, () => {
  addMessage("info", `Web Video Recorder ${version} listening on http://${bindHost}:${port}`);
});

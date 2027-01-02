import fs from "node:fs";
import path from "node:path";
import { FfmpegJob } from "./ffmpeg-job.js";
import { freeBytes, safeFileName } from "./recording-files.js";

export class Recorder {
  constructor(db, logger, config) {
    this.db = db;
    this.logger = logger;
    this.config = config;
    this.activeJobs = new Map();
  }

  // No FFmpeg process survives a restart, so unfinished rows would otherwise never change.
  failInterrupted() {
    for (const recording of this.db.prepare("SELECT id, name FROM recordings WHERE status IN ('recording', 'stopping')").all()) {
      const reason = "Interrupted by a server restart; the file may be incomplete";
      this.setStatus(recording.id, "failed", reason);
      this.logger.error("recording", `Recording failed: ${recording.name}: ${reason}`);
    }
  }

  async start(channelId, scheduleId = null, stopAt = null, description = "") {
    const channel = this.db.prepare("SELECT * FROM channels WHERE id = ?").get(channelId);
    if (!channel) throw new Error("Channel not found");

    const { recordingsDir, minFreeBytes } = this.config;
    if (await freeBytes(recordingsDir) < minFreeBytes) {
      throw new Error(`Recording blocked: less than ${Math.round(minFreeBytes / 1024 / 1024)} MB free in recordings volume`);
    }

    const started = new Date();
    const effectiveStop = stopAt ? new Date(stopAt) : new Date(started.getTime() + 60 * 60 * 1000);
    if (Number.isNaN(effectiveStop.getTime())) throw new Error("Invalid stop time");

    const duration = Math.max(1, Math.ceil((effectiveStop.getTime() - started.getTime()) / 1000));
    const filePath = safeFileName(recordingsDir, channel.name, started);
    const result = this.db.prepare(`
      INSERT INTO recordings (channel_id, schedule_id, name, file_path, status, started_at, stop_at, description)
      VALUES (?, ?, ?, ?, 'recording', ?, ?, ?)
    `).run(channelId, scheduleId, path.basename(filePath), filePath, started.toISOString(), effectiveStop.toISOString(), description);
    const id = Number(result.lastInsertRowid);
    const recording = { id, channelName: channel.name, filePath, stopAt: effectiveStop };

    this.activeJobs.set(id, new FfmpegJob({
      url: channel.url,
      headers: JSON.parse(channel.headers || "{}"),
      duration,
      filePath,
      stopGraceMs: this.config.stopGraceMs,
      killGraceMs: this.config.killGraceMs,
      outputDelayMs: this.config.ffmpegLogDelayMs,
      onOverrun: () => {
        this.logger.warning("recording", `Recording overran its stop time, stopping: ${channel.name}`);
        this.stop(id);
      },
      onOutput: (output, isProblem) => {
        if (isProblem) {
          this.logger.warning("ffmpeg", `FFmpeg reported stream problems: ${channel.name}`, output);
        } else {
          this.logger.info("ffmpeg", `FFmpeg source diagnostics: ${channel.name}`, output);
        }
      },
      onError: (error) => this.handleSpawnError(recording, error),
      onExit: (exit) => this.handleExit(recording, exit)
    }));
    this.logger.info("recording", `Started recording: ${channel.name} until ${effectiveStop.toISOString()}`);
    return { id, name: path.basename(filePath), status: "recording" };
  }

  stop(id) {
    const job = this.activeJobs.get(id);
    if (!job) return false;
    this.logger.info("recording", `Stopping recording ${id}`);
    job.stop();
    this.setStatus(id, "stopping");
    return true;
  }

  handleSpawnError({ id, channelName }, error) {
    this.activeJobs.delete(id);
    this.setStatus(id, "failed", error.message);
    this.logger.error("recording", `Recording failed: ${channelName}: ${error.message}`);
  }

  handleExit({ id, channelName, filePath, stopAt }, { code, signal, stderr, stopRequested }) {
    this.activeJobs.delete(id);
    const stoppedCleanly = stopRequested && signal !== "SIGKILL" && fs.existsSync(filePath) && fs.statSync(filePath).size > 0;
    if (code === 0 || stoppedCleanly) {
      this.setStatus(id, "completed");
      // A source that stops sending makes FFmpeg exit successfully.
      if (!stopRequested && stopAt.getTime() - Date.now() > this.config.earlyEndToleranceMs) {
        this.logger.warning("recording", `Recording ended before its stop time: ${channelName}`, stderr);
      } else {
        this.logger.info("recording", `Completed recording: ${channelName}`);
      }
      return;
    }
    const outcome = signal ? `FFmpeg was terminated by ${signal}` : `FFmpeg exited with code ${code}`;
    const forced = "FFmpeg did not respond and was force-stopped; the file may be incomplete";
    this.setStatus(id, "failed", signal === "SIGKILL" ? forced : stderr || outcome);
    this.logger.error("recording", `Recording failed: ${channelName}: ${signal === "SIGKILL" ? forced : outcome}`, stderr);
  }

  setStatus(id, status, error = null) {
    this.db.prepare("UPDATE recordings SET status = ?, error = ? WHERE id = ?").run(status, error, id);
  }
}

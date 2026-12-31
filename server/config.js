import fs from "node:fs";

const { version } = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"));

export const config = {
  version,
  configDir: process.env.CONFIG_DIR || "/config",
  recordingsDir: process.env.RECORDINGS_DIR || "/recordings",
  logDir: process.env.LOG_DIR || "/log",
  port: Number(process.env.PORT || 3000),
  bindHost: process.env.BIND_HOST || "0.0.0.0",
  refreshIntervalMinutes: Number(process.env.PLAYLIST_REFRESH_MINUTES || 360),
  minFreeBytes: Number(process.env.MIN_FREE_BYTES || 1024 * 1024 * 1024),
  stopGraceMs: Number(process.env.STOP_GRACE_MS || 30_000),
  killGraceMs: Number(process.env.KILL_GRACE_MS || 10_000),
  maxLogEntries: 5000,
  ffmpegLogDelayMs: 5000,
  earlyEndToleranceMs: 60_000
};

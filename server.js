import fsp from "node:fs/promises";
import { createApp } from "./server/app.js";
import { config } from "./server/config.js";
import { openDatabase } from "./server/database.js";
import { Logger } from "./server/logger.js";
import { PlaylistService } from "./server/playlist-service.js";
import { Recorder } from "./server/recorder.js";
import { Scheduler } from "./server/scheduler.js";

await fsp.mkdir(config.configDir, { recursive: true });
await fsp.mkdir(config.recordingsDir, { recursive: true });

const db = openDatabase(config.configDir);
const logger = new Logger(db, config.maxLogEntries, config.logDir);
const playlists = new PlaylistService(db, logger);
const recorder = new Recorder(db, logger, config);
const scheduler = new Scheduler(db, logger, recorder);

process.on("uncaughtException", (error) => {
  logger.error("system", `Server crashed: ${error.message}`, error.stack);
  process.exit(1);
});

recorder.failInterrupted();

setInterval(() => scheduler.runDue(), 1000).unref();
setInterval(() => playlists.refreshAll(), config.refreshIntervalMinutes * 60 * 1000).unref();

const { port, bindHost, version } = config;
createApp({ db, logger, config, playlists, recorder }).listen(port, bindHost, (error) => {
  if (error) {
    logger.error("system", `Server could not listen on ${bindHost}:${port}: ${error.message}`);
    process.exit(1);
  }
  logger.info("system", `Web Video Recorder ${version} listening on http://${bindHost}:${port}`);
});

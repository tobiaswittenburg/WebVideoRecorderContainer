import express from "express";
import { fileURLToPath } from "node:url";
import { handleApiErrors, logApiFailures } from "./middleware.js";
import { channelRoutes } from "./routes/channels.js";
import { playlistRoutes } from "./routes/playlists.js";
import { recordingRoutes } from "./routes/recordings.js";
import { scheduleRoutes } from "./routes/schedules.js";
import { systemRoutes } from "./routes/system.js";

export function createApp(services) {
  const app = express();
  // Registered before the body parser so that malformed requests are logged too.
  app.use("/api", logApiFailures(services.logger));
  app.use(express.json({ limit: "10mb" }));
  app.use(express.static(fileURLToPath(new URL("../dist", import.meta.url))));
  app.use("/api/channels", channelRoutes(services));
  app.use("/api/playlists", playlistRoutes(services));
  app.use("/api/schedules", scheduleRoutes(services));
  app.use("/api", recordingRoutes(services));
  app.use("/api", systemRoutes(services));
  app.use("/api", handleApiErrors(services.logger));
  return app;
}

import { spawn } from "node:child_process";

function headerArgs(headers) {
  if (!headers || !Object.keys(headers).length) return [];
  const value = Object.entries(headers).map(([key, header]) => `${key}: ${header}\r\n`).join("");
  return ["-headers", value];
}

// One FFmpeg process: its arguments, error output, deadline and stop handling.
export class FfmpegJob {
  constructor({ url, headers, duration, filePath, stopGraceMs, killGraceMs, outputDelayMs, onOverrun, onOutput, onError, onExit }) {
    this.killGraceMs = killGraceMs;
    this.outputDelayMs = outputDelayMs;
    this.onOutput = onOutput;
    this.stopRequested = false;
    this.stderr = "";
    this.unreported = "";
    this.child = spawn("ffmpeg", [
      "-hide_banner",
      "-loglevel", "warning",
      ...headerArgs(headers),
      "-i", url,
      // Subtitle tracks in live HLS can stay empty, which makes FFmpeg wait forever and ignore -t.
      "-map", "0:v?",
      "-map", "0:a?",
      "-c", "copy",
      "-t", String(duration),
      "-f", "matroska",
      "-y",
      filePath
    ], { stdio: ["ignore", "ignore", "pipe"] });
    // -t counts stream time, so a stalled stream also needs a wall-clock limit.
    this.deadline = setTimeout(onOverrun, duration * 1000 + stopGraceMs);

    this.child.stderr.on("data", (chunk) => this.collect(chunk.toString()));
    let spawnFailed = false;
    this.child.on("error", (error) => {
      spawnFailed = true;
      this.finish();
      onError(error);
    });
    // "close" rather than "exit", so all of FFmpeg's error output has arrived.
    this.child.on("close", (code, signal) => {
      if (spawnFailed) return;
      this.finish();
      onExit({ code, signal, stderr: this.stderr, stopRequested: this.stopRequested });
    });
  }

  // Output is reported while the recording runs, batched so a bad stream cannot flood the log.
  collect(text) {
    this.stderr = (this.stderr + text).slice(-4000);
    this.unreported = (this.unreported + text).slice(-4000);
    this.outputTimer ??= setTimeout(() => this.flushOutput(), this.outputDelayMs);
  }

  flushOutput() {
    clearTimeout(this.outputTimer);
    this.outputTimer = undefined;
    if (this.unreported.trim()) this.onOutput(this.unreported);
    this.unreported = "";
  }

  stop() {
    this.stopRequested = true;
    this.child.kill("SIGTERM");
    this.killTimer ??= setTimeout(() => this.child.kill("SIGKILL"), this.killGraceMs);
  }

  finish() {
    clearTimeout(this.deadline);
    clearTimeout(this.killTimer);
    this.flushOutput();
  }
}

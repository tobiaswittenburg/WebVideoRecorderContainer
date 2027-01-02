import { test } from "node:test";
import assert from "node:assert/strict";
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { once } from "node:events";
import { spawn } from "node:child_process";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL("..", import.meta.url));

// Stands in for a stalled FFmpeg: writes some output and never finishes by itself.
const fakeFfmpeg = `#!/usr/bin/env node
const fs = require("node:fs");
const args = process.argv.slice(2);
const ignoreStop = args[args.indexOf("-i") + 1].includes("unresponsive");
process.on("SIGTERM", () => { if (!ignoreStop) process.exit(255); });
fs.writeFileSync(args.at(-1) + ".args", JSON.stringify(args));
fs.writeFileSync(args.at(-1), "data");
process.stderr.write("fake stream <warning>\\n");
setInterval(() => {}, 1000);
`;

async function unusedPort() {
  const listener = net.createServer();
  listener.listen(0, "127.0.0.1");
  await once(listener, "listening");
  const { port } = listener.address();
  listener.close();
  return port;
}

async function until(check) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const result = await check().catch(() => null);
    if (result) return result;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Timed out waiting for the expected state");
}

test("recordings end even when FFmpeg overruns or ignores the stop request", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "web-video-recorder-stop-"));
  await writeFile(path.join(root, "ffmpeg"), fakeFfmpeg);
  await chmod(path.join(root, "ffmpeg"), 0o755);

  const port = await unusedPort();
  const baseUrl = `http://127.0.0.1:${port}/api`;
  const server = spawn(process.execPath, ["server.js"], {
    cwd: projectRoot,
    env: {
      ...process.env,
      PATH: `${root}${path.delimiter}${process.env.PATH}`,
      CONFIG_DIR: path.join(root, "config"),
      RECORDINGS_DIR: path.join(root, "recordings"),
      LOG_DIR: path.join(root, "log"),
      PORT: String(port),
      BIND_HOST: "127.0.0.1",
      MIN_FREE_BYTES: "0",
      STOP_GRACE_MS: "200",
      KILL_GRACE_MS: "500"
    },
    stdio: "ignore"
  });

  const post = async (route, body) => (await fetch(`${baseUrl}${route}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  })).json();
  const record = async (stream, durationMinutes) => {
    const channel = await post("/channels", { name: stream, url: `http://example.invalid/${stream}` });
    return post("/record-now", { channel_id: channel.id, duration_minutes: durationMinutes });
  };
  const finished = (id) => until(async () => {
    const recordings = await (await fetch(`${baseUrl}/recordings`)).json();
    return recordings.find((item) => item.id === id && ["completed", "failed"].includes(item.status));
  });

  try {
    await until(async () => (await fetch(`${baseUrl}/status`)).ok);

    const overrunning = await record("unresponsive", 0.01);
    const killed = await finished(overrunning.id);
    assert.equal(killed.status, "failed");
    assert.match(killed.error, /force-stopped/);

    const manual = await record("responsive", 60);
    const args = await until(async () =>
      JSON.parse(await readFile(path.join(root, "recordings", `${manual.name}.args`), "utf8")));
    assert.ok(!args.includes("0"), "must not map every input stream, including empty subtitle tracks");
    assert.equal(args[args.indexOf("-reconnect") + 1], "1", "HTTP inputs reconnect after disconnects");
    assert.equal(args[args.indexOf("-reconnect_streamed") + 1], "1", "streamed inputs can reconnect");
    await post(`/recordings/${manual.id}/stop`, {});
    assert.equal((await finished(manual.id)).status, "completed");

    // A schedule that starts late must still end at its stop time.
    const stopAt = new Date(Date.now() + 2000).toISOString();
    const schedule = { channel_id: 1, start_at: new Date(Date.now() - 3_600_000).toISOString() };
    const { id: scheduleId } = await post("/schedules", { ...schedule, stop_at: stopAt, description: "  Evening news  " });
    const scheduled = await until(async () => (await (await fetch(`${baseUrl}/recordings`)).json())
      .find((item) => item.schedule_id === scheduleId));
    assert.equal(scheduled.stop_at, stopAt);
    assert.equal(scheduled.description, "Evening news", "a recording inherits its schedule's description");
    const listed = async () => (await (await fetch(`${baseUrl}/schedules`)).json()).map((item) => item.id);
    assert.deepEqual(await listed(), [scheduleId], "a running schedule stays listed");
    await finished(scheduled.id);
    assert.deepEqual(await listed(), [], "a finished one-time schedule is removed");

    const expired = await post("/schedules", { ...schedule, stop_at: new Date(Date.now() - 1000).toISOString() });
    assert.match(expired.error, /future/);

    const logs = async (query = "") => (await fetch(`${baseUrl}/logs${query}`)).json();
    const errors = await logs("?level=error");
    assert.ok(errors.every((entry) => entry.level === "error"));
    assert.ok(errors.some((entry) => /Recording failed: unresponsive/.test(entry.message) && /fake stream/.test(entry.detail)));
    const all = await logs();
    assert.ok(all.some((entry) => entry.category === "api" && /POST \/api\/schedules failed \(400\).*future/.test(entry.message)));
    assert.ok(all.some((entry) => entry.category === "ffmpeg"), "FFmpeg output is logged");

    const malformed = await fetch(`${baseUrl}/channels`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{"
    });
    assert.equal(malformed.status, 400);
    assert.ok((await malformed.json()).error);
    const newer = await logs(`?after=${all.at(-1).id}`);
    assert.equal(newer.length, 1);
    assert.match(newer[0].message, /POST \/api\/channels failed/);

    // A due schedule for a deleted channel is retried every second but reported once.
    await post("/schedules", { channel_id: 1, start_at: new Date(Date.now() + 500).toISOString(), stop_at: new Date(Date.now() + 60_000).toISOString(), recurrence: "daily" });
    await fetch(`${baseUrl}/channels/1`, { method: "DELETE" });
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const skipped = (await logs("?level=error")).filter((entry) => entry.category === "schedule");
    assert.equal(skipped.length, 1);
    assert.match(skipped[0].message, /Channel not found/);
  } finally {
    const exited = once(server, "exit");
    server.kill("SIGTERM");
    await exited;
    await rm(root, { recursive: true, force: true });
  }
});

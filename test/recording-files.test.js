import { test } from "node:test";
import assert from "node:assert/strict";
import { access, mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { once } from "node:events";
import { spawn } from "node:child_process";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL("..", import.meta.url));

async function unusedPort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => {
    listener.once("error", reject);
    listener.listen(0, "127.0.0.1", resolve);
  });
  const { port } = listener.address();
  await new Promise((resolve) => listener.close(resolve));
  return port;
}

async function waitForServer(url, child) {
  for (let attempt = 0; attempt < 50; attempt++) {
    if (child.exitCode !== null) throw new Error("Test server exited before becoming ready");
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Test server did not become ready");
}

test("completed recordings have downloadable links and are not counted as active", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "web-video-recorder-test-"));
  const configDir = path.join(root, "config");
  const recordingsDir = path.join(root, "recordings");
  await mkdir(configDir);
  await mkdir(recordingsDir);

  const port = await unusedPort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const startServer = () => spawn(process.execPath, ["server.js"], {
    cwd: projectRoot,
    env: {
      ...process.env,
      CONFIG_DIR: configDir,
      RECORDINGS_DIR: recordingsDir,
      LOG_DIR: path.join(root, "log"),
      PORT: String(port),
      BIND_HOST: "127.0.0.1"
    },
    stdio: "ignore"
  });
  let server = startServer();

  try {
    await waitForServer(`${baseUrl}/api/status`, server);
    const name = "completed-recording.mkv";
    const filePath = path.join(recordingsDir, name);
    await writeFile(filePath, "recording test data");

    const database = new DatabaseSync(path.join(configDir, "app.sqlite"));
    const insertRecording = database.prepare(
      "INSERT INTO recordings (name, file_path, status) VALUES (?, ?, ?)"
    );
    const completedId = Number(insertRecording.run(name, filePath, "completed").lastInsertRowid);
    insertRecording.run("stopping-recording.mkv", path.join(recordingsDir, "stopping-recording.mkv"), "stopping");

    const statusResponse = await fetch(`${baseUrl}/api/status`);
    assert.equal((await statusResponse.json()).activeRecordings, 0);

    const fileResponse = await fetch(`${baseUrl}/api/recordings/${completedId}/file`);
    assert.equal(fileResponse.status, 200);
    assert.match(fileResponse.headers.get("content-disposition"), /attachment/);
    assert.equal(await fileResponse.text(), "recording test data");

    const missingFileId = Number(insertRecording.run(
      "missing-recording.mkv",
      path.join(recordingsDir, "missing-recording.mkv"),
      "completed"
    ).lastInsertRowid);
    const missingFileResponse = await fetch(`${baseUrl}/api/recordings/${missingFileId}/file`);
    assert.equal(missingFileResponse.status, 404);

    const remove = (id) => fetch(`${baseUrl}/api/recordings/${id}`, { method: "DELETE" });
    assert.equal((await remove(completedId)).status, 204);
    await assert.rejects(access(filePath), { code: "ENOENT" });
    assert.equal((await remove(completedId)).status, 404);
    assert.equal((await remove(missingFileId)).status, 204, "a row without a file can still be deleted");
    insertRecording.run(name, filePath, "completed");

    const activeId = Number(insertRecording.run("active-recording.mkv", path.join(recordingsDir, "active-recording.mkv"), "recording").lastInsertRowid);
    assert.equal((await remove(activeId)).status, 409, "an active recording cannot be deleted");
    const activeStatusResponse = await fetch(`${baseUrl}/api/status`);
    assert.equal((await activeStatusResponse.json()).activeRecordings, 1);

    // Unfinished rows left by a restart must not stay "recording" or "stopping".
    const exited = once(server, "exit");
    server.kill("SIGTERM");
    await exited;
    server = startServer();
    await waitForServer(`${baseUrl}/api/status`, server);
    const statuses = database.prepare("SELECT DISTINCT status FROM recordings ORDER BY status").all();
    assert.deepEqual(statuses.map((row) => row.status), ["completed", "failed"]);
    database.close();

    const logFile = await readFile(path.join(root, "log", "app.log"), "utf8");
    assert.equal(logFile.match(/\[info\] \[system\] .*listening on/g).length, 2, "a restart appends to the log file");
  } finally {
    if (server.exitCode === null && server.signalCode === null) {
      const exited = once(server, "exit");
      server.kill("SIGTERM");
      await exited;
    }
    await rm(root, { recursive: true, force: true });
  }
});

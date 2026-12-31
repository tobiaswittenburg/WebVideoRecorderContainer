import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";

export async function freeBytes(directory) {
  try {
    const stats = await fsp.statfs(directory);
    return stats.bavail * stats.bsize;
  } catch {
    const temp = await fsp.stat(directory);
    return temp.size;
  }
}

export function safeFileName(directory, channelName, start) {
  const timestamp = start.toISOString().replace(/[:.]/g, "-").replace("T", "_").replace("Z", "");
  const base = channelName
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120) || "Recording";
  let file = path.join(directory, `${base}_${timestamp}.mkv`);
  let suffix = 1;
  while (fs.existsSync(file)) {
    file = path.join(directory, `${base}_${timestamp}_${suffix}.mkv`);
    suffix++;
  }
  return file;
}

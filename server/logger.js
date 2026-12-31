import fs from "node:fs";
import path from "node:path";

const levelsFor = {
  error: ["error"],
  warning: ["error", "warning"]
};

export class Logger {
  constructor(db, maxEntries, logDir) {
    this.db = db;
    this.maxEntries = maxEntries;
    this.logDir = logDir;
    this.file = path.join(logDir, "app.log");
    this.fileFailed = false;
  }

  info(category, message, detail) {
    this.write("info", category, message, detail);
  }

  warning(category, message, detail) {
    this.write("warning", category, message, detail);
  }

  error(category, message, detail) {
    this.write("error", category, message, detail);
  }

  write(level, category, message, detail = "") {
    const at = new Date().toISOString();
    const text = String(detail ?? "").trim();
    const line = `${at} [${level}] [${category}] ${message}${text ? `\n${text}` : ""}`;
    console.log(line);
    this.save(at, level, category, message, text);
    this.append(line);
  }

  append(line) {
    try {
      fs.mkdirSync(this.logDir, { recursive: true });
      fs.appendFileSync(this.file, `${line}\n`);
      this.fileFailed = false;
    } catch (error) {
      if (this.fileFailed) return;
      // Set first: reporting the failure appends again.
      this.fileFailed = true;
      this.error("system", `Could not write the log file ${this.file}: ${error.message}`);
    }
  }

  save(at, level, category, message, text) {
    try {
      const { lastInsertRowid } = this.db.prepare("INSERT INTO logs (at, level, category, message, detail) VALUES (?, ?, ?, ?, ?)")
        .run(at, level, category, message, text);
      this.db.prepare("DELETE FROM logs WHERE id <= ?").run(Number(lastInsertRowid) - this.maxEntries);
    } catch (error) {
      // Logging must not take the recorder down, for example when the disk is full.
      console.error(`Could not save log entry: ${error.message}`);
    }
  }

  // Without "after" this returns the newest entries, with it the entries that followed; oldest first.
  list(minimumLevel, after = 0) {
    const levels = levelsFor[minimumLevel] || ["error", "warning", "info"];
    const rows = this.db.prepare(`
      SELECT * FROM logs WHERE id > ? AND level IN (${levels.map(() => "?").join(",")})
      ORDER BY id ${after ? "ASC" : "DESC"} LIMIT 500
    `).all(after, ...levels);
    return after ? rows : rows.reverse();
  }

  recent() {
    return this.db.prepare("SELECT level, message, at FROM logs ORDER BY id DESC LIMIT 100").all();
  }
}

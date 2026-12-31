function nextRecurringDate(current, recurrence) {
  const date = new Date(current);
  if (recurrence === "daily") date.setDate(date.getDate() + 1);
  if (recurrence === "weekly") date.setDate(date.getDate() + 7);
  return date;
}

export class Scheduler {
  constructor(db, logger, recorder) {
    this.db = db;
    this.logger = logger;
    this.recorder = recorder;
    // A failing schedule is retried every second, so only a changed reason is logged.
    this.errors = new Map();
  }

  async runDue() {
    const now = Date.now();
    for (const schedule of this.db.prepare("SELECT * FROM schedules WHERE enabled = 1").all()) {
      const nextRun = new Date(schedule.next_run).getTime();
      if (!Number.isFinite(nextRun) || nextRun > now) continue;
      try {
        await this.run(schedule, nextRun);
        this.errors.delete(schedule.id);
      } catch (error) {
        if (this.errors.get(schedule.id) === error.message) continue;
        this.errors.set(schedule.id, error.message);
        this.logger.error("schedule", `Scheduled recording could not start (schedule ${schedule.id}): ${error.message}`, error.stack);
      }
    }
  }

  async run(schedule, nextRun) {
    const durationMs = Math.max(1000, new Date(schedule.stop_at).getTime() - new Date(schedule.start_at).getTime());
    // End at the scheduled time, even if this run starts late.
    const endAt = nextRun + durationMs;
    if (endAt > Date.now()) {
      await this.recorder.start(schedule.channel_id, schedule.id, new Date(endAt).toISOString(), schedule.description);
    } else {
      this.logger.warning("schedule", `Scheduled recording missed: its stop time ${new Date(endAt).toISOString()} has passed`);
    }
    if (schedule.recurrence === "once") {
      this.db.prepare("UPDATE schedules SET enabled = 0, fired = 1 WHERE id = ?").run(schedule.id);
      return;
    }
    const following = nextRecurringDate(new Date(schedule.next_run), schedule.recurrence);
    this.db.prepare("UPDATE schedules SET next_run = ?, start_at = ?, stop_at = ? WHERE id = ?")
      .run(following.toISOString(), following.toISOString(), new Date(following.getTime() + durationMs).toISOString(), schedule.id);
  }
}

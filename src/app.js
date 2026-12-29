const $ = (selector) => document.querySelector(selector);
const channelSelects = document.querySelectorAll('select[name="channel_id"]');

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(body.error || response.statusText);
  }
  if (response.status === 204) return null;
  return response.json();
}

function escapeHtml(value) {
  return String(value ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
}

document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach((item) => {
    const active = item === tab;
    item.classList.toggle("active", active);
    item.setAttribute("aria-pressed", String(active));
    document.getElementById(item.dataset.tab).classList.toggle("hidden", !active);
  });
}));

async function loadChannels() {
  const channels = await api("/api/channels");
  channelSelects.forEach((select) => {
    const previous = select.value;
    select.innerHTML = channels.map((channel) =>
      `<option value="${channel.id}">${escapeHtml(channel.name)}</option>`
    ).join("");
    if (previous) select.value = previous;
  });
  $("#channel-list").innerHTML = channels.length ? `<table><thead><tr><th>Name</th><th>URL</th><th></th></tr></thead><tbody>${channels.map((channel) =>
    `<tr><td>${escapeHtml(channel.name)}</td><td>${escapeHtml(channel.url)}</td><td><button class="danger" data-delete-channel="${channel.id}">Delete</button></td></tr>`
  ).join("")}</tbody></table>` : "<p>No channels saved.</p>";
  document.querySelectorAll("[data-delete-channel]").forEach((button) => button.addEventListener("click", async () => {
    await api(`/api/channels/${button.dataset.deleteChannel}`, { method:"DELETE" });
    await refresh();
  }));
}

async function loadPlaylists() {
  const playlists = await api("/api/playlists");
  $("#playlist-list").innerHTML = playlists.length ? `<table><thead><tr><th>Name</th><th>URL</th><th>Last refresh</th><th></th></tr></thead><tbody>${playlists.map((playlist) =>
    `<tr><td>${escapeHtml(playlist.name)}</td><td>${escapeHtml(playlist.url)}</td><td>${escapeHtml(playlist.last_refreshed || "Never")}</td><td class="actions"><button data-refresh-playlist="${playlist.id}">Refresh</button><button class="danger" data-delete-playlist="${playlist.id}">Delete</button></td></tr>`
  ).join("")}</tbody></table>` : "<p>No playlists added.</p>";
  document.querySelectorAll("[data-refresh-playlist]").forEach((button) => button.addEventListener("click", async () => {
    try { await api(`/api/playlists/${button.dataset.refreshPlaylist}/refresh`, { method:"POST" }); await refresh(); }
    catch (error) { alert(error.message); }
  }));
  document.querySelectorAll("[data-delete-playlist]").forEach((button) => button.addEventListener("click", async () => {
    await api(`/api/playlists/${button.dataset.deletePlaylist}`, { method:"DELETE" });
    await refresh();
  }));
}

let schedulesHtml;
async function loadSchedules() {
  const schedules = await api("/api/schedules");
  const formatTime = (value) => new Date(value).toLocaleString([], { dateStyle:"medium", timeStyle:"short" });
  const html = schedules.length ? `<table><thead><tr><th>Channel</th><th>Description</th><th>Start</th><th>End</th><th>Recurrence</th><th></th></tr></thead><tbody>${schedules.map((schedule) => {
    // A running one-time schedule must not be re-enabled, as that would record it twice.
    const toggle = schedule.running && schedule.recurrence === "once" ? "" :
      `<button class="secondary" data-toggle-schedule="${schedule.id}" data-enabled="${schedule.enabled ? "0":"1"}">${schedule.enabled ? "Disable":"Enable"}</button>`;
    return `<tr><td>${escapeHtml(schedule.channel_name)}</td><td>${escapeHtml(schedule.description)}</td><td>${escapeHtml(formatTime(schedule.start_at))}</td><td>${escapeHtml(formatTime(schedule.stop_at))}</td><td>${escapeHtml(schedule.recurrence)}</td><td class="actions">${toggle}<button class="danger" data-delete-schedule="${schedule.id}">Delete</button></td></tr>`;
  }).join("")}</tbody></table>` : "<p>No schedules.</p>";
  // Leave the table alone when nothing changed, so polling does not steal focus.
  if (html === schedulesHtml) return;
  schedulesHtml = html;
  $("#schedules").innerHTML = html;
  document.querySelectorAll("[data-toggle-schedule]").forEach((button) => button.addEventListener("click", async () => {
    await api(`/api/schedules/${button.dataset.toggleSchedule}`, { method:"PATCH", body:JSON.stringify({ enabled: button.dataset.enabled === "1" }) });
    await loadSchedules();
  }));
  document.querySelectorAll("[data-delete-schedule]").forEach((button) => button.addEventListener("click", async () => {
    await api(`/api/schedules/${button.dataset.deleteSchedule}`, { method:"DELETE" });
    await loadSchedules();
  }));
}

async function loadRecordings() {
  const [recordings, status] = await Promise.all([
    api("/api/recordings"),
    api("/api/status")
  ]);
  $("#recording-list").innerHTML = recordings.length ? `<table><thead><tr><th>Channel</th><th>Description</th><th>File</th><th>Status</th><th>Started</th><th></th></tr></thead><tbody>${recordings.map((recording) =>
    `<tr><td>${escapeHtml(recording.channel_name || "Unknown")}</td><td>${escapeHtml(recording.description)}</td><td><a href="/api/recordings/${recording.id}/file">${escapeHtml(recording.name)}</a></td><td>${escapeHtml(recording.status)}</td><td>${escapeHtml(recording.started_at || "")}</td><td>${recording.status === "recording" ? `<button class="danger" data-stop-recording="${recording.id}">Stop</button>` : recording.status === "stopping" ? "" : `<button class="danger" data-delete-recording="${recording.id}" data-name="${escapeHtml(recording.name)}">Delete</button>`}</td></tr>`
  ).join("")}</tbody></table>` : "<p>No recordings.</p>";
  if (status.version) $("#version").textContent = `Web Video Recorder ${status.version}`;
  $("#status").hidden = status.activeRecordings === 0;
  $("#status").dataset.active = String(status.activeRecordings > 0);
  $("#status").textContent = `${status.activeRecordings} active recording${status.activeRecordings === 1 ? "" : "s"}`;
  document.querySelectorAll("[data-stop-recording]").forEach((button) => button.addEventListener("click", async () => {
    await api(`/api/recordings/${button.dataset.stopRecording}/stop`, { method:"POST" });
    await loadRecordings();
  }));
  document.querySelectorAll("[data-delete-recording]").forEach((button) => button.addEventListener("click", async () => {
    if (!confirm(`Delete "${button.dataset.name}"?\n\nThis deletes the data and the file.`)) return;
    try { await api(`/api/recordings/${button.dataset.deleteRecording}`, { method:"DELETE" }); }
    catch (error) { alert(error.message); }
    await loadRecordings();
  }));
}

async function refresh() {
  await loadChannels();
  await loadPlaylists();
  await loadSchedules();
  await loadRecordings();
}

$("#channel-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  let headers = {};
  try { headers = data.get("headers").trim() ? JSON.parse(data.get("headers")) : {}; }
  catch { alert("HTTP headers must be valid JSON"); return; }
  await api("/api/channels", { method:"POST", body:JSON.stringify({ name:data.get("name"), url:data.get("url"), headers }) });
  form.reset();
  await refresh();
});

$("#playlist-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  try {
    await api("/api/playlists", { method:"POST", body:JSON.stringify({ name:data.get("name"), url:data.get("url") }) });
    form.reset();
    await refresh();
  } catch (error) { alert(error.message); }
});

$("#schedule-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const start = new Date(data.get("start_at"));
  const stop = new Date(data.get("stop_at"));
  try {
    await api("/api/schedules", { method:"POST", body:JSON.stringify({
      channel_id:Number(data.get("channel_id")), start_at:start.toISOString(), stop_at:stop.toISOString(), recurrence:data.get("recurrence"), description:data.get("description")
    }) });
    form.elements.description.value = "";
    await loadSchedules();
  } catch (error) { alert(error.message); }
});

$("#record-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const body = { channel_id:Number(data.get("channel_id")), description:data.get("description") };
  if (data.get("duration_minutes")) body.duration_minutes = Number(data.get("duration_minutes"));
  else if (data.get("stop_at")) body.stop_at = new Date(data.get("stop_at")).toISOString();
  try {
    await api("/api/record-now", { method:"POST", body:JSON.stringify(body) });
    form.elements.description.value = "";
    await loadRecordings();
  } catch (error) { alert(error.message); }
});

const now = new Date();
const later = new Date(now.getTime() + 60 * 60 * 1000);
const toLocal = (date) => {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0,16);
};
document.querySelector('[name="start_at"]').value = toLocal(now);
document.querySelector('[name="stop_at"]').value = toLocal(later);

refresh().catch((error) => alert(error.message));
setInterval(loadRecordings, 5000);
setInterval(loadSchedules, 5000);

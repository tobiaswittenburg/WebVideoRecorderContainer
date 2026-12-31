async function request(url, options = {}) {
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

const send = (url, method, body) => request(url, { method, body: body && JSON.stringify(body) });

export const api = {
  status: () => request("/api/status"),
  logs: (after, level) => request(`/api/logs?after=${after}&level=${level}`),
  channels: {
    list: () => request("/api/channels"),
    create: (channel) => send("/api/channels", "POST", channel),
    remove: (id) => send(`/api/channels/${id}`, "DELETE")
  },
  playlists: {
    list: () => request("/api/playlists"),
    create: (playlist) => send("/api/playlists", "POST", playlist),
    refresh: (id) => send(`/api/playlists/${id}/refresh`, "POST"),
    remove: (id) => send(`/api/playlists/${id}`, "DELETE")
  },
  schedules: {
    list: () => request("/api/schedules"),
    create: (schedule) => send("/api/schedules", "POST", schedule),
    setEnabled: (id, enabled) => send(`/api/schedules/${id}`, "PATCH", { enabled }),
    remove: (id) => send(`/api/schedules/${id}`, "DELETE")
  },
  recordings: {
    list: () => request("/api/recordings"),
    startNow: (recording) => send("/api/record-now", "POST", recording),
    stop: (id) => send(`/api/recordings/${id}/stop`, "POST"),
    remove: (id) => send(`/api/recordings/${id}`, "DELETE"),
    fileUrl: (id) => `/api/recordings/${id}/file`
  }
};

export const alertOnError = (promise) => promise.catch((error) => alert(error.message));

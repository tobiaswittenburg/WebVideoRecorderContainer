import { useEffect, useState } from "react";

const storageKey = "seenErrorId";

function readSeenId() {
  try { return Number(localStorage.getItem(storageKey)) || 0; }
  catch { return 0; } // storage can be blocked
}

// Counts errors that arrived since the Log tab was last open.
export function useUnseenErrors(entries, logVisible) {
  const [seenId, setSeenId] = useState(readSeenId);
  const errors = entries.filter((entry) => entry.level === "error");
  const newestId = errors.at(-1)?.id ?? 0;

  useEffect(() => {
    if (!logVisible || newestId <= seenId) return;
    setSeenId(newestId);
    try { localStorage.setItem(storageKey, String(newestId)); }
    catch { /* storage can be blocked */ }
  }, [logVisible, newestId, seenId]);

  return logVisible ? 0 : errors.filter((entry) => entry.id > seenId).length;
}

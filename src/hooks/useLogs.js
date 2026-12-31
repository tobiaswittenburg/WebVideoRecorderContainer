import { useEffect, useState } from "react";
import { api } from "../lib/api.js";

// Follows the server log for one level filter.
export function useLogs(level) {
  const [entries, setEntries] = useState([]);
  const [connection, setConnection] = useState({ offline: false, message: "Connecting…" });

  useEffect(() => {
    let cancelled = false;
    let timer;
    let after = 0;
    setEntries([]);

    async function poll() {
      try {
        const next = await api.logs(after, level);
        if (cancelled) return;
        setConnection({ offline: false, message: "Updating live" });
        if (next.length) {
          after = next.at(-1).id;
          setEntries((current) => [...current, ...next].slice(-1000));
        }
      } catch (error) {
        if (cancelled) return;
        setConnection({ offline: true, message: `Cannot load the log: ${error.message}. Retrying…` });
      }
      // Scheduling after each answer keeps requests from overlapping.
      timer = setTimeout(poll, 2000);
    }
    poll();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [level]);

  return { entries, connection };
}

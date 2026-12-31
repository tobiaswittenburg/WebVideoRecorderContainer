import { useCallback, useEffect, useState } from "react";

// Data is null until the first load has finished. "fetcher" must be a stable function.
export function useResource(fetcher) {
  const [data, setData] = useState(null);
  const reload = useCallback(async () => setData(await fetcher()), [fetcher]);
  return [data, reload];
}

export function usePolling(callback, intervalMs) {
  useEffect(() => {
    // A failed poll is simply retried; connection problems are shown in the Log tab.
    const timer = setInterval(() => callback().catch(() => {}), intervalMs);
    return () => clearInterval(timer);
  }, [callback, intervalMs]);
}

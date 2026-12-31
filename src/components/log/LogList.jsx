import { useLayoutEffect, useRef } from "react";
import { LogEntry } from "./LogEntry.jsx";

export function LogList({ entries, visible }) {
  const list = useRef(null);
  // New entries are followed only while the reader is at the end.
  const following = useRef(true);

  useLayoutEffect(() => {
    if (visible) following.current = true;
  }, [visible]);

  useLayoutEffect(() => {
    if (visible && following.current) list.current.scrollTop = list.current.scrollHeight;
  }, [entries, visible]);

  function trackPosition() {
    const { scrollHeight, scrollTop, clientHeight } = list.current;
    following.current = scrollHeight - scrollTop - clientHeight < 40;
  }

  return (
    <ol id="log-list" ref={list} onScroll={trackPosition} className="log-list"
      aria-label="Log entries, oldest first" tabIndex={0}>
      {entries.map((entry) => <LogEntry key={entry.id} entry={entry} />)}
    </ol>
  );
}

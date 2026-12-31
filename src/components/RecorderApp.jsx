import { useCallback, useEffect, useState } from "react";
import { useLogs } from "../hooks/useLogs.js";
import { usePolling, useResource } from "../hooks/useResource.js";
import { useUnseenErrors } from "../hooks/useUnseenErrors.js";
import { alertOnError, api } from "../lib/api.js";
import { ChannelsPanel } from "./channels/ChannelsPanel.jsx";
import { Header } from "./layout/Header.jsx";
import { TabNav } from "./layout/TabNav.jsx";
import { LogPanel } from "./log/LogPanel.jsx";
import { RecordPanel } from "./record/RecordPanel.jsx";
import { RecordingsPanel } from "./recordings/RecordingsPanel.jsx";
import { SchedulePanel } from "./schedule/SchedulePanel.jsx";

const loadRecordingState = async () => {
  const [recordings, status] = await Promise.all([api.recordings.list(), api.status()]);
  return { recordings, status };
};

// Owns the data shared between tabs. Panels stay mounted so form input survives switching tabs.
export default function RecorderApp() {
  const [activeTab, setActiveTab] = useState("schedule");
  const [channels, reloadChannels] = useResource(api.channels.list);
  const [playlists, reloadPlaylists] = useResource(api.playlists.list);
  const [schedules, reloadSchedules] = useResource(api.schedules.list);
  const [recordingState, reloadRecordings] = useResource(loadRecordingState);

  const [logLevel, setLogLevel] = useState("");
  const logs = useLogs(logLevel);
  const unseenErrors = useUnseenErrors(logs.entries, activeTab === "log");

  const reloadAll = useCallback(
    () => Promise.all([reloadChannels(), reloadPlaylists(), reloadSchedules(), reloadRecordings()]),
    [reloadChannels, reloadPlaylists, reloadSchedules, reloadRecordings]
  );

  useEffect(() => { alertOnError(reloadAll()); }, [reloadAll]);
  usePolling(reloadRecordings, 5000);
  usePolling(reloadSchedules, 5000);

  const tabs = [
    { id: "schedule", label: "Schedule" },
    { id: "record", label: "Record Now" },
    { id: "channels", label: "Channels" },
    { id: "recordings", label: "Recordings" },
    { id: "log", label: "Log", badge: unseenErrors ? `${unseenErrors} error${unseenErrors === 1 ? "" : "s"}` : null }
  ];
  const version = recordingState?.status.version;

  return (
    <main>
      <Header activeRecordings={recordingState?.status.activeRecordings ?? 0}>
        <TabNav tabs={tabs} activeTab={activeTab} onSelect={setActiveTab} />
      </Header>
      <SchedulePanel active={activeTab === "schedule"} channels={channels} schedules={schedules} onChange={reloadSchedules} />
      <RecordPanel active={activeTab === "record"} channels={channels} onStarted={reloadRecordings} />
      <ChannelsPanel active={activeTab === "channels"} channels={channels} playlists={playlists} onChange={reloadAll} />
      <RecordingsPanel active={activeTab === "recordings"} recordings={recordingState?.recordings} onChange={reloadRecordings} />
      <LogPanel active={activeTab === "log"} level={logLevel} onLevelChange={setLogLevel} {...logs} />
      <footer><span id="version">{version && `Web Video Recorder ${version}`}</span></footer>
    </main>
  );
}

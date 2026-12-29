---
layout: page
title: Operations
permalink: /operations/
---

## Add channels

Open **Channels** to add a stream URL directly or import an M3U/M3U8 playlist URL. Playlist channel names and supported metadata, including HTTP headers, are preserved. Use **Refresh** on a saved playlist to update its channels manually; automatic refresh uses `PLAYLIST_REFRESH_MINUTES`.

## Schedule a recording

Open **Schedule**, select a channel, set start and stop times, then choose one-time, daily, or weekly recurrence. Schedules use the configured host/container timezone. Overlapping recordings are allowed.

Both **Schedule** and **Record Now** accept an optional description (up to 200 characters), shown in the Scheduled and Recordings tables.

The **Scheduled** table shows each schedule's next start and end. One-time schedules disappear from it once they have finished, failed, or expired; find the result under **Recordings**.

Use **Record Now** to start immediately and choose either an absolute stop time or a duration. The recordings list shows the current status; an active recording can be stopped there. **Delete** removes a finished or failed recording from the list and deletes its file, after a confirmation.

## Find and download recordings

Open **Recordings**. Select the linked filename to download its MKV file. Use the browser’s copy-link action on the filename when you need the direct URL.

Recordings are stored in the mounted `RECORDINGS_PATH` directory. They are not automatically deleted. If free space drops below `MIN_FREE_BYTES`, new recordings are blocked until space is available.

## Troubleshooting

- **The app is unreachable:** Confirm `HOST_IP` is bound to the intended interface and that the client is on the trusted LAN. Check `HOST_PORT` and container status.
- **A recording does not start:** Check the channel URL, playlist headers, available disk space, and container logs.
- **A recording has failed or is still stopping:** Inspect the recordings list and logs for FFmpeg errors. An interrupted MKV may not have a finalized trailer.
- **Playlist refresh fails:** Confirm the source URL is reachable from the NAS and that its playlist is valid.

View logs with:

```sh
docker compose logs -f web-video-recorder
```

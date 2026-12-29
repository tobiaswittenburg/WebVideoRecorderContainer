---
layout: page
title: Web Video Recorder
permalink: /
---

Schedule and manage IPTV recordings on a Synology NAS or Linux host. The recorder uses FFmpeg stream copy to remux publicly available streams into MKV files without re-encoding. Video and audio tracks are recorded; subtitle tracks are not.

This site documents setup and operation. The recorder itself runs on your NAS or Linux host; GitHub Pages serves these guides, not the recording service.

## Start here

- [Install with Docker Compose or Synology Container Manager]({{ '/installation/' | relative_url }})
- [Configure network access, storage, and schedules]({{ '/configuration/' | relative_url }})
- [Manage channels, recordings, and common issues]({{ '/operations/' | relative_url }})

## What the app does

- Schedule one-time, daily, and weekly recordings, including overlapping jobs.
- Start an immediate recording with a stop time or duration.
- Add channels manually or import M3U/M3U8 playlist URLs.
- Save MKV recordings in a mounted directory and download them from the recordings list.
- Keep saved recordings until you remove them yourself.

The app has no authentication. Keep it on a trusted LAN and do not expose it publicly.

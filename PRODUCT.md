# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: A Synology NAS owner who records publicly available IPTV streams for later viewing.

## Product Purpose

Provide a simple LAN-hosted web interface for scheduling and managing IPTV recordings without re-encoding source audio or video.

## Positioning

WebVideoRecorderContainer combines stream scheduling, channel and playlist management, immediate recording, recording status, and persistent container storage in a lightweight deployment designed for a trusted home-network environment.

## Operating Context

- Runs as a Linux container on a Synology NAS through Docker Compose or Synology Container Manager.
- Uses host/container timezone for scheduled start and stop times.
- Stores persistent configuration in a mounted config volume and recordings in a mounted recordings volume.
- Is accessed over an interface on the trusted LAN; it has no authentication.
- Supports one-time, daily, and weekly schedules and overlapping recordings.

## Capabilities and Constraints

- Schedule recordings by channel, start time, stop time, and recurrence.
- Record immediately with an absolute stop time or duration.
- Add channels individually or import `.m3u`/`.m3u8` playlists, including playlist URLs.
- Preserve standard playlist metadata and custom HTTP headers.
- Refresh playlist sources manually or at a configurable interval.
- Use FFmpeg stream-copy/remux to create MKV recordings without re-encoding.
- Use channel name plus start timestamp for filenames and numeric suffixes to avoid collisions.
- Keep recordings indefinitely; do not add automatic cleanup.
- Block new recordings below the configured free-space threshold and report storage warnings.
- Show a persistent, live-updating log of activity and failures in the UI.
- Do not expose the service publicly without authentication.

## Brand Commitments

- Existing name: `Web Video Recorder`.
- No separate branding assets or visual brand system are established in the repository.

## Evidence on Hand

- `README.md`: deployment, local development, configuration, security, and feature overview.
- `requirements.md`: product requirements for scheduling, channel management, recording, storage, and access.
- `src/pages/index.astro`, `src/components/`, and `src/lib/api.js`: React web UI and API interactions.
- `server.js` and `server/`: Express API, FFmpeg recording, scheduling, and storage behavior.
- `docker-compose.yml` and `Dockerfile`: container deployment and persistent volumes.
- `test/`: automated tests for application behavior.

## Product Principles

- Preserve the source stream data while remuxing it into MKV.
- Keep scheduled and immediate recording workflows reliable, including overlapping recordings.
- Make persistent local storage and remaining free space visible.
- Favor a lightweight, LAN-first deployment with explicit security boundaries.
- Keep the interface operational and predictable for NAS users.

## Accessibility & Inclusion

- No additional accessibility or inclusion requirements are established in the repository.

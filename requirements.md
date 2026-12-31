# Web Video Recorder Container

Build a simple web-based video recorder that records publicly available IPTV streams at scheduled times.

Use modern, lightweight web technologies; the implementation stack is not otherwise prescribed.

## Deployment

- Run as a Linux container on a Synology NAS.
- Provide Docker Compose configuration, a Synology Container Manager setup guide, and example environment configuration.
- Expose a recordings volume for stored recordings.
- Expose a config volume for persistent application configuration.
- Support multiple simultaneous recordings.

## Scheduling UI

The UI must allow a user to:

- Select a channel.
- Select a start date and time.
- Select a stop date and time.
- Schedule a one-time recording.
- Create recurring schedules.
- Schedule overlapping recordings on the same or different channels.
- Use the host/container timezone for schedule start and stop times.

## Channel Management UI

Channels can be managed in the UI:

- Add channels one at a time.
- Import channels from an `.m3u` or `.m3u8` playlist, including from a URL such as `https://raw.githubusercontent.com/josxha/german-tv-m3u/main/german-tv.m3u`.
- Preserve standard playlist channel metadata such as channel names, headers, and custom HTTP headers.
- Automatically refresh playlist URLs at a configurable interval.
- Support manual playlist refresh/import.

## Record Now

The UI must allow the user to:

- Select a channel.
- Start a recording immediately.
- Specify the stop using either an absolute date and time or a duration.

## Recording Format

- Preserve the source stream data.
- Remux recordings into the MKV container format.
- Do not re-encode the audio or video.

## Storage

- Store recordings in the mounted recordings folder.
- Use the filename pattern `Channel name + start timestamp`.
- Avoid overwriting existing recordings by using a safe collision strategy such as a numeric suffix.
- Do not automatically delete recordings.
- When disk space becomes full or falls below the application-required threshold, stop new recordings and report a storage warning.

## Logging

- Keep a persistent log of activity and failures, including FFmpeg errors.
- Show it in the UI with continuous updates and error reporting.
- Append it to a text file in the `/log` storage mapping, without truncating or rotating it.

## Access and Security

- The application does not require authentication.
- Bind/listen only on a trusted LAN interface or otherwise document LAN-only access.
- Do not expose the container to the public Internet unless authentication is added later.



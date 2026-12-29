# Web Video Recorder

A containerized IPTV recording web UI built with Astro. It uses FFmpeg stream-copy/remux to MKV, SQLite for configuration and history, and a host-mounted recordings folder.

## Local development

Install Node.js 24 and FFmpeg, then run `npm ci`. To build and serve the Astro frontend with the API:

```sh
CONFIG_DIR=./config RECORDINGS_DIR=./recordings BIND_HOST=127.0.0.1 npm start
```

Open `http://localhost:3000`. To develop the frontend with hot reload, run the API separately:

```sh
CONFIG_DIR=./config RECORDINGS_DIR=./recordings BIND_HOST=127.0.0.1 npm run dev:server
```

In another terminal, run `npm run dev` and open the Astro URL it displays. Astro proxies `/api` requests to the API on port 3000. The Astro development server is intended for local use only.

## Synology Container Manager setup

1. Create `/volume1/docker/web-video-recorder/config` and `/volume1/video/recordings`.
2. Copy `.env.example` to `.env` and set `HOST_IP` to one trusted LAN interface address.
3. Copy the project to `/volume1/docker/web-video-recorder` and run:

   ```sh
   docker compose up -d --build
   ```

4. Open `http://<Synology-LAN-IP>:3000`.

Keep `HOST_IP=127.0.0.1` to block LAN access, or set it to a specific Synology LAN address to expose the UI only there. The app has no authentication; do not publish it through a router or reverse proxy without adding access control.

## Configuration

- `CONFIG_PATH`: persistent application database folder.
- `RECORDINGS_PATH`: recording destination.
- `TZ`: container and schedule timezone.
- `PLAYLIST_REFRESH_MINUTES`: interval for refreshing playlist URLs.
- `MIN_FREE_BYTES`: free-space threshold that blocks new recordings.

## Features

- One-time, daily, and weekly schedules.
- Overlapping recordings are allowed.
- Record-now with an absolute stop time or duration.
- Manual M3U/M3U8 channel entry and playlist URL import.
- Playlist HTTP headers and standard channel metadata.
- MKV output with FFmpeg stream copy and no re-encoding.
- Automatic file collision suffixes.
- No automatic recording cleanup.

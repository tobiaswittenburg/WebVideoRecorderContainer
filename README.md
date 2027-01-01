# Web Video Recorder

Schedule and manage recordings of publicly available IPTV streams from a lightweight web UI. The app runs on a Synology NAS or another Linux host, stores configuration and recordings on mounted volumes, and remuxes source streams to MKV without re-encoding.

> **Network safety:** The app has no authentication. Bind it to a trusted LAN interface and do not expose it to the public Internet.

## Features

- One-time, daily, and weekly schedules, including overlapping recordings.
- Record-now with an absolute stop time or a duration.
- Add channels manually or import and refresh M3U/M3U8 playlists.
- Preserve playlist metadata and custom HTTP headers.
- MKV output using FFmpeg stream copy of video and audio tracks. Subtitle tracks are not recorded.
- Direct, downloadable links for saved recordings.
- Persistent SQLite configuration and recordings storage; no automatic recording cleanup.
- Free-space threshold that blocks new recordings when storage is low.
- Live **Log** tab with error reporting and FFmpeg output; the newest 5,000 entries survive restarts.

## Run on Synology or Docker

1. Copy the project to the NAS and create the config, log, and recordings directories. For example:

   ```sh
   mkdir -p /volume1/docker/web-video-recorder/config /volume1/docker/web-video-recorder/log /volume1/video/recordings
   ```

2. Copy `.env.example` to `.env`. Set `HOST_IP` to the NAS interface address that trusted clients should use, and set `CONFIG_PATH`, `LOG_PATH`, and `RECORDINGS_PATH` to the directories you created.
3. From the project directory, build and start the container:

   ```sh
   docker compose up -d --build
   ```

4. Open `http://<HOST_IP>:3000`.

The default `HOST_IP=127.0.0.1` allows access only from the host. To use the app from other devices on your LAN, set it to a trusted NAS LAN address. Since there is no authentication, do not forward this port or publish it through an unauthenticated reverse proxy.

To update the container after changing code:

```sh
docker compose up -d --build
```

View container logs with:

```sh
docker compose logs -f web-video-recorder
```

### Use a released image

Releases publish `linux/amd64` and `linux/arm64` images to the GitHub Container Registry. While the package is private, first sign in with a personal access token (classic) that has the `read:packages` scope:

```sh
docker login ghcr.io -u <github-username>
```

In `docker-compose.yml`, replace `build: .` with the image, then start the service:

```yaml
image: ghcr.io/tobiaswittenburg/webvideorecordercontainer:1.1.0
```

```sh
docker compose up -d
```

When upgrading from 1.0.x, also add `LOG_DIR: /log` to `environment` and `"${LOG_PATH:-./log}:/log"` to `volumes` in `docker-compose.yml`, so you can access the text log on the host.

To publish a new release, set the version in `package.json`, commit and push to `main`, then push a matching tag such as `v1.1.1`.

## Configuration

Docker Compose reads these values from `.env`:

| Variable | Default | Purpose |
| --- | --- | --- |
| `HOST_IP` | `127.0.0.1` | Host interface to bind; use a trusted LAN address for LAN access. |
| `HOST_PORT` | `3000` | Port exposed on the host. |
| `TZ` | `Europe/Berlin` | Container timezone used by schedules and server-side timestamps. |
| `CONFIG_PATH` | `./config` | Host directory mounted at `/config` for the SQLite database. |
| `RECORDINGS_PATH` | `./recordings` | Host directory mounted at `/recordings` for MKV files. |
| `LOG_PATH` | `./log` | Host directory mounted at `/log` for the text log `app.log`. |
| `PLAYLIST_REFRESH_MINUTES` | `360` | Automatic playlist refresh interval. |
| `MIN_FREE_BYTES` | `1073741824` | Free-space threshold below which new recordings are blocked. |

`CONFIG_PATH`, `RECORDINGS_PATH`, and `LOG_PATH` are host paths used by Compose. Inside the container, the server reads `CONFIG_DIR=/config`, `RECORDINGS_DIR=/recordings`, and `LOG_DIR=/log`.

## Local development

Use Node.js 24 and install FFmpeg, then install dependencies:

```sh
npm ci
```

To build the frontend and serve the app with its API on port 3000:

```sh
CONFIG_DIR=./config RECORDINGS_DIR=./recordings LOG_DIR=./log BIND_HOST=127.0.0.1 npm start
```

For frontend hot reload, run the API and Astro dev server in separate terminals. The API listens on port 3000 and Astro proxies `/api` requests to it:

```sh
CONFIG_DIR=./config RECORDINGS_DIR=./recordings LOG_DIR=./log BIND_HOST=127.0.0.1 npm run dev:server
```

```sh
npm run dev
```

Open the Astro URL printed in the terminal (by default, `http://127.0.0.1:4321`).

## Project layout

```text
server.js              entry point: creates the services, timers and HTTP server
server/
  app.js               Express app and middleware order
  routes/              one router per API resource
  recorder.js          recording lifecycle
  ffmpeg-job.js        one FFmpeg process
  scheduler.js         due schedules
  playlist-service.js  playlist import and refresh
  logger.js            persistent log
  database.js          SQLite schema and upgrades
src/
  pages/, layouts/     Astro page shell
  components/          React components, one folder per tab
  hooks/               polling, log following
  lib/                 API client and date helpers
```

The UI is a single React island (`RecorderApp`) that holds the data shared between tabs and passes it to the panels. Components call the backend only through `src/lib/api.js`.

## Build and tests

```sh
npm run build
npm test
```

Run one form test by name:

```sh
node --test --test-name-pattern='playlist form resets and refreshes after asynchronous submission' test/forms.test.js
```

## Documentation

The [user and deployment guides](https://tobiaswittenburg.github.io/WebVideoRecorderContainer/) are published separately with GitHub Pages. GitHub Pages hosts the documentation only; the recorder needs its Node.js and FFmpeg backend on the NAS or Linux host.

To enable publishing, open the repository’s **Settings → Pages** and set the build and deployment source to **GitHub Actions**. Updates to `docs/` on `main` are then published by the Pages workflow. GitHub Pages sites are public, even when the source repository is private; private-repository publishing also requires a GitHub plan that supports it ([GitHub Pages availability](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)).

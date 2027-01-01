---
layout: page
title: Installation
permalink: /installation/
---

## Synology Container Manager or Docker Compose

1. Copy the repository to the NAS or Linux host.
2. Create persistent directories for configuration, the log, and recordings. Example Synology paths:

   ```sh
   mkdir -p /volume1/docker/web-video-recorder/config /volume1/docker/web-video-recorder/log /volume1/video/recordings
   ```

3. Copy `.env.example` to `.env`. Set `HOST_IP` to the trusted NAS interface address and set `CONFIG_PATH`, `LOG_PATH`, and `RECORDINGS_PATH` to the directories from step 2.
4. In the project directory, build and start the service:

   ```sh
   docker compose up -d --build
   ```

5. Open `http://<HOST_IP>:3000`.

`HOST_IP=127.0.0.1` binds access to the host only. To access the app from other devices, use a specific trusted LAN address. The service has no login or authentication, so do not expose it through port forwarding or an unauthenticated reverse proxy.

## Use a released image

Instead of building on the host, you can use a released `linux/amd64` or `linux/arm64` image. While the package is private, first sign in with a personal access token (classic) that has the `read:packages` scope:

```sh
docker login ghcr.io -u <github-username>
```

In `docker-compose.yml`, replace `build: .` with the image, then run `docker compose up -d`:

```yaml
image: ghcr.io/tobiaswittenburg/webvideorecordercontainer:1.1.0
```

When upgrading from 1.0.x, also add `LOG_DIR: /log` to `environment` and `"${LOG_PATH:-./log}:/log"` to `volumes` in `docker-compose.yml`, so you can access the text log on the host.

## Check the container

Follow application logs:

```sh
docker compose logs -f web-video-recorder
```

Restart after changing application files:

```sh
docker compose up -d --build
```

Configuration and recordings persist in the mounted host directories across container rebuilds.

## Local development

Requirements: Node.js 24 and FFmpeg.

```sh
npm ci
CONFIG_DIR=./config RECORDINGS_DIR=./recordings LOG_DIR=./log BIND_HOST=127.0.0.1 npm run dev:server
```

In another terminal:

```sh
npm run dev
```

Open the Astro URL printed by the dev server (default `http://127.0.0.1:4321`). Astro proxies API requests to the local API on port 3000.

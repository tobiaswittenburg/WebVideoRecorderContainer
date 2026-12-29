---
layout: page
title: Installation
permalink: /installation/
---

## Synology Container Manager or Docker Compose

1. Copy the repository to the NAS or Linux host.
2. Create persistent directories for configuration and recordings. Example Synology paths:

   ```sh
   mkdir -p /volume1/docker/web-video-recorder/config /volume1/video/recordings
   ```

3. Copy `.env.example` to `.env`. Set `HOST_IP` to the trusted NAS interface address and set `CONFIG_PATH` and `RECORDINGS_PATH` to the directories from step 2.
4. In the project directory, build and start the service:

   ```sh
   docker compose up -d --build
   ```

5. Open `http://<HOST_IP>:3000`.

`HOST_IP=127.0.0.1` binds access to the host only. To access the app from other devices, use a specific trusted LAN address. The service has no login or authentication, so do not expose it through port forwarding or an unauthenticated reverse proxy.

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
CONFIG_DIR=./config RECORDINGS_DIR=./recordings BIND_HOST=127.0.0.1 npm run dev:server
```

In another terminal:

```sh
npm run dev
```

Open the Astro URL printed by the dev server (default `http://127.0.0.1:4321`). Astro proxies API requests to the local API on port 3000.

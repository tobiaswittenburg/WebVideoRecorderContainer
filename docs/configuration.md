---
layout: page
title: Configuration
permalink: /configuration/
---

Docker Compose reads `.env` from the project directory. Start with `.env.example` and change the interface and volume paths for your host.

| Variable | Default | Description |
| --- | --- | --- |
| `HOST_IP` | `127.0.0.1` | Host interface to bind. Set a trusted LAN interface address for access from other devices. |
| `HOST_PORT` | `3000` | Port exposed on the host. The app listens on port 3000 inside the container. |
| `TZ` | `Europe/Berlin` | Container timezone used by server-side scheduling and timestamps. |
| `CONFIG_PATH` | `./config` | Host directory mounted at `/config`, where the SQLite database is stored. |
| `RECORDINGS_PATH` | `./recordings` | Host directory mounted at `/recordings`, where MKV files are written. |
| `LOG_PATH` | `./log` | Host directory mounted at `/log`, where the text log `app.log` is appended. |
| `PLAYLIST_REFRESH_MINUTES` | `360` | Interval for automatic playlist refresh. |
| `MIN_FREE_BYTES` | `1073741824` | Minimum free space required to start a new recording (1 GiB by default). |

`CONFIG_PATH`, `RECORDINGS_PATH`, and `LOG_PATH` identify host-side Docker bind mounts. The server process uses `CONFIG_DIR`, `RECORDINGS_DIR`, and `LOG_DIR`, set by `docker-compose.yml` to `/config`, `/recordings`, and `/log`.

## Network binding

The default `HOST_IP=127.0.0.1` allows access only from the host. For LAN access, set `HOST_IP` to one trusted interface address on the NAS. The application does not provide authentication; do not bind it to a public interface.

## Storage

The app stores its SQLite database in the config volume and recording files in the recordings volume. New recordings are blocked when available space is below `MIN_FREE_BYTES`. Existing recordings are not automatically deleted.

## Timezone

Set `TZ` to the timezone used by the container host. Schedule start and stop times are interpreted in the host/container timezone.

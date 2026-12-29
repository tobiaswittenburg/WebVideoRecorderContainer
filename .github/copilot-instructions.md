# Copilot instructions

## Project architecture

- This is a Node.js 24 ESM application. Astro builds a static UI into `dist/`; `server.js` serves that UI and the JSON API.
- `src/pages/index.astro` defines the single-page shell, `src/styles.css` styles it, and `src/app.js` handles tabs, forms, polling, and `/api` requests.
- `server.js` owns the SQLite schema and API, starts FFmpeg child processes for stream-copy MKV recordings, and runs schedule and playlist-refresh timers.
- Local persistent data lives under `CONFIG_DIR` and `RECORDINGS_DIR`. Docker Compose maps host paths from `CONFIG_PATH` and `RECORDINGS_PATH` to `/config` and `/recordings` inside the container.
- `astro.config.mjs` serves the dev UI on Astro’s default port and proxies `/api` to `127.0.0.1:3000`. Local hot reload needs the API and Astro dev server running separately.
- `.github/workflows/ci.yml` runs tests and builds the app and Docker image; `.github/workflows/pages.yml` publishes the Jekyll documentation sourced from `docs/`.

## Build and test

```sh
npm ci
npm run build
npm test
```

Run one test by name:

```sh
node --test --test-name-pattern='playlist form resets and refreshes after asynchronous submission' test/forms.test.js
```

For local hot reload, run the API and UI in separate terminals:

```sh
CONFIG_DIR=./config RECORDINGS_DIR=./recordings BIND_HOST=127.0.0.1 npm run dev:server
npm run dev
```

`npm start` runs `prestart` (a production build) and then serves the app on port 3000. The Docker image installs FFmpeg in its runtime stage.

## Repository conventions and constraints

- Use the built-in `node:test` runner and Node’s `node:sqlite`; the integration test starts an isolated server with temporary config and recordings directories.
- Keep API routes under `/api` and return JSON errors using the existing `{ error }` shape. The UI escapes API-provided text with `escapeHtml` before inserting it into HTML.
- The active-recording count includes only rows whose status is `recording`; `stopping`, `completed`, and `failed` are not active.
- Serve recording downloads by recording ID and constrain resolved file paths to the configured recordings directory.
- Preserve FFmpeg stream-copy behavior and MKV output. Recordings are retained; there is no automatic cleanup.
- The app has no authentication. Keep exposure LAN-only: locally bind to a trusted interface, and configure Docker’s host-side bind with `HOST_IP` rather than exposing the container publicly.
- `PRODUCT.md`, `README.md`, and `requirements.md` hold the product purpose, deployment, and behavior constraints; keep them consistent when those facts change.
- Keep GitHub Pages content in `docs/`; the Pages site is documentation only, not the Node/FFmpeg recorder app.

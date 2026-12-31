# Copilot instructions

## Project architecture

- This is a Node.js 24 ESM application. Astro builds a static UI into `dist/`; `server.js` serves that UI and the JSON API.
- `src/pages/index.astro` mounts one React island, `src/components/RecorderApp.jsx` (`client:only`), which owns the data shared between tabs. Each tab has a folder in `src/components/`; hooks live in `src/hooks/`, all `/api` requests go through `src/lib/api.js`, and `src/styles.css` styles everything.
- `server.js` only wires services together. `server/` holds the SQLite schema (`database.js`), one router per resource (`routes/`), the `Recorder`, `FfmpegJob`, `Scheduler`, `PlaylistService` and `Logger` classes, and the Express setup (`app.js`). Classes receive their dependencies through the constructor.
- React and other frontend packages are dev dependencies; the runtime image installs only what `server/` imports.
- Local persistent data lives under `CONFIG_DIR`, `RECORDINGS_DIR`, and `LOG_DIR` (append-only `app.log`). Docker Compose maps host paths from `CONFIG_PATH`, `RECORDINGS_PATH`, and `LOG_PATH` to `/config`, `/recordings`, and `/log` inside the container.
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
CONFIG_DIR=./config RECORDINGS_DIR=./recordings LOG_DIR=./log BIND_HOST=127.0.0.1 npm run dev:server
npm run dev
```

`npm start` runs `prestart` (a production build) and then serves the app on port 3000. The Docker image installs FFmpeg in its runtime stage.

## Repository conventions and constraints

- Use the built-in `node:test` runner and Node’s `node:sqlite`; the integration test starts an isolated server with temporary config and recordings directories.
- The UI renders API-provided text through JSX, which escapes it; do not use `dangerouslySetInnerHTML`. Keep API routes under `/api` and return JSON errors using the existing `{ error }` shape.
- The active-recording count includes only rows whose status is `recording`; `stopping`, `completed`, and `failed` are not active.
- Serve recording downloads by recording ID and constrain resolved file paths to the configured recordings directory.
- Preserve FFmpeg stream-copy behavior and MKV output. Recordings are retained; there is no automatic cleanup.
- The app has no authentication. Keep exposure LAN-only: locally bind to a trusted interface, and configure Docker’s host-side bind with `HOST_IP` rather than exposing the container publicly.
- `PRODUCT.md`, `README.md`, and `requirements.md` hold the product purpose, deployment, and behavior constraints; keep them consistent when those facts change.
- Keep GitHub Pages content in `docs/`; the Pages site is documentation only, not the Node/FFmpeg recorder app.

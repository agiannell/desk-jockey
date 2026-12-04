# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `nvm use` — this project pins Node 24 (`.nvmrc`); the CI pipeline reads the same file.
- `yarn` — install dependencies. `.npmrc`/`.yarnrc` pin the public npm registry.
- `yarn dev` — run the Vite frontend dev server (port 3000).
- `yarn dev:server` — run the Express/Socket.io backend with `node --watch` (entry point `server/index.js`). `yarn start` runs it without watching. Both load `.env` via `--env-file-if-exists`.
- Both the frontend and backend need to be running simultaneously for the app to function locally.
- `yarn build` — production build of the frontend with Vite (outputs to `build/`, which the Express server serves statically in production).
- `yarn test` — run the Vitest suite once (jsdom + Testing Library); pass a pattern to target one file, e.g. `yarn test App`.
- `yarn lint` — ESLint flat config (`eslint.config.mjs`) over `src/` and `server/`.

## Architecture

This is a single repo containing both halves of the app — a Vite + React frontend (`index.html`, `src/`) and an Express + Socket.io backend (`server/`) — plus raw SQL query files (`db/`).

**Dev vs. production topology.** In dev, the Vite dev server (3000) proxies `/api`, `/login`, `/callback`, `/pizza` and `/socket.io` (WebSocket) to the Express server (4004) via `server.proxy` in `vite.config.mjs`. In production, Express serves the built frontend directly (`express.static` on `build/`), so frontend and backend share one origin. This is why relative API calls (`axios.get('/api/...')`, `/pizza`) work everywhere, while things that require a real page navigation or a value baked in at build time (the Spotify login link, the OAuth redirect target, the Socket.io connection URL) go through `VITE_BASE_URL` / `CALLBACK_BASE_URL` env vars instead — these must be set correctly for the environment the frontend is built/served in. The server reads `VITE_BASE_URL` too (Spotify redirect URI).

**Spotify Web API calls** from the browser go through the small fetch helper in `src/spotify/spotifyApi.js`; playback itself uses `react-spotify-web-playback`.

**Database access via massive.js — no ORM/model layer.** SQL lives entirely in `.sql` files under `db/<schema>/<name>.sql` (e.g. `db/rooms/get_public_rooms.sql`, `db/users/check_user.sql`). `massive` reads this directory tree at boot and auto-generates `db.<schema>.<name>()` methods from it — there's no query builder or model code to look for; to change a query, edit the `.sql` file directly. The connected instance is attached once via `app.set('db', db)` in `server/index.js` and retrieved per-request in controllers as `req.app.get('db')`.

**Auth is two separate concerns.** (1) Spotify OAuth (Authorization Code flow, handled in `spotifyController.js`): `/login` redirects to Spotify's authorize endpoint, `/callback` exchanges the code for an access token that's stored server-side in the Express session (`req.session.token`) — not persisted to the DB. The frontend calls `/pizza` on load to pull that token out of the session into Redux. (2) App-level user identity (`userController.js`, `users` table): a separate profile record (display name, email, profile pic) looked up/created via `/api/check-user` and `/api/user`, independent of the Spotify token.

**Real-time state is in-memory, not persisted.** `socketController.js` tracks room membership and each room's playback queue in plain JS arrays scoped to the server process — this resets on every server restart and isn't backed by the DB. Socket.io events (`join-room`, `queue`, `message`, `request`/`sync` for playback sync) are all keyed by `roomId`.

**Frontend state.** Redux (`src/ducks/`) is intentionally minimal — a single `userReducer` holding the Spotify access token, the app user, and the "local user" profile. Everything else is component-local `useState`.

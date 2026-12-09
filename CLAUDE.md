# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `nvm use` — this project pins Node 24 (`.nvmrc`); the CI pipeline reads the same file.
- `yarn` — install dependencies. `.npmrc`/`.yarnrc` pin the public npm registry.
- `yarn dev` — run the Vite frontend dev server (port 3000).
- `yarn dev:server` — run the Express backend with `node --watch` (entry point `server/local.js`), including the
  room WebSockets on `/ws`. `yarn start` runs it without watching. Both load `.env` via `--env-file-if-exists`.
- Both the frontend and backend need to be running simultaneously for the app to function locally.
- `yarn build` — production build of the frontend with Vite (outputs to `build/`).
- `yarn test` — run the Vitest suite once (jsdom + Testing Library for `src/`; `server/**/*.test.js` and
  `infra/test/` opt into the Node environment with a `@vitest-environment` comment). The infra test bundles the
  Lambdas with esbuild. Pass a pattern to target one file, e.g. `yarn test rooms`.
- `yarn typecheck` — `tsc` over the CDK app. `yarn cdk <command>` runs the CDK CLI in `infra/`.
- `yarn lint` — ESLint flat config (`eslint.config.mjs`).

## Architecture

One repo with a Vite + React frontend (`index.html`, `src/`), an Express backend (`server/`), raw SQL (`db/`) and
the CDK app that hosts it (`infra/`, see README "Hosting").

**Topology.** The browser only ever talks to its own origin. Locally, the Vite dev server (3000) proxies `/api`,
`/login`, `/callback`, `/pizza` and `/ws` (WebSocket) to `server/local.js` (4004). In AWS, CloudFront serves the
frontend from S3 and routes the same paths to an Express Lambda (`server/lambda.js`, via `serverless-http`) and an
API Gateway WebSocket API (`server/wsLambda.js`). `server/app.js` builds the Express app from
`createApp({ db, config, secureCookies })`; controllers read `req.app.get('db')` and `req.app.get('config')`.

**Spotify OAuth** (`spotifyController.js`): `/login` redirects to Spotify, `/callback` exchanges the code for an
access token stored in the session (`req.session.token`), and the frontend calls `/pizza` to read it into Redux.
The redirect URI is built from the request's host (`req.protocol`/`req.host`, from `X-Forwarded-*` behind
CloudFront, which a CloudFront Function sets), so it must be registered in the Spotify dashboard for each host.
App-level identity (`users` table) is separate: `/api/check-user` and `/api/user`.

**Room pictures** upload straight from the browser to the stack's private bucket with a presigned PUT
(`/api/signs3`), under `uploads/`; CloudFront serves that prefix at `/uploads/*`, so `room_pic` stores a
relative `/uploads/<file>` path. Locally, Vite proxies `/uploads` to the deployed site.

**Sessions** are signed cookies (`cookie-session`), not server memory, because Lambda instances share nothing.

**Database.** Aurora DSQL in AWS, any Postgres locally. `server/db.js` loads every `db/<folder>/<name>.sql`
(except `migrations/`) as `db.<folder>.<name>(...params)`, resolving to the last statement's rows; a file with
several statements runs in one transaction. Schema is `db/migrations/NNNN_name.sql`, one idempotent statement per
file and no foreign keys (DSQL supports neither multi-statement DDL transactions nor FKs), applied on deploy by
`server/migrationLambda.js`. Without FKs, deletes clean up dependent rows themselves (see `delete_room.sql`).
DSQL uses optimistic concurrency, so `withRetry` reruns a conflicting query; every query file must be safe to
repeat.

**Rooms (realtime).** `server/realtime/rooms.js` holds the logic as plain functions over a store and a `send`:
`join-room`, `message`, `queue`, `request`/`sync` (playback sync: the server asks the room's longest-connected
listener for its state) and disconnect. In AWS the store is DynamoDB (`dynamoStore.js`, items expire after a day)
and `send` is API Gateway's `postToConnection`; locally both are in memory (`memoryStore.js`, `ws` in
`local.js`). Clients send `{ action, payload }` and receive `{ event, payload }`. `src/realtime.js` is the
browser client (`emit`/`on`/`off`, reconnects, fires `connect` on each connection so `Room` rejoins).

**Frontend state.** Redux (`src/ducks/`) is intentionally minimal — a single `userReducer` holding the Spotify
access token, the app user, and the "local user" profile. Everything else is component-local `useState`.
Spotify Web API calls from the browser go through `src/spotify/spotifyApi.js`; playback uses
`react-spotify-web-playback`.

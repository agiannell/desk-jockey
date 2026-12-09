# Desk Jockey Music Listening App

## Technologies

This app was built using React, JavaScript, Express, PostgreSQL (Aurora DSQL in AWS), and Sass.

## Integrations

This app integrates with the Spotify API. Rooms (chat, the shared queue and playback sync) run over WebSockets.

## Getting Started

- Clone the repo from github.
- Run `nvm use` to ensure that you're running node.js 24.
- Run `yarn` to install dependencies.
- Run `yarn dev` to run the React frontend (Vite, port 3000).
- Run `yarn dev:server` to run the server with `node --watch` (loads `.env` if present). It also serves the
  room WebSockets on `/ws`, which the Vite dev server proxies.
- `yarn lint`, `yarn test` and `yarn build` lint, test and build the frontend.

Local env vars: `SERVER_PORT`, `SESSION_SECRET`, `S3_BUCKET`, `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`,
`EMAIL_USERNAME`, `EMAIL_PASSWORD`, and either `CONNECTION_STRING` (any Postgres) or `DSQL_ENDPOINT` (IAM auth
from your AWS profile). The Spotify app must list `http://127.0.0.1:3000/callback` as a redirect URI.

## Hosting

AWS, defined with CDK in `infra/` (stack `DeskJockeyStack`, us-west-2), deployed by GitHub Actions on every
push to `main` once the tests pass.

- CloudFront serves the built frontend from S3, and routes `/api/*`, `/login`, `/callback` and `/pizza` to an
  Express Lambda behind an HTTP API, and `/ws` to an API Gateway WebSocket API.
- Data lives in Aurora DSQL. `db/migrations` are applied on deploy by a migration Lambda.
- Room members and queues live in a DynamoDB table and expire after a day.
- Room pictures go to the stack's private uploads bucket (stack output `UploadsBucketName`; use it as
  `S3_BUCKET` locally) through presigned PUTs, and CloudFront serves them at `/uploads/*`. Locally, Vite proxies
  `/uploads` to the deployed site.
- The Spotify and Gmail credentials are in the Secrets Manager secret `desk-jockey/app` (keys `spotifyClientId`,
  `spotifyClientSecret`, `emailUsername`, `emailPassword`), made by hand. The stack generates the session key.
- Spotify redirects to `https://<site>/callback`, built from the host the browser used, so every host the app
  is served from must be registered in the Spotify dashboard.

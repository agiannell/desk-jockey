const path = require('node:path');
const serverless = require('serverless-http');
const { SecretsManagerClient, GetSecretValueCommand } = require('@aws-sdk/client-secrets-manager');
const { createApp } = require('./app');
const { createDb, createPool } = require('./db');

const secrets = new SecretsManagerClient({});

async function readSecret(secretId) {
  const { SecretString } = await secrets.send(new GetSecretValueCommand({ SecretId: secretId }));
  return JSON.parse(SecretString);
}

// The SQL files are copied next to the bundle as db/ (see infra/lib/desk-jockey-stack.ts).
async function createHandler() {
  const [{ sessionSecret }, app] = await Promise.all([
    readSecret(process.env.SESSION_SECRET_ARN),
    readSecret(process.env.APP_SECRET_ID),
  ]);
  const config = {
    sessionSecret,
    uploadsBucket: process.env.UPLOADS_BUCKET,
    spotify: { clientId: app.spotifyClientId, clientSecret: app.spotifyClientSecret },
    email: { username: app.emailUsername, password: app.emailPassword },
  };

  const db = createDb({ pool: createPool(process.env), queriesDir: path.join(__dirname, 'db') });
  return serverless(createApp({ db, config, secureCookies: true }));
}

let handlerPromise;

exports.handler = async (event, context) => {
  // Built once per instance. A failed start isn't cached, so the next request retries it.
  handlerPromise ??= createHandler().catch(err => {
    handlerPromise = undefined;
    throw err;
  });
  const handler = await handlerPromise;
  return handler(event, context);
};

const { randomUUID } = require('node:crypto');
const path = require('node:path');
const express = require('express');
const { WebSocket, WebSocketServer } = require('ws');
const { createApp } = require('./app');
const { createDb, createPool } = require('./db');
const { createRooms } = require('./realtime/rooms');
const { createMemoryStore } = require('./realtime/memoryStore');

// Local development only. In AWS, server/lambda.js runs the app, server/wsLambda.js
// runs the rooms behind API Gateway, and CloudFront serves the built frontend.
const { env } = process;
const config = {
  sessionSecret: env.SESSION_SECRET,
  uploadsBucket: env.S3_BUCKET,
  spotify: { clientId: env.SPOTIFY_CLIENT_ID, clientSecret: env.SPOTIFY_CLIENT_SECRET },
  email: { username: env.EMAIL_USERNAME, password: env.EMAIL_PASSWORD },
};
const db = createDb({ pool: createPool(env), queriesDir: path.join(__dirname, '../db') });
const app = createApp({ db, config, secureCookies: false });

app.use(express.static(path.join(__dirname, '../build')));

const server = app.listen(env.SERVER_PORT, err => {
  if (err) {
    throw err;
  }
  console.log(`Listening on Port: ${env.SERVER_PORT}`);
});

const sockets = new Map();
const rooms = createRooms({
  store: createMemoryStore(),
  send: async (connectionId, message) => {
    const socket = sockets.get(connectionId);
    if (socket?.readyState !== WebSocket.OPEN) {
      return false;
    }
    socket.send(JSON.stringify(message));
    return true;
  },
});

new WebSocketServer({ server, path: '/ws' }).on('connection', socket => {
  const connectionId = randomUUID();
  sockets.set(connectionId, socket);

  socket.on('message', raw => {
    Promise.resolve()
      .then(() => rooms.handleMessage(connectionId, JSON.parse(raw)))
      .catch(err => console.error(err));
  });
  socket.on('close', () => {
    sockets.delete(connectionId);
    rooms.disconnect(connectionId).catch(err => console.error(err));
  });
});

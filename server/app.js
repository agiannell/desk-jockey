const express = require('express');
const cookieSession = require('cookie-session');
const userCtrl = require('./controllers/userController');
const roomCtrl = require('./controllers/roomController');
const spotifyCtrl = require('./controllers/spotifyController');
const emailCtrl = require('./controllers/emailController');

const ONE_YEAR_MS = 1000 * 60 * 60 * 24 * 365;

// config: { sessionSecret, uploadsBucket, spotify: { clientId, clientSecret },
// email: { username, password } }. The session lives in a signed cookie rather than
// server memory, because each Lambda invocation may run in a different instance.
function createApp({ db, config, secureCookies }) {
  const app = express();

  app.set('db', db);
  app.set('config', config);
  // Behind CloudFront and API Gateway: req.protocol and req.host come from the
  // X-Forwarded-* headers, which build the Spotify redirect URI.
  app.set('trust proxy', true);

  app.use(express.json());
  app.use(cookieSession({
    name: 'session',
    secret: config.sessionSecret,
    maxAge: ONE_YEAR_MS,
    httpOnly: true,
    secure: secureCookies,
    sameSite: 'lax',
  }));

  app.get('/api/signs3', userCtrl.getSignedUpload);

  // Spotify
  app.get('/login', spotifyCtrl.spotifyLogin);
  app.get('/callback', spotifyCtrl.spotifyCallback);
  app.get('/pizza', spotifyCtrl.pizza);

  // Users
  app.get('/api/check-user/:email', userCtrl.checkUser);
  app.post('/api/user', userCtrl.createUser);
  app.get('/api/logout', userCtrl.logout);
  app.get('/api/user', userCtrl.getUser);
  app.patch('/api/user/:user_id/profile-pic', userCtrl.updateProfilePic);

  // Rooms
  app.get('/api/rooms', roomCtrl.getPublicRooms);
  app.get('/api/privaterooms', roomCtrl.getPrivateRooms);
  app.get('/api/myrooms/:user_id', roomCtrl.getMyRooms);
  app.get('/api/room/:room_id', roomCtrl.getRoomInfo);
  app.post('/api/joinroom', roomCtrl.joinRoom);
  app.post('/api/room', roomCtrl.newRoom);
  app.delete('/api/room/:room_id', roomCtrl.delete);

  // Email
  app.post('/api/email', emailCtrl.sendEmail);
  app.post('/api/invite', emailCtrl.sendInvite);

  return app;
}

module.exports = { createApp };

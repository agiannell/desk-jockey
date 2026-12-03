const path = require("node:path");
const express = require("express");
const massive = require("massive");
const session = require("express-session");
const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const userCtrl = require("./controllers/userController");
const roomCtrl = require("./controllers/roomController");
const spotifyCtrl = require("./controllers/spotifyController");
const emailCtrl = require("./controllers/emailController");
const socketCtrl = require("./controllers/socketController");
const config = require("./config");
const app = express();

const s3 = new S3Client({
  region: "us-west-1",
  credentials: {
    accessKeyId: config.aws.accessKeyId,
    secretAccessKey: config.aws.secretAccessKey,
  },
  requestChecksumCalculation: "WHEN_REQUIRED",
});

app.use(express.static(path.join(__dirname, "../build")))
app.use(express.json());
app.use(
  session({
    resave: false,
    saveUninitialized: true,
    secret: config.sessionSecret,
    cookie: { maxAge: 1000 * 60 * 60 * 24 * 365 },
  })
);

massive({
  connectionString: config.connectionString,
  ssl: { rejectUnauthorized: false },
  idleTimeoutMillis: 0,
}).then((db) => {
  app.set("db", db);
  console.log("DB is Connected");
  const io = require("socket.io")(
    app.listen(config.port, () =>
      console.log(`Listening on Port: ${config.port}`)
    ),
    { cors: { origin: true } }
  );
  app.set("io", io);

  io.on("connection", (socket) => {
    console.log(`Socket ${socket.id} connected`);
    socket.on("disconnect", () => {
      console.log(`Socket ${socket.id} disconnected`);
      socketCtrl.removeUser({ socketId: socket.id })
    });
    socket.on("message", ({ socketUserId, username, message, roomId }) => {
      io.in(roomId).emit("message", { socketUserId, username, message })
    });

    socket.on("join-room", ({ roomId, username, accessToken }) => {
      socket.join(roomId);
      console.log('socket rooms', socket.rooms);
      socketCtrl.addUser({ socketId: socket.id, roomId, username, accessToken })
      const roomUsers = socketCtrl.getRoomUsers(roomId)
      const roomQueue = socketCtrl.getRoomQueue(roomId);
      io.in(roomId).emit("user-joined", { username, roomUsers, roomQueue });
    });

    socket.on('queue', ({ trUri, trId, trName, artist, trImg, username, roomId, queue }) => {
      const track = socketCtrl.addToQueue({ trUri, trId, trName, artist, trImg, username, roomId });
      const roomQueue = socketCtrl.getRoomQueue(roomId);
      io.in(roomId).emit('queue', {track, roomQueue, queue})
    })

    socket.on('request', ({ receiver, sender }) => {

      io.to(receiver).emit('request', sender)
    })

    socket.on('sync', ({ data, sender }) => {

      io.to(sender).emit('sync', data)
    })

  });
});

app.get("/api/signs3", async (req, res) => {
  const fileName = req.query["file-name"],
    fileType = req.query["file-type"],
    putObject = new PutObjectCommand({
      Bucket: config.aws.bucket,
      Key: fileName,
      ContentType: fileType,
      ACL: "public-read",
    });

  const signedRequest = await getSignedUrl(s3, putObject, { expiresIn: 60 });

  res.send({
    signedRequest,
    url: `https://${config.aws.bucket}.s3-us-west-1.amazonaws.com/${fileName}`,
  });
});

//Spotify Endpoints
app.get("/login", spotifyCtrl.spotifyLogin);
app.get("/callback", spotifyCtrl.spotifyCallback);
app.get("/pizza", spotifyCtrl.pizza);

// User Endpoints
app.get("/api/check-user/:email", userCtrl.checkUser);
app.post("/api/user", userCtrl.createUser);
app.get("/api/logout", userCtrl.logout);
app.get("/api/user", userCtrl.getUser);
app.patch("/api/user/:user_id/profile-pic", userCtrl.updateProfilePic);

// Room Endpoints
app.get('/api/rooms', roomCtrl.getPublicRooms);
app.get('/api/privaterooms', roomCtrl.getPrivateRooms);
app.get('/api/myrooms/:user_id', roomCtrl.getMyRooms);
app.get('/api/room/:room_id', roomCtrl.getRoomInfo);
app.post('/api/joinroom', roomCtrl.joinRoom);
app.post('/api/room', roomCtrl.newRoom);
app.delete('/api/room/:room_id', roomCtrl.delete);

//Email endpoint
app.post("/api/email", emailCtrl.sendEmail);
app.post('/api/invite', emailCtrl.sendInvite);

module.exports = {
  getPublicRooms: async (req, res) => {
    const db = req.app.get('db');

    res.status(200).send(await db.rooms.get_public_rooms());
  },

  getPrivateRooms: async (req, res) => {
    const db = req.app.get('db');

    res.status(200).send(await db.rooms.get_private_rooms());
  },

  getMyRooms: async (req, res) => {
    const db = req.app.get('db');
    const { user_id } = req.params;

    res.status(200).send(await db.rooms.get_my_rooms(user_id));
  },

  joinRoom: async (req, res) => {
    const db = req.app.get('db');
    const { room_id } = req.body;
    const { user_id } = req.session.user;

    const [existingRelationship] = await db.rooms.check_my_room(room_id, user_id);

    if (!existingRelationship) {
      await db.rooms.add_to_my_rooms(room_id, user_id);
    }

    res.sendStatus(200);
  },

  newRoom: async (req, res) => {
    const db = req.app.get('db');
    const { roomName, password, imgUrl, isPrivate, isCollaborative, genre, createdBy } = req.body;

    const [newRoom] = await db.rooms.add_room(roomName, password, imgUrl, isPrivate, isCollaborative, genre, createdBy);

    res.status(201).send(newRoom);
  },

  getRoomInfo: async (req, res) => {
    const { room_id } = req.params;
    const db = req.app.get('db');

    const [room] = await db.rooms.get_room_info(room_id);

    res.status(200).send(room);
  },

  delete: async (req, res) => {
    const db = req.app.get('db');
    const { room_id } = req.params;

    await db.rooms.delete_room(room_id);
    res.sendStatus(200);
  },
};

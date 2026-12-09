// Room membership, play queues, chat and playback sync over WebSocket connections.
// The store and send are passed in, so the same logic runs on DynamoDB and API
// Gateway in AWS (wsLambda.js) and in memory locally (local.js).
//
// store: addMember, getConnection, listMembers, removeConnection, addTrack, listQueue
// send(connectionId, message): resolves false when the connection is gone.

// A new listener syncs to whoever has been in the room longest.
function pickSyncSource(members, requesterId) {
  return members
    .filter(member => member.connectionId !== requesterId)
    .sort((a, b) => a.joinedAt - b.joinedAt)[0];
}

function createRooms({ store, send, now = Date.now }) {
  async function sendTo(connectionId, event, payload) {
    const delivered = await send(connectionId, { event, payload });
    if (!delivered) {
      await store.removeConnection(connectionId);
    }
  }

  async function broadcast(roomId, event, payload) {
    const members = await store.listMembers(roomId);
    await Promise.all(members.map(member => sendTo(member.connectionId, event, payload)));
  }

  // Every action but join-room acts on the room the connection joined, never on a
  // room id the client sends.
  async function roomOf(connectionId) {
    const connection = await store.getConnection(connectionId);
    if (!connection) {
      throw new Error(`Connection ${connectionId} has not joined a room`);
    }
    return connection.roomId;
  }

  const actions = {
    'join-room': async (connectionId, { roomId, username }) => {
      // The client joins again whenever its user loads, so keep the first join time.
      const existing = await store.getConnection(connectionId);
      if (existing?.roomId !== roomId) {
        if (existing) {
          await store.removeConnection(connectionId);
        }
        await store.addMember({ roomId, connectionId, username, joinedAt: now() });
      }

      const [members, roomQueue] = await Promise.all([store.listMembers(roomId), store.listQueue(roomId)]);
      const roomUsers = members.map(member => ({ username: member.username }));
      await broadcast(roomId, 'user-joined', { username, roomUsers, roomQueue });
    },

    message: async (connectionId, { socketUserId, username, message }) => {
      await broadcast(await roomOf(connectionId), 'message', { socketUserId, username, message });
    },

    queue: async (connectionId, { trUri, trId, trName, artist, trImg, username }) => {
      const roomId = await roomOf(connectionId);
      const track = { trUri, trId, trName, artist, trImg, username };

      await store.addTrack(roomId, track, now());
      await broadcast(roomId, 'queue', { track, roomQueue: await store.listQueue(roomId) });
    },

    // Asks the sync source for its playback state on behalf of the requester.
    request: async connectionId => {
      const source = pickSyncSource(await store.listMembers(await roomOf(connectionId)), connectionId);
      if (source) {
        await sendTo(source.connectionId, 'request', { sender: connectionId });
      }
    },

    sync: async (_connectionId, { data, sender }) => {
      await sendTo(sender, 'sync', data);
    },
  };

  return {
    async handleMessage(connectionId, { action, payload = {} }) {
      const run = actions[action];
      if (!run) {
        throw new Error(`Unknown action "${action}"`);
      }
      await run(connectionId, payload);
    },

    disconnect: connectionId => store.removeConnection(connectionId),
  };
}

module.exports = { createRooms, pickSyncSource };

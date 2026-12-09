// The local-development store: the same interface as dynamoStore.js, in memory.
function createMemoryStore() {
  const connections = new Map();
  const queues = new Map();

  return {
    async addMember({ roomId, connectionId, username, joinedAt }) {
      connections.set(connectionId, { roomId, connectionId, username, joinedAt });
    },
    async getConnection(connectionId) {
      return connections.get(connectionId);
    },
    async listMembers(roomId) {
      return [...connections.values()].filter(connection => connection.roomId === roomId);
    },
    async removeConnection(connectionId) {
      connections.delete(connectionId);
    },
    async addTrack(roomId, track) {
      queues.set(roomId, [...(queues.get(roomId) ?? []), track]);
    },
    async listQueue(roomId) {
      return queues.get(roomId) ?? [];
    },
  };
}

module.exports = { createMemoryStore };

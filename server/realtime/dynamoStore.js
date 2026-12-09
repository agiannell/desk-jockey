const { randomUUID } = require('node:crypto');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
} = require('@aws-sdk/lib-dynamodb');

// One table, keyed pk/sk:
//   ROOM#<roomId>       CONN#<connectionId>   a member of the room
//   ROOM#<roomId>       QUEUE#<time>#<uuid>   a track in the room's queue, in order
//   CONN#<connectionId> META                  which room a connection joined
// Everything expires a day after it's written. DynamoDB deletes expired items
// lazily, so reads skip them too.

const ONE_DAY_S = 60 * 60 * 24;

function createDynamoStore({ tableName, client = DynamoDBDocumentClient.from(new DynamoDBClient({})) }) {
  const nowS = () => Math.floor(Date.now() / 1000);
  const expiresAt = () => nowS() + ONE_DAY_S;

  async function queryRoom(roomId, skPrefix) {
    const { Items = [] } = await client.send(new QueryCommand({
      TableName: tableName,
      KeyConditionExpression: 'pk = :pk and begins_with(sk, :prefix)',
      ExpressionAttributeValues: { ':pk': `ROOM#${roomId}`, ':prefix': skPrefix },
    }));
    return Items.filter(item => item.expiresAt > nowS());
  }

  return {
    async addMember({ roomId, connectionId, username, joinedAt }) {
      await client.send(new TransactWriteCommand({
        TransactItems: [
          { Put: { TableName: tableName, Item: {
            pk: `ROOM#${roomId}`, sk: `CONN#${connectionId}`, connectionId, username, joinedAt, expiresAt: expiresAt(),
          } } },
          { Put: { TableName: tableName, Item: {
            pk: `CONN#${connectionId}`, sk: 'META', roomId, username, expiresAt: expiresAt(),
          } } },
        ],
      }));
    },

    async getConnection(connectionId) {
      const { Item } = await client.send(new GetCommand({
        TableName: tableName,
        Key: { pk: `CONN#${connectionId}`, sk: 'META' },
      }));
      return Item && Item.expiresAt > nowS() ? { roomId: Item.roomId, username: Item.username } : undefined;
    },

    async listMembers(roomId) {
      const items = await queryRoom(roomId, 'CONN#');
      return items.map(({ connectionId, username, joinedAt }) => ({ connectionId, username, joinedAt }));
    },

    async removeConnection(connectionId) {
      const { Item } = await client.send(new GetCommand({
        TableName: tableName,
        Key: { pk: `CONN#${connectionId}`, sk: 'META' },
      }));
      if (!Item) {
        return;
      }
      await client.send(new TransactWriteCommand({
        TransactItems: [
          { Delete: { TableName: tableName, Key: { pk: `ROOM#${Item.roomId}`, sk: `CONN#${connectionId}` } } },
          { Delete: { TableName: tableName, Key: { pk: `CONN#${connectionId}`, sk: 'META' } } },
        ],
      }));
    },

    async addTrack(roomId, track, addedAt) {
      // Zero-padded so the sort key orders tracks by time.
      const sk = `QUEUE#${String(addedAt).padStart(15, '0')}#${randomUUID()}`;
      await client.send(new PutCommand({
        TableName: tableName,
        Item: { pk: `ROOM#${roomId}`, sk, track, expiresAt: expiresAt() },
      }));
    },

    async listQueue(roomId) {
      return (await queryRoom(roomId, 'QUEUE#')).map(item => item.track);
    },
  };
}

module.exports = { createDynamoStore };

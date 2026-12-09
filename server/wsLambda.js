const {
  ApiGatewayManagementApiClient,
  GoneException,
  PostToConnectionCommand,
} = require('@aws-sdk/client-apigatewaymanagementapi');
const { createRooms } = require('./realtime/rooms');
const { createDynamoStore } = require('./realtime/dynamoStore');

// The API Gateway WebSocket API's $connect, $disconnect and $default routes.
// Clients send { action, payload }; the server sends { event, payload }.

const gateway = new ApiGatewayManagementApiClient({ endpoint: process.env.CALLBACK_URL });

async function send(connectionId, message) {
  try {
    await gateway.send(new PostToConnectionCommand({ ConnectionId: connectionId, Data: JSON.stringify(message) }));
    return true;
  } catch (err) {
    if (err instanceof GoneException) {
      return false;
    }
    throw err;
  }
}

const rooms = createRooms({ store: createDynamoStore({ tableName: process.env.TABLE_NAME }), send });

exports.handler = async event => {
  const { routeKey, connectionId } = event.requestContext;

  if (routeKey === '$connect') {
    return { statusCode: 200 };
  }
  if (routeKey === '$disconnect') {
    await rooms.disconnect(connectionId);
    return { statusCode: 200 };
  }

  try {
    await rooms.handleMessage(connectionId, JSON.parse(event.body));
    return { statusCode: 200 };
  } catch (err) {
    console.error(`Could not handle a message from ${connectionId}:`, err);
    return { statusCode: 400 };
  }
};

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createRooms, pickSyncSource } from './rooms';
import { createMemoryStore } from './memoryStore';

function setup({ goneConnections = [] } = {}) {
  const store = createMemoryStore();
  const sent = [];
  let clock = 1000;
  const rooms = createRooms({
    store,
    send: async (connectionId, message) => {
      if (goneConnections.includes(connectionId)) {
        return false;
      }
      sent.push({ to: connectionId, ...message });
      return true;
    },
    now: () => clock++,
  });
  const sentTo = (connectionId, event) => sent.filter(message => message.to === connectionId && message.event === event);
  return { rooms, store, sent, sentTo };
}

const join = (rooms, connectionId, roomId, username) =>
  rooms.handleMessage(connectionId, { action: 'join-room', payload: { roomId, username } });

describe('join-room', () => {
  it('tells everyone in the room who joined, with the room\'s queue', async () => {
    const { rooms, sentTo } = setup();
    await join(rooms, 'a', 'room-1', 'ana');

    await join(rooms, 'b', 'room-1', 'ben');

    expect(sentTo('a', 'user-joined').at(-1).payload).toEqual({
      username: 'ben',
      roomUsers: [{ username: 'ana' }, { username: 'ben' }],
      roomQueue: [],
    });
  });

  it('keeps the first join time when a connection joins the same room again', async () => {
    const { rooms, store } = setup();
    await join(rooms, 'a', 'room-1', 'ana');
    const [{ joinedAt }] = await store.listMembers('room-1');

    await join(rooms, 'a', 'room-1', 'ana');

    expect(await store.listMembers('room-1')).toEqual([expect.objectContaining({ connectionId: 'a', joinedAt })]);
  });
});

describe('message and queue', () => {
  it('only reach the room the sender joined', async () => {
    const { rooms, sentTo } = setup();
    await join(rooms, 'a', 'room-1', 'ana');
    await join(rooms, 'z', 'room-2', 'zoe');

    await rooms.handleMessage('a', { action: 'message', payload: { socketUserId: 'u1', username: 'ana', message: 'hi' } });

    expect(sentTo('a', 'message')).toHaveLength(1);
    expect(sentTo('z', 'message')).toHaveLength(0);
  });

  it('adds tracks to the room\'s queue in order', async () => {
    const { rooms, sentTo } = setup();
    await join(rooms, 'a', 'room-1', 'ana');

    await rooms.handleMessage('a', { action: 'queue', payload: { trId: 't1', username: 'ana' } });
    await rooms.handleMessage('a', { action: 'queue', payload: { trId: 't2', username: 'ana' } });

    const { roomQueue } = sentTo('a', 'queue').at(-1).payload;
    expect(roomQueue.map(track => track.trId)).toEqual(['t1', 't2']);
  });

  it('refuses a connection that never joined a room', async () => {
    const { rooms } = setup();

    await expect(rooms.handleMessage('x', { action: 'message', payload: {} })).rejects.toThrow('has not joined');
  });
});

describe('request and sync', () => {
  it('asks the longest-connected other listener, and sends its answer back to the requester', async () => {
    const { rooms, sentTo } = setup();
    await join(rooms, 'a', 'room-1', 'ana');
    await join(rooms, 'b', 'room-1', 'ben');
    await join(rooms, 'c', 'room-1', 'cy');

    await rooms.handleMessage('c', { action: 'request' });
    expect(sentTo('a', 'request')).toEqual([expect.objectContaining({ payload: { sender: 'c' } })]);

    await rooms.handleMessage('a', { action: 'sync', payload: { data: { progress_ms: 42 }, sender: 'c' } });
    expect(sentTo('c', 'sync')).toEqual([expect.objectContaining({ payload: { progress_ms: 42 } })]);
  });
});

describe('pickSyncSource', () => {
  it('skips the requester even when it joined first', () => {
    const members = [
      { connectionId: 'a', joinedAt: 1 },
      { connectionId: 'b', joinedAt: 3 },
      { connectionId: 'c', joinedAt: 2 },
    ];

    expect(pickSyncSource(members, 'a').connectionId).toBe('c');
  });

  it('finds no one in a room of one', () => {
    expect(pickSyncSource([{ connectionId: 'a', joinedAt: 1 }], 'a')).toBeUndefined();
  });
});

describe('closed connections', () => {
  it('are removed from the room when a send finds them gone', async () => {
    const { rooms, store } = setup({ goneConnections: ['b'] });
    await join(rooms, 'a', 'room-1', 'ana');
    await join(rooms, 'b', 'room-1', 'ben');

    await rooms.handleMessage('a', { action: 'message', payload: { message: 'hi' } });

    expect((await store.listMembers('room-1')).map(member => member.connectionId)).toEqual(['a']);
  });

  it('leave the room on disconnect', async () => {
    const { rooms, store } = setup();
    await join(rooms, 'a', 'room-1', 'ana');

    await rooms.disconnect('a');

    expect(await store.listMembers('room-1')).toEqual([]);
  });
});

it('rejects an unknown action', async () => {
  const { rooms } = setup();

  await expect(rooms.handleMessage('a', { action: 'dance' })).rejects.toThrow('Unknown action "dance"');
});

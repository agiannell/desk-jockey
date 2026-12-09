// @vitest-environment node
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createDb, parametersFor, splitStatements, withRetry } from './db';

const QUERIES_DIR = path.join(__dirname, '..', 'db');

function fakePool() {
  const client = {
    query: vi.fn(async () => ({ rows: [] })),
    release: vi.fn(),
  };
  return {
    client,
    query: vi.fn(async () => ({ rows: [{ id: 1 }] })),
    connect: vi.fn(async () => client),
  };
}

describe('splitStatements', () => {
  it('ignores semicolons inside -- comments', () => {
    expect(splitStatements('select 1;\n-- and x = $2;\nselect 2;')).toEqual(['select 1', 'select 2']);
  });
});

describe('parametersFor', () => {
  it('passes each statement only the parameters up to the highest it names', () => {
    expect(parametersFor('select * from room where room_id = $1', ['r', 'u'])).toEqual(['r']);
  });
});

describe('createDb', () => {
  it('exposes every db/<folder>/<file>.sql as db.<folder>.<file>, and no migrations', () => {
    const db = createDb({ pool: fakePool(), queriesDir: QUERIES_DIR });

    expect(Object.keys(db).sort()).toEqual(['rooms', 'users']);
  });

  it('runs a single-statement file directly on the pool', async () => {
    const pool = fakePool();
    const db = createDb({ pool, queriesDir: QUERIES_DIR });

    expect(await db.users.check_user('a@example.com')).toEqual([{ id: 1 }]);
    expect(pool.query).toHaveBeenCalledWith(expect.stringContaining('from users'), ['a@example.com']);
  });

  it('deletes a room\'s memberships and chat with it, in one transaction', async () => {
    const pool = fakePool();
    const db = createDb({ pool, queriesDir: QUERIES_DIR });

    await db.rooms.delete_room('room-1');

    const statements = pool.client.query.mock.calls.map(([text]) => text.split(/\s+/).slice(0, 3).join(' '));
    expect(statements).toEqual([
      'begin',
      'delete from room_junction',
      'delete from chat',
      'delete from room',
      'commit',
    ]);
  });
});

describe('withRetry', () => {
  const noWait = async () => {};

  it('retries a DSQL concurrency conflict', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(Object.assign(new Error('conflict'), { code: '40001' }))
      .mockResolvedValueOnce('ok');

    await expect(withRetry(fn, { wait: noWait })).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('does not retry other errors', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('syntax error'));

    await expect(withRetry(fn, { wait: noWait })).rejects.toThrow('syntax error');
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

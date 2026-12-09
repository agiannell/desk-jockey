// @vitest-environment node
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { assertSingleStatement, loadMigrations } from './migrate';

const MIGRATIONS_DIR = path.join(__dirname, '..', 'db', 'migrations');

describe('migrations', () => {
  it('are each one statement, as DSQL requires', async () => {
    const migrations = await loadMigrations(MIGRATIONS_DIR);

    expect(migrations.length).toBeGreaterThan(0);
    migrations.forEach(assertSingleStatement);
  });

  it('never declare foreign keys, which DSQL does not support', async () => {
    for (const { version, sql } of await loadMigrations(MIGRATIONS_DIR)) {
      expect(sql, version).not.toMatch(/references/i);
    }
  });
});

describe('assertSingleStatement', () => {
  it('rejects a file with two statements', () => {
    expect(() => assertSingleStatement({ version: '0001_x', sql: 'select 1; select 2;' }))
      .toThrow('more than one statement');
  });
});

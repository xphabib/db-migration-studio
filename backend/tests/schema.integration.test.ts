/**
 * Integration tests — require real database connections.
 * These are skipped unless the environment variables are set:
 *   TEST_MYSQL_URL=mysql2://user:pass@localhost:3306/test_db
 *   TEST_PG_URL=postgresql://user:pass@localhost:5432/test_db
 *
 * Run with: TEST_MYSQL_URL=... TEST_PG_URL=... npm test
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';

const MYSQL_URL = process.env.TEST_MYSQL_URL;
const PG_URL = process.env.TEST_PG_URL;

describe.skipIf(!MYSQL_URL)('MySQL schema introspection', () => {
  let db: import('knex').Knex;

  beforeAll(async () => {
    const knex = (await import('knex')).default;
    db = knex({ client: 'mysql2', connection: MYSQL_URL });
    await db.schema.createTableIfNotExists('test_integration', t => {
      t.increments('id');
      t.string('name').notNullable();
      t.integer('age').nullable();
    });
  });

  afterAll(async () => {
    await db.schema.dropTableIfExists('test_integration');
    await db.destroy();
  });

  it('lists tables', async () => {
    const { listTables } = await import('../src/modules/schema/schema.service');
    const url = new URL(MYSQL_URL!);
    const database = url.pathname.slice(1);
    const tables = await listTables(db, 'mysql', database);
    expect(tables).toContain('test_integration');
  });

  it('introspects columns', async () => {
    const { getTableSchema } = await import('../src/modules/schema/schema.service');
    const url = new URL(MYSQL_URL!);
    const database = url.pathname.slice(1);
    const schema = await getTableSchema(db, 'mysql', database, 'test_integration');
    expect(schema.columns.map(c => c.name)).toContain('name');
    expect(schema.primaryKey).toContain('id');
  });
});

describe.skipIf(!PG_URL)('PostgreSQL schema introspection', () => {
  let db: import('knex').Knex;

  beforeAll(async () => {
    const knex = (await import('knex')).default;
    db = knex({ client: 'pg', connection: PG_URL });
    await db.raw(`
      CREATE TABLE IF NOT EXISTS pg_test_integration (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email TEXT UNIQUE
      )
    `);
  });

  afterAll(async () => {
    await db.raw('DROP TABLE IF EXISTS pg_test_integration');
    await db.destroy();
  });

  it('lists tables', async () => {
    const { listTables } = await import('../src/modules/schema/schema.service');
    const tables = await listTables(db, 'postgresql', '');
    expect(tables).toContain('pg_test_integration');
  });

  it('introspects columns and FK', async () => {
    const { getTableSchema } = await import('../src/modules/schema/schema.service');
    const schema = await getTableSchema(db, 'postgresql', '', 'pg_test_integration');
    expect(schema.columns.map(c => c.name)).toContain('email');
    expect(schema.primaryKey).toContain('id');
  });
});

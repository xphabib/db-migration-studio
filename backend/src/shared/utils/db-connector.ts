import knex, { type Knex } from 'knex';

interface ConnectionConfig {
  type: 'mysql' | 'postgresql';
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl: boolean;
}

const connectionCache = new Map<string, Knex>();

export function buildConnectionKey(cfg: ConnectionConfig): string {
  return `${cfg.type}:${cfg.host}:${cfg.port}:${cfg.database}:${cfg.username}`;
}

export function createDbConnection(cfg: ConnectionConfig): Knex {
  const client = cfg.type === 'mysql' ? 'mysql2' : 'pg';
  return knex({
    client,
    connection: {
      host: cfg.host,
      port: cfg.port,
      database: cfg.database,
      user: cfg.username,
      password: cfg.password,
      ssl: cfg.ssl ? { rejectUnauthorized: false } : undefined,
    },
    pool: { min: 0, max: 5, acquireTimeoutMillis: 5000 },
  });
}

export function getOrCreateConnection(id: string, cfg: ConnectionConfig): Knex {
  if (!connectionCache.has(id)) {
    connectionCache.set(id, createDbConnection(cfg));
  }
  return connectionCache.get(id)!;
}

export async function destroyConnection(id: string): Promise<void> {
  const conn = connectionCache.get(id);
  if (conn) {
    await conn.destroy();
    connectionCache.delete(id);
  }
}

export async function testConnection(cfg: ConnectionConfig, timeoutMs = 5000): Promise<void> {
  const db = createDbConnection(cfg);
  try {
    await Promise.race([
      db.raw('SELECT 1'),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Connection timeout')), timeoutMs)
      ),
    ]);
  } finally {
    await db.destroy();
  }
}

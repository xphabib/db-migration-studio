import { appDb } from '../../db/app-db';
import { encrypt, decrypt } from '../../shared/utils/crypto';
import type { CreateConnectionDto, DbConnection, DbConnectionRow } from './connection.types';

function rowToConnection(row: DbConnectionRow): DbConnection {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    host: row.host,
    port: row.port,
    database: row.database,
    username: row.username,
    ssl: row.ssl,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function findAll(): Promise<DbConnection[]> {
  const rows = await appDb<DbConnectionRow>('connections').orderBy('created_at', 'desc');
  return rows.map(rowToConnection);
}

export async function findById(id: string): Promise<DbConnectionRow | null> {
  const row = await appDb<DbConnectionRow>('connections').where({ id }).first();
  return row ?? null;
}

export async function findByIdPublic(id: string): Promise<DbConnection | null> {
  const row = await findById(id);
  return row ? rowToConnection(row) : null;
}

export async function create(dto: CreateConnectionDto): Promise<DbConnection> {
  const { ciphertext, iv, tag } = encrypt(dto.password);
  const [row] = await appDb<DbConnectionRow>('connections')
    .insert({
      name: dto.name,
      type: dto.type,
      host: dto.host,
      port: dto.port,
      database: dto.database,
      username: dto.username,
      password_encrypted: ciphertext,
      password_iv: iv,
      password_tag: tag,
      ssl: dto.ssl,
      status: 'untested',
    })
    .returning('*');
  return rowToConnection(row);
}

export async function updateStatus(id: string, status: 'connected' | 'failed' | 'untested'): Promise<void> {
  await appDb('connections').where({ id }).update({ status, updated_at: new Date() });
}

export async function remove(id: string): Promise<boolean> {
  const count = await appDb('connections').where({ id }).delete();
  return count > 0;
}

export function decryptPassword(row: DbConnectionRow): string {
  return decrypt(row.password_encrypted, row.password_iv, row.password_tag);
}

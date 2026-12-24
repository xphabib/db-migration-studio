import * as repo from './connection.repository';
import { testConnection } from '../../shared/utils/db-connector';
import { AppError } from '../../shared/errors/AppError';
import type { CreateConnectionDto, DbConnection } from './connection.types';

export async function listConnections(): Promise<DbConnection[]> {
  return repo.findAll();
}

export async function getConnection(id: string): Promise<DbConnection> {
  const conn = await repo.findByIdPublic(id);
  if (!conn) throw AppError.notFound('Connection');
  return conn;
}

export async function createConnection(dto: CreateConnectionDto): Promise<DbConnection> {
  return repo.create(dto);
}

export async function deleteConnection(id: string): Promise<void> {
  const deleted = await repo.remove(id);
  if (!deleted) throw AppError.notFound('Connection');
}

export async function testConnectionById(id: string): Promise<{ success: boolean; message: string }> {
  const row = await repo.findById(id);
  if (!row) throw AppError.notFound('Connection');

  const password = repo.decryptPassword(row);

  try {
    await testConnection({
      type: row.type,
      host: row.host,
      port: row.port,
      database: row.database,
      username: row.username,
      password,
      ssl: row.ssl,
    });
    await repo.updateStatus(id, 'connected');
    return { success: true, message: 'Connection successful' };
  } catch (err) {
    await repo.updateStatus(id, 'failed');
    const message = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, message };
  }
}

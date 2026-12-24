import { Router } from 'express';
import { AppError } from '../../shared/errors/AppError';
import * as connectionRepo from '../connection/connection.repository';
import * as schemaService from './schema.service';
import { getOrCreateConnection } from '../../shared/utils/db-connector';

export const schemaRouter = Router();

function ok(res: import('express').Response, data: unknown) {
  res.json({ success: true, data, error: null });
}

async function resolveDbConnection(connectionId: string) {
  const row = await connectionRepo.findById(connectionId);
  if (!row) throw AppError.notFound('Connection');
  const password = connectionRepo.decryptPassword(row);
  const db = getOrCreateConnection(row.id, {
    type: row.type,
    host: row.host,
    port: row.port,
    database: row.database,
    username: row.username,
    password,
    ssl: row.ssl,
  });
  return { db, row };
}

schemaRouter.get('/:connectionId/tables', async (req, res, next) => {
  try {
    const { db, row } = await resolveDbConnection(req.params.connectionId);
    const tables = await schemaService.listTables(db, row.type, row.database);
    ok(res, tables);
  } catch (err) {
    next(err);
  }
});

schemaRouter.get('/:connectionId/tables/:name', async (req, res, next) => {
  try {
    const { db, row } = await resolveDbConnection(req.params.connectionId);
    const schema = await schemaService.getTableSchema(db, row.type, row.database, req.params.name);
    ok(res, schema);
  } catch (err) {
    next(err);
  }
});

schemaRouter.get('/:connectionId/tables/:name/count', async (req, res, next) => {
  try {
    const { db } = await resolveDbConnection(req.params.connectionId);
    const result = await db.raw('SELECT COUNT(*) as count FROM ??', [req.params.name]);
    const count = Array.isArray(result)
      ? parseInt(result[0][0]?.count ?? '0', 10)
      : parseInt(result.rows[0]?.count ?? '0', 10);
    ok(res, { count });
  } catch (err) {
    next(err);
  }
});

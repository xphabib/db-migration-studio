import type { Knex } from 'knex';
import type { ColumnSchema, ForeignKeySchema, TableSchema } from './schema.types';
import { normalizeDbType } from '../../shared/utils/type-mapper';

export async function listTables(db: Knex, dbType: 'mysql' | 'postgresql', database: string): Promise<string[]> {
  if (dbType === 'mysql') {
    const rows = await db.raw(
      `SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME`,
      [database]
    );
    return rows[0].map((r: { TABLE_NAME: string }) => r.TABLE_NAME);
  } else {
    const rows = await db.raw(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`
    );
    return rows.rows.map((r: { tablename: string }) => r.tablename);
  }
}

export async function getTableSchema(
  db: Knex,
  dbType: 'mysql' | 'postgresql',
  database: string,
  tableName: string
): Promise<TableSchema> {
  const [columns, primaryKey, foreignKeys, rowCount] = await Promise.all([
    introspectColumns(db, dbType, database, tableName),
    introspectPrimaryKey(db, dbType, database, tableName),
    introspectForeignKeys(db, dbType, database, tableName),
    getRowCount(db, tableName),
  ]);

  return { tableName, columns, primaryKey, foreignKeys, rowCount };
}

async function introspectColumns(
  db: Knex,
  dbType: 'mysql' | 'postgresql',
  database: string,
  tableName: string
): Promise<ColumnSchema[]> {
  if (dbType === 'mysql') {
    const [rows] = await db.raw(
      `SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_DEFAULT, COLUMN_KEY
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
       ORDER BY ORDINAL_POSITION`,
      [database, tableName]
    );
    return rows.map((r: { COLUMN_NAME: string; DATA_TYPE: string; IS_NULLABLE: string; COLUMN_DEFAULT: unknown }) => ({
      name: r.COLUMN_NAME,
      type: r.DATA_TYPE,
      normalizedType: normalizeDbType(r.DATA_TYPE),
      nullable: r.IS_NULLABLE === 'YES',
      defaultValue: r.COLUMN_DEFAULT,
    }));
  } else {
    const result = await db.raw(
      `SELECT column_name, data_type, is_nullable, column_default
       FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = ?
       ORDER BY ordinal_position`,
      [tableName]
    );
    return result.rows.map((r: { column_name: string; data_type: string; is_nullable: string; column_default: unknown }) => ({
      name: r.column_name,
      type: r.data_type,
      normalizedType: normalizeDbType(r.data_type),
      nullable: r.is_nullable === 'YES',
      defaultValue: r.column_default,
    }));
  }
}

async function introspectPrimaryKey(
  db: Knex,
  dbType: 'mysql' | 'postgresql',
  database: string,
  tableName: string
): Promise<string[]> {
  if (dbType === 'mysql') {
    const [rows] = await db.raw(
      `SELECT COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND CONSTRAINT_NAME = 'PRIMARY'
       ORDER BY ORDINAL_POSITION`,
      [database, tableName]
    );
    return rows.map((r: { COLUMN_NAME: string }) => r.COLUMN_NAME);
  } else {
    const result = await db.raw(
      `SELECT a.attname as column_name
       FROM pg_index i
       JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
       WHERE i.indrelid = quote_ident(?)::regclass AND i.indisprimary`,
      [tableName]
    );
    return result.rows.map((r: { column_name: string }) => r.column_name);
  }
}

async function introspectForeignKeys(
  db: Knex,
  dbType: 'mysql' | 'postgresql',
  database: string,
  tableName: string
): Promise<ForeignKeySchema[]> {
  if (dbType === 'mysql') {
    const [rows] = await db.raw(
      `SELECT COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
       FROM information_schema.KEY_COLUMN_USAGE
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND REFERENCED_TABLE_NAME IS NOT NULL`,
      [database, tableName]
    );
    return rows.map((r: { COLUMN_NAME: string; REFERENCED_TABLE_NAME: string; REFERENCED_COLUMN_NAME: string }) => ({
      column: r.COLUMN_NAME,
      referencedTable: r.REFERENCED_TABLE_NAME,
      referencedColumn: r.REFERENCED_COLUMN_NAME,
    }));
  } else {
    const result = await db.raw(
      `SELECT kcu.column_name, ccu.table_name AS referenced_table, ccu.column_name AS referenced_column
       FROM information_schema.table_constraints tc
       JOIN information_schema.key_column_usage kcu
         ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
       JOIN information_schema.constraint_column_usage ccu
         ON ccu.constraint_name = tc.constraint_name AND ccu.table_schema = tc.table_schema
       WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_name = ?`,
      [tableName]
    );
    return result.rows.map((r: { column_name: string; referenced_table: string; referenced_column: string }) => ({
      column: r.column_name,
      referencedTable: r.referenced_table,
      referencedColumn: r.referenced_column,
    }));
  }
}

async function getRowCount(db: Knex, tableName: string): Promise<number> {
  const result = await db.raw(`SELECT COUNT(*) as count FROM ?? `, [tableName]);
  if (Array.isArray(result)) {
    return parseInt(result[0][0]?.count ?? '0', 10);
  }
  return parseInt(result.rows[0]?.count ?? '0', 10);
}

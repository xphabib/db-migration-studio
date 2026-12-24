import { appDb } from '../../db/app-db';
import type {
  MigrationJob,
  MigrationOptions,
  MigrationProgress,
  MigrationStatus,
  MigrationError,
  PaginatedErrors,
} from './migration.types';

function rowToJob(row: Record<string, unknown>): MigrationJob {
  return {
    id: row.id as string,
    mappingId: row.mapping_id as string,
    status: row.status as MigrationStatus,
    options: row.options as MigrationOptions,
    progress: (row.progress as MigrationProgress) ?? defaultProgress(),
    bullJobId: (row.bull_job_id as string) ?? null,
    startedAt: (row.started_at as Date) ?? null,
    completedAt: (row.completed_at as Date) ?? null,
    createdAt: row.created_at as Date,
    updatedAt: row.updated_at as Date,
  };
}

export function defaultProgress(): MigrationProgress {
  return {
    totalRows: 0,
    processedRows: 0,
    successRows: 0,
    failedRows: 0,
    currentTable: '',
    percentage: 0,
    estimatedTimeRemaining: 0,
    rowsPerSecond: 0,
  };
}

export async function create(mappingId: string, options: MigrationOptions): Promise<MigrationJob> {
  const [row] = await appDb('migration_jobs')
    .insert({
      mapping_id: mappingId,
      status: 'pending',
      options: JSON.stringify(options),
      progress: JSON.stringify(defaultProgress()),
    })
    .returning('*');
  return rowToJob(row);
}

export async function findAll(): Promise<MigrationJob[]> {
  const rows = await appDb('migration_jobs').orderBy('created_at', 'desc');
  return rows.map(rowToJob);
}

export async function findById(id: string): Promise<MigrationJob | null> {
  const row = await appDb('migration_jobs').where({ id }).first();
  return row ? rowToJob(row) : null;
}

export async function updateStatus(
  id: string,
  status: MigrationStatus,
  extras: Partial<{ bullJobId: string; startedAt: Date; completedAt: Date }> = {}
): Promise<void> {
  const update: Record<string, unknown> = { status, updated_at: new Date() };
  if (extras.bullJobId) update.bull_job_id = extras.bullJobId;
  if (extras.startedAt) update.started_at = extras.startedAt;
  if (extras.completedAt) update.completed_at = extras.completedAt;
  await appDb('migration_jobs').where({ id }).update(update);
}

export async function updateProgress(id: string, progress: MigrationProgress): Promise<void> {
  await appDb('migration_jobs')
    .where({ id })
    .update({ progress: JSON.stringify(progress), updated_at: new Date() });
}

export async function logError(
  jobId: string,
  rowIndex: number,
  sourceTable: string,
  rawData: Record<string, unknown>,
  error: string
): Promise<void> {
  await appDb('migration_errors').insert({
    job_id: jobId,
    row_index: rowIndex,
    source_table: sourceTable,
    raw_data: JSON.stringify(rawData),
    error,
  });
}

export async function getErrors(
  jobId: string,
  page = 1,
  pageSize = 50
): Promise<PaginatedErrors> {
  const offset = (page - 1) * pageSize;
  const [countResult, rows] = await Promise.all([
    appDb('migration_errors').where({ job_id: jobId }).count('id as count').first(),
    appDb('migration_errors')
      .where({ job_id: jobId })
      .orderBy('row_index')
      .limit(pageSize)
      .offset(offset),
  ]);
  return {
    total: parseInt((countResult?.count as string) ?? '0', 10),
    page,
    pageSize,
    data: rows.map((r: Record<string, unknown>) => ({
      rowIndex: r.row_index as number,
      sourceTable: r.source_table as string,
      rawData: r.raw_data as Record<string, unknown>,
      error: r.error as string,
    })),
  };
}

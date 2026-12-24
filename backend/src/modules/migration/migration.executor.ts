import type { Knex } from 'knex';
import type { MigrationMapping, TableGroup, FieldMapping, JoinCondition } from '../mapping/mapping.types';
import type { MigrationOptions, MigrationProgress } from './migration.types';
import { applyTransform } from '../../shared/utils/transform';
import * as migrationRepo from './migration.repository';
import { logger } from '../../shared/utils/logger';
import Redis from 'ioredis';
import { config } from '../../config';

const redis = new Redis(config.REDIS_URL);

export async function executeMigration(
  jobId: string,
  mapping: MigrationMapping,
  srcDb: Knex,
  dstDb: Knex,
  options: MigrationOptions
): Promise<void> {
  await migrationRepo.updateStatus(jobId, 'running', { startedAt: new Date() });

  try {
    for (const group of mapping.tableGroups) {
      await executeTableGroup(jobId, group, srcDb, dstDb, options);

      // Check cancellation between groups
      const job = await migrationRepo.findById(jobId);
      if (job?.status === 'cancelled') {
        logger.info(`Migration ${jobId} cancelled`);
        return;
      }
    }

    await migrationRepo.updateStatus(jobId, 'completed', { completedAt: new Date() });
    await publishProgress(jobId, await migrationRepo.findById(jobId).then(j => j!.progress));
  } catch (err) {
    logger.error(`Migration ${jobId} failed`, { error: err });
    await migrationRepo.updateStatus(jobId, 'failed', { completedAt: new Date() });
    throw err;
  }
}

async function executeTableGroup(
  jobId: string,
  group: TableGroup,
  srcDb: Knex,
  dstDb: Knex,
  options: MigrationOptions
): Promise<void> {
  // Truncate destination tables if requested
  if (options.truncateDestination && !options.dryRun) {
    for (const table of [...group.executionOrder].reverse()) {
      await dstDb.raw('DELETE FROM ??', [table]);
    }
  }

  // Calculate total rows
  const totalRows = await countSourceRows(srcDb, group);
  let processedRows = 0;
  let successRows = 0;
  let failedRows = 0;
  const startTime = Date.now();

  let offset = 0;
  const { batchSize } = options;

  while (true) {
    // Check for cancellation/pause between batches
    const jobStatus = await migrationRepo.findById(jobId).then(j => j?.status);
    if (jobStatus === 'cancelled') return;

    while (jobStatus === 'paused') {
      await sleep(1000);
      const currentStatus = await migrationRepo.findById(jobId).then(j => j?.status);
      if (currentStatus !== 'paused') break;
    }

    const rows = await fetchBatch(srcDb, group, batchSize, offset);
    if (rows.length === 0) break;

    // Process each destination table in execution order
    for (const destTable of group.executionOrder) {
      const tableFieldMappings = group.fieldMappings.filter(fm => fm.destinationTable === destTable);
      if (tableFieldMappings.length === 0) continue;

      const mappedRows: Record<string, unknown>[] = [];

      for (let i = 0; i < rows.length; i++) {
        const sourceRow = rows[i];
        try {
          const destRow = await transformRow(sourceRow, tableFieldMappings);
          mappedRows.push(destRow);
        } catch (err) {
          await migrationRepo.logError(
            jobId,
            offset + i,
            group.sourceTables[0],
            sourceRow,
            err instanceof Error ? err.message : String(err)
          );
          failedRows++;
        }
      }

      if (mappedRows.length > 0 && !options.dryRun) {
        await insertBatch(dstDb, destTable, mappedRows, options.onConflict);
      }
    }

    processedRows += rows.length;
    successRows += rows.length - failedRows;
    offset += rows.length;

    const elapsed = (Date.now() - startTime) / 1000;
    const rps = processedRows / Math.max(elapsed, 0.001);
    const remaining = totalRows > 0 ? Math.max(0, (totalRows - processedRows) / rps) : 0;

    const progress: MigrationProgress = {
      totalRows,
      processedRows,
      successRows: successRows - failedRows,
      failedRows,
      currentTable: group.sourceTables.join(', '),
      percentage: totalRows > 0 ? Math.round((processedRows / totalRows) * 100) : 0,
      estimatedTimeRemaining: Math.round(remaining),
      rowsPerSecond: Math.round(rps),
    };

    await migrationRepo.updateProgress(jobId, progress);
    await publishProgress(jobId, progress);

    if (rows.length < batchSize) break;
  }
}

async function countSourceRows(srcDb: Knex, group: TableGroup): Promise<number> {
  if (group.sourceTables.length === 1) {
    const result = await srcDb.raw('SELECT COUNT(*) as count FROM ??', [group.sourceTables[0]]);
    return parseInt(
      Array.isArray(result) ? result[0][0]?.count : result.rows[0]?.count,
      10
    );
  }
  // For joins, count from the primary table
  const result = await srcDb.raw('SELECT COUNT(*) as count FROM ??', [group.sourceTables[0]]);
  return parseInt(
    Array.isArray(result) ? result[0][0]?.count : result.rows[0]?.count,
    10
  );
}

async function fetchBatch(
  srcDb: Knex,
  group: TableGroup,
  limit: number,
  offset: number
): Promise<Record<string, unknown>[]> {
  if (group.sourceTables.length === 1) {
    return srcDb(group.sourceTables[0]).select('*').limit(limit).offset(offset);
  }

  // Build JOIN query for multiple source tables
  return buildJoinQuery(srcDb, group, limit, offset);
}

function buildJoinQuery(
  srcDb: Knex,
  group: TableGroup,
  limit: number,
  offset: number
): Promise<Record<string, unknown>[]> {
  const [primaryTable, ...joinTables] = group.sourceTables;
  let query = srcDb(primaryTable);

  for (const joinTable of joinTables) {
    const condition = group.joinConditions?.find(
      jc =>
        (jc.sourceTable1 === primaryTable && jc.sourceTable2 === joinTable) ||
        (jc.sourceTable1 === joinTable && jc.sourceTable2 === primaryTable)
    );

    if (!condition) continue;

    const isReversed = condition.sourceTable1 === joinTable;
    const leftField = isReversed ? `${joinTable}.${condition.field1}` : `${primaryTable}.${condition.field1}`;
    const rightField = isReversed ? `${primaryTable}.${condition.field2}` : `${joinTable}.${condition.field2}`;

    if (condition.joinType === 'inner') {
      query = query.join(joinTable, leftField, rightField);
    } else {
      query = query.leftJoin(joinTable, leftField, rightField);
    }
  }

  return query.select('*').limit(limit).offset(offset);
}

async function transformRow(
  sourceRow: Record<string, unknown>,
  fieldMappings: FieldMapping[]
): Promise<Record<string, unknown>> {
  const destRow: Record<string, unknown> = {};

  for (const fm of fieldMappings) {
    const value = sourceRow[fm.sourceField];

    if (value === null || value === undefined) {
      if (fm.skipIfNull) continue;
      destRow[fm.destinationField] = null;
      continue;
    }

    if (fm.transformation) {
      destRow[fm.destinationField] = await applyTransform(fm.transformation, value, sourceRow);
    } else {
      destRow[fm.destinationField] = value;
    }
  }

  return destRow;
}

async function insertBatch(
  dstDb: Knex,
  table: string,
  rows: Record<string, unknown>[],
  onConflict: 'skip' | 'update' | 'error'
): Promise<void> {
  if (onConflict === 'error') {
    await dstDb(table).insert(rows);
    return;
  }

  // For skip/update, use chunked inserts to avoid parameter limits
  const chunks = chunkArray(rows, 500);
  for (const chunk of chunks) {
    try {
      if (onConflict === 'skip') {
        await dstDb(table).insert(chunk).onConflict().ignore();
      } else {
        // update — merge on all columns except id
        const mergeKeys = Object.keys(chunk[0]).filter(k => k !== 'id');
        await dstDb(table).insert(chunk).onConflict('id').merge(mergeKeys);
      }
    } catch (err) {
      logger.warn(`Batch insert failed, attempting row-by-row`, { table, error: err });
      for (const row of chunk) {
        try {
          await dstDb(table).insert(row);
        } catch (rowErr) {
          logger.warn('Single row insert failed', { table, error: rowErr });
        }
      }
    }
  }
}

async function publishProgress(jobId: string, progress: MigrationProgress): Promise<void> {
  await redis.publish(`migration:${jobId}:progress`, JSON.stringify(progress));
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

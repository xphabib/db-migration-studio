import Bull from 'bull';
import { config } from '../../config';
import { executeMigration } from './migration.executor';
import * as migrationRepo from './migration.repository';
import * as mappingRepo from '../mapping/mapping.repository';
import * as connectionRepo from '../connection/connection.repository';
import { getOrCreateConnection } from '../../shared/utils/db-connector';
import { logger } from '../../shared/utils/logger';

interface MigrationJobPayload {
  jobId: string;
  mappingId: string;
}

export const migrationQueue = new Bull<MigrationJobPayload>('migration-queue', config.REDIS_URL, {
  defaultJobOptions: {
    attempts: 1,
    removeOnComplete: false,
    removeOnFail: false,
  },
});

migrationQueue.process(async job => {
  const { jobId, mappingId } = job.data;
  logger.info(`Processing migration job ${jobId}`);

  const mapping = await mappingRepo.findById(mappingId);
  if (!mapping) {
    throw new Error(`Mapping ${mappingId} not found`);
  }

  const [srcRow, dstRow] = await Promise.all([
    connectionRepo.findById(mapping.sourceConnectionId),
    connectionRepo.findById(mapping.destinationConnectionId),
  ]);

  if (!srcRow || !dstRow) {
    throw new Error('Source or destination connection not found');
  }

  const srcDb = getOrCreateConnection(srcRow.id, {
    type: srcRow.type, host: srcRow.host, port: srcRow.port,
    database: srcRow.database, username: srcRow.username,
    password: connectionRepo.decryptPassword(srcRow), ssl: srcRow.ssl,
  });
  const dstDb = getOrCreateConnection(dstRow.id, {
    type: dstRow.type, host: dstRow.host, port: dstRow.port,
    database: dstRow.database, username: dstRow.username,
    password: connectionRepo.decryptPassword(dstRow), ssl: dstRow.ssl,
  });

  const migJob = await migrationRepo.findById(jobId);
  if (!migJob) throw new Error(`Migration job ${jobId} not found`);

  await executeMigration(jobId, mapping, srcDb, dstDb, migJob.options);
});

migrationQueue.on('failed', async (job, err) => {
  logger.error(`Bull job ${job.id} failed`, { error: err.message });
  await migrationRepo.updateStatus(job.data.jobId, 'failed', { completedAt: new Date() });
});

migrationQueue.on('error', err => {
  logger.error('Migration queue error', { error: err.message });
});

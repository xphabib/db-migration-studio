import * as migrationRepo from './migration.repository';
import * as mappingRepo from '../mapping/mapping.repository';
import { migrationQueue } from './migration.worker';
import { AppError } from '../../shared/errors/AppError';
import type { StartMigrationDto, MigrationJob, PaginatedErrors } from './migration.types';

export async function startMigration(dto: StartMigrationDto): Promise<MigrationJob> {
  const mapping = await mappingRepo.findById(dto.mappingId);
  if (!mapping) throw AppError.notFound('Mapping');

  const job = await migrationRepo.create(dto.mappingId, dto.options);

  const bullJob = await migrationQueue.add({ jobId: job.id, mappingId: dto.mappingId });
  await migrationRepo.updateStatus(job.id, 'pending', { bullJobId: String(bullJob.id) });

  return migrationRepo.findById(job.id).then(j => j!);
}

export async function listMigrations(): Promise<MigrationJob[]> {
  return migrationRepo.findAll();
}

export async function getMigration(id: string): Promise<MigrationJob> {
  const job = await migrationRepo.findById(id);
  if (!job) throw AppError.notFound('Migration job');
  return job;
}

export async function pauseMigration(id: string): Promise<void> {
  const job = await migrationRepo.findById(id);
  if (!job) throw AppError.notFound('Migration job');
  if (job.status !== 'running') throw AppError.badRequest('Job is not running');
  await migrationRepo.updateStatus(id, 'paused');
}

export async function resumeMigration(id: string): Promise<void> {
  const job = await migrationRepo.findById(id);
  if (!job) throw AppError.notFound('Migration job');
  if (job.status !== 'paused') throw AppError.badRequest('Job is not paused');
  await migrationRepo.updateStatus(id, 'running');
}

export async function cancelMigration(id: string): Promise<void> {
  const job = await migrationRepo.findById(id);
  if (!job) throw AppError.notFound('Migration job');
  if (['completed', 'failed', 'cancelled'].includes(job.status)) {
    throw AppError.badRequest('Job cannot be cancelled in its current state');
  }

  await migrationRepo.updateStatus(id, 'cancelled', { completedAt: new Date() });

  if (job.bullJobId) {
    const bullJob = await migrationQueue.getJob(job.bullJobId);
    if (bullJob) {
      try {
        await bullJob.discard();
      } catch {
        // Job may already be processing — status flag handles early exit
      }
    }
  }
}

export async function getMigrationErrors(
  id: string,
  page = 1,
  pageSize = 50
): Promise<PaginatedErrors> {
  const job = await migrationRepo.findById(id);
  if (!job) throw AppError.notFound('Migration job');
  return migrationRepo.getErrors(id, page, pageSize);
}

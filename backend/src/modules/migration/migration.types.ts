import { z } from 'zod';

export const MigrationOptionsSchema = z.object({
  batchSize: z.coerce.number().int().min(1).max(10000).default(1000),
  onConflict: z.enum(['skip', 'update', 'error']).default('skip'),
  dryRun: z.boolean().default(false),
  truncateDestination: z.boolean().default(false),
});

export const StartMigrationSchema = z.object({
  mappingId: z.string().uuid(),
  options: MigrationOptionsSchema.optional().default({}),
});

export type MigrationOptions = z.infer<typeof MigrationOptionsSchema>;
export type StartMigrationDto = z.infer<typeof StartMigrationSchema>;

export interface MigrationProgress {
  totalRows: number;
  processedRows: number;
  successRows: number;
  failedRows: number;
  currentTable: string;
  percentage: number;
  estimatedTimeRemaining: number;
  rowsPerSecond: number;
}

export interface MigrationError {
  rowIndex: number;
  sourceTable: string;
  rawData: Record<string, unknown>;
  error: string;
}

export type MigrationStatus = 'pending' | 'running' | 'completed' | 'failed' | 'paused' | 'cancelled';

export interface MigrationJob {
  id: string;
  mappingId: string;
  status: MigrationStatus;
  options: MigrationOptions;
  progress: MigrationProgress;
  bullJobId: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginatedErrors {
  total: number;
  page: number;
  pageSize: number;
  data: MigrationError[];
}

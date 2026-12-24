// ── DbConnection ────────────────────────────────────────────────
export interface DbConnection {
  id: string;
  name: string;
  type: 'mysql' | 'postgresql';
  host: string;
  port: number;
  database: string;
  username: string;
  ssl: boolean;
  status: 'connected' | 'failed' | 'untested';
  createdAt: string;
  updatedAt: string;
}

export interface CreateConnectionDto {
  name: string;
  type: 'mysql' | 'postgresql';
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  ssl: boolean;
}

// ── Schema ───────────────────────────────────────────────────────
export interface ColumnSchema {
  name: string;
  type: string;
  normalizedType: 'string' | 'number' | 'boolean' | 'date' | 'json';
  nullable: boolean;
  defaultValue: unknown;
}

export interface ForeignKeySchema {
  column: string;
  referencedTable: string;
  referencedColumn: string;
}

export interface TableSchema {
  tableName: string;
  columns: ColumnSchema[];
  primaryKey: string[];
  foreignKeys: ForeignKeySchema[];
  rowCount: number;
}

// ── Mapping ──────────────────────────────────────────────────────
export type TransformType = 'static_value' | 'value_map' | 'expression' | 'split' | 'concat';

export interface TransformRule {
  type: TransformType;
  staticValue?: unknown;
  valueMap?: Record<string, unknown>;
  expression?: string;
  splitBy?: string;
  splitIndex?: number;
  concatFields?: string[];
  concatSeparator?: string;
}

export interface FieldMapping {
  id: string;
  sourceTable: string;
  sourceField: string;
  destinationTable: string;
  destinationField: string;
  transformation?: TransformRule;
  skipIfNull: boolean;
}

export interface JoinCondition {
  sourceTable1: string;
  field1: string;
  sourceTable2: string;
  field2: string;
  joinType: 'inner' | 'left';
}

export interface TableGroup {
  id: string;
  sourceTables: string[];
  destinationTables: string[];
  fieldMappings: FieldMapping[];
  joinConditions?: JoinCondition[];
  executionOrder: string[];
}

export interface MigrationMapping {
  id: string;
  name: string;
  sourceConnectionId: string;
  destinationConnectionId: string;
  tableGroups: TableGroup[];
  createdAt: string;
  updatedAt: string;
}

export interface ValidationIssue {
  fieldMappingId: string;
  sourceField: string;
  destinationField: string;
  status: 'warn' | 'incompatible';
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

// ── Migration ─────────────────────────────────────────────────────
export type MigrationStatus = 'pending' | 'running' | 'completed' | 'failed' | 'paused' | 'cancelled';

export interface MigrationOptions {
  batchSize: number;
  onConflict: 'skip' | 'update' | 'error';
  dryRun: boolean;
  truncateDestination: boolean;
}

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

export interface MigrationJob {
  id: string;
  mappingId: string;
  status: MigrationStatus;
  options: MigrationOptions;
  progress: MigrationProgress;
  bullJobId: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MigrationError {
  rowIndex: number;
  sourceTable: string;
  rawData: Record<string, unknown>;
  error: string;
}

export interface PaginatedErrors {
  total: number;
  page: number;
  pageSize: number;
  data: MigrationError[];
}

// ── API Shape ────────────────────────────────────────────────────
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  error: { code: string; message: string; details: unknown } | null;
}

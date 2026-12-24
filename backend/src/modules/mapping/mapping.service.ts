import * as repo from './mapping.repository';
import * as connectionRepo from '../connection/connection.repository';
import * as schemaService from '../schema/schema.service';
import { getOrCreateConnection } from '../../shared/utils/db-connector';
import { checkTypeCompatibility } from '../../shared/utils/type-mapper';
import { AppError } from '../../shared/errors/AppError';
import type {
  CreateMappingDto,
  MigrationMapping,
  UpdateMappingDto,
  ValidationIssue,
  ValidationResult,
} from './mapping.types';

export async function listMappings(): Promise<MigrationMapping[]> {
  return repo.findAll();
}

export async function getMapping(id: string): Promise<MigrationMapping> {
  const mapping = await repo.findById(id);
  if (!mapping) throw AppError.notFound('Mapping');
  return mapping;
}

export async function createMapping(dto: CreateMappingDto): Promise<MigrationMapping> {
  await validateConnectionsExist(dto.sourceConnectionId, dto.destinationConnectionId);
  return repo.create(dto);
}

export async function updateMapping(id: string, dto: UpdateMappingDto): Promise<MigrationMapping> {
  if (dto.sourceConnectionId && dto.destinationConnectionId) {
    await validateConnectionsExist(dto.sourceConnectionId, dto.destinationConnectionId);
  }
  const mapping = await repo.update(id, dto);
  if (!mapping) throw AppError.notFound('Mapping');
  return mapping;
}

export async function deleteMapping(id: string): Promise<void> {
  const deleted = await repo.remove(id);
  if (!deleted) throw AppError.notFound('Mapping');
}

export async function validateMapping(id: string): Promise<ValidationResult> {
  const mapping = await repo.findById(id);
  if (!mapping) throw AppError.notFound('Mapping');

  const [srcRow, dstRow] = await Promise.all([
    connectionRepo.findById(mapping.sourceConnectionId),
    connectionRepo.findById(mapping.destinationConnectionId),
  ]);
  if (!srcRow || !dstRow) throw AppError.badRequest('Source or destination connection not found');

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

  const issues: ValidationIssue[] = [];

  for (const group of mapping.tableGroups) {
    const srcSchemas = new Map<string, import('../schema/schema.types').TableSchema>();
    await Promise.all(
      group.sourceTables.map(async t => {
        const schema = await schemaService.getTableSchema(srcDb, srcRow.type, srcRow.database, t);
        srcSchemas.set(t, schema);
      })
    );

    const dstSchemas = new Map<string, import('../schema/schema.types').TableSchema>();
    await Promise.all(
      group.destinationTables.map(async t => {
        const schema = await schemaService.getTableSchema(dstDb, dstRow.type, dstRow.database, t);
        dstSchemas.set(t, schema);
      })
    );

    for (const fm of group.fieldMappings) {
      const srcSchema = srcSchemas.get(fm.sourceTable);
      const dstSchema = dstSchemas.get(fm.destinationTable);
      if (!srcSchema || !dstSchema) continue;

      const srcCol = srcSchema.columns.find(c => c.name === fm.sourceField);
      const dstCol = dstSchema.columns.find(c => c.name === fm.destinationField);
      if (!srcCol || !dstCol) continue;

      const result = checkTypeCompatibility(srcCol.type, dstCol.type);
      if (result.status !== 'compatible') {
        issues.push({
          fieldMappingId: fm.id,
          sourceField: `${fm.sourceTable}.${fm.sourceField}`,
          destinationField: `${fm.destinationTable}.${fm.destinationField}`,
          status: result.status,
          message: result.message ?? 'Type mismatch',
        });
      }
    }
  }

  return { valid: issues.filter(i => i.status === 'incompatible').length === 0, issues };
}

async function validateConnectionsExist(srcId: string, dstId: string): Promise<void> {
  const [src, dst] = await Promise.all([connectionRepo.findById(srcId), connectionRepo.findById(dstId)]);
  if (!src) throw AppError.badRequest('Source connection not found');
  if (!dst) throw AppError.badRequest('Destination connection not found');
}

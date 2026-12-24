import { appDb } from '../../db/app-db';
import type { CreateMappingDto, MigrationMapping, TableGroup, UpdateMappingDto } from './mapping.types';

function rowToMapping(row: {
  id: string;
  name: string;
  source_connection_id: string;
  destination_connection_id: string;
  table_groups: TableGroup[];
  created_at: Date;
  updated_at: Date;
}): MigrationMapping {
  return {
    id: row.id,
    name: row.name,
    sourceConnectionId: row.source_connection_id,
    destinationConnectionId: row.destination_connection_id,
    tableGroups: row.table_groups,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function findAll(): Promise<MigrationMapping[]> {
  const rows = await appDb('mappings').orderBy('created_at', 'desc');
  return rows.map(rowToMapping);
}

export async function findById(id: string): Promise<MigrationMapping | null> {
  const row = await appDb('mappings').where({ id }).first();
  return row ? rowToMapping(row) : null;
}

export async function create(dto: CreateMappingDto): Promise<MigrationMapping> {
  const [row] = await appDb('mappings')
    .insert({
      name: dto.name,
      source_connection_id: dto.sourceConnectionId,
      destination_connection_id: dto.destinationConnectionId,
      table_groups: JSON.stringify(dto.tableGroups),
    })
    .returning('*');
  return rowToMapping(row);
}

export async function update(id: string, dto: UpdateMappingDto): Promise<MigrationMapping | null> {
  const updateData: Record<string, unknown> = { updated_at: new Date() };
  if (dto.name !== undefined) updateData.name = dto.name;
  if (dto.sourceConnectionId !== undefined) updateData.source_connection_id = dto.sourceConnectionId;
  if (dto.destinationConnectionId !== undefined) updateData.destination_connection_id = dto.destinationConnectionId;
  if (dto.tableGroups !== undefined) updateData.table_groups = JSON.stringify(dto.tableGroups);

  const [row] = await appDb('mappings').where({ id }).update(updateData).returning('*');
  return row ? rowToMapping(row) : null;
}

export async function remove(id: string): Promise<boolean> {
  const count = await appDb('mappings').where({ id }).delete();
  return count > 0;
}

import { z } from 'zod';

export const TransformRuleSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('static_value'), staticValue: z.unknown() }),
  z.object({ type: z.literal('value_map'), valueMap: z.record(z.unknown()) }),
  z.object({ type: z.literal('expression'), expression: z.string().min(1) }),
  z.object({
    type: z.literal('split'),
    splitBy: z.string().min(1),
    splitIndex: z.number().int().default(0),
  }),
  z.object({
    type: z.literal('concat'),
    concatFields: z.array(z.string()).min(1),
    concatSeparator: z.string().default(''),
  }),
]);

export const FieldMappingSchema = z.object({
  id: z.string(),
  sourceTable: z.string(),
  sourceField: z.string(),
  destinationTable: z.string(),
  destinationField: z.string(),
  transformation: TransformRuleSchema.optional(),
  skipIfNull: z.boolean().default(false),
});

export const JoinConditionSchema = z.object({
  sourceTable1: z.string(),
  field1: z.string(),
  sourceTable2: z.string(),
  field2: z.string(),
  joinType: z.enum(['inner', 'left']),
});

export const TableGroupSchema = z.object({
  id: z.string(),
  sourceTables: z.array(z.string()).min(1),
  destinationTables: z.array(z.string()).min(1),
  fieldMappings: z.array(FieldMappingSchema),
  joinConditions: z.array(JoinConditionSchema).optional(),
  executionOrder: z.array(z.string()),
});

export const CreateMappingSchema = z.object({
  name: z.string().min(1).max(128),
  sourceConnectionId: z.string().uuid(),
  destinationConnectionId: z.string().uuid(),
  tableGroups: z.array(TableGroupSchema).default([]),
});

export const UpdateMappingSchema = CreateMappingSchema.partial();

export type TransformRule = z.infer<typeof TransformRuleSchema>;
export type FieldMapping = z.infer<typeof FieldMappingSchema>;
export type JoinCondition = z.infer<typeof JoinConditionSchema>;
export type TableGroup = z.infer<typeof TableGroupSchema>;
export type CreateMappingDto = z.infer<typeof CreateMappingSchema>;
export type UpdateMappingDto = z.infer<typeof UpdateMappingSchema>;

export interface MigrationMapping {
  id: string;
  name: string;
  sourceConnectionId: string;
  destinationConnectionId: string;
  tableGroups: TableGroup[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

export interface ValidationIssue {
  fieldMappingId: string;
  sourceField: string;
  destinationField: string;
  status: 'warn' | 'incompatible';
  message: string;
}

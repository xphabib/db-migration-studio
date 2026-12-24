export interface TableSchema {
  tableName: string;
  columns: ColumnSchema[];
  primaryKey: string[];
  foreignKeys: ForeignKeySchema[];
  rowCount: number;
}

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

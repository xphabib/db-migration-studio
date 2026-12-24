import { useState } from 'react';
import { Plus, ChevronDown, ChevronRight, X } from 'lucide-react';
import { useMappingStore } from '../../stores/mappingStore';
import { useTables, useTableSchema } from '../../hooks/useSchema';
import { FieldItem } from './FieldItem';
import type { TableGroup } from '../../types';
import type { DragHint } from './MappingCanvas';

interface Props {
  group: TableGroup;
  side: 'source' | 'dest';
  connectionId: string;
  registerFieldRef: (key: string, el: HTMLElement | null) => void;
  draggingSource: DragHint;
}

export function TablePanel({ group, side, connectionId, registerFieldRef, draggingSource }: Props) {
  const { addSourceTable, addDestTable, removeSourceTable, removeDestTable } = useMappingStore();
  const { data: availableTables = [] } = useTables(connectionId);
  const [collapsed, setCollapsed] = useState(false);

  const tables = side === 'source' ? group.sourceTables : group.destinationTables;
  const addTable = side === 'source' ? addSourceTable : addDestTable;
  const removeTable = side === 'source' ? removeSourceTable : removeDestTable;

  const unusedTables = availableTables.filter(t => !tables.includes(t));

  return (
    <div className="bg-secondary border border-border rounded-lg overflow-hidden">
      {/* Group header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border">
        <button
          onClick={() => setCollapsed(c => !c)}
          className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          Group
        </button>
        {unusedTables.length > 0 && (
          <TableAddButton
            tables={unusedTables}
            onAdd={t => addTable(group.id, t)}
          />
        )}
      </div>

      {!collapsed && (
        <div className="divide-y divide-border">
          {tables.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-muted-foreground">
              Click "+ Add Table" to add a table
            </div>
          ) : (
            tables.map(tableName => (
              <TableBlock
                key={tableName}
                tableName={tableName}
                groupId={group.id}
                side={side}
                connectionId={connectionId}
                fieldMappings={group.fieldMappings}
                registerFieldRef={registerFieldRef}
                draggingSource={draggingSource}
                onRemove={() => removeTable(group.id, tableName)}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

function TableAddButton({ tables, onAdd }: { tables: string[]; onAdd: (t: string) => void }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1 text-xs px-2 py-1 rounded border border-border hover:bg-background text-muted-foreground hover:text-foreground transition-colors"
      >
        <Plus className="w-3 h-3" />
        Add Table
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 z-50 bg-background border border-border rounded-md shadow-lg max-h-48 overflow-y-auto min-w-[160px]">
          {tables.map(t => (
            <button
              key={t}
              className="w-full text-left px-3 py-1.5 text-xs hover:bg-secondary transition-colors"
              onClick={() => { onAdd(t); setOpen(false); }}
            >
              {t}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function TableBlock({
  tableName,
  groupId,
  side,
  connectionId,
  fieldMappings,
  registerFieldRef,
  draggingSource,
  onRemove,
}: {
  tableName: string;
  groupId: string;
  side: 'source' | 'dest';
  connectionId: string;
  fieldMappings: TableGroup['fieldMappings'];
  registerFieldRef: (key: string, el: HTMLElement | null) => void;
  draggingSource: DragHint;
  onRemove: () => void;
}) {
  const { data: schema } = useTableSchema(connectionId, tableName);
  const [collapsed, setCollapsed] = useState(false);

  const mappedFields = new Set(
    fieldMappings
      .filter(fm => side === 'source' ? fm.sourceTable === tableName : fm.destinationTable === tableName)
      .map(fm => side === 'source' ? fm.sourceField : fm.destinationField)
  );

  return (
    <div>
      <div className="flex items-center justify-between px-3 py-1.5 bg-background/30">
        <button
          onClick={() => setCollapsed(c => !c)}
          className="flex items-center gap-1.5 text-xs font-medium hover:text-foreground text-muted-foreground"
        >
          {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          <span className="font-mono">{tableName}</span>
          {schema && (
            <span className="text-muted-foreground/60 font-normal ml-1">
              ({schema.rowCount.toLocaleString()} rows)
            </span>
          )}
        </button>
        <button onClick={onRemove} className="p-0.5 hover:text-destructive text-muted-foreground">
          <X className="w-3 h-3" />
        </button>
      </div>

      {!collapsed && schema && (
        <div>
          {schema.columns.map(col => (
            <FieldItem
              key={col.name}
              col={col}
              tableName={tableName}
              groupId={groupId}
              side={side}
              isMapped={mappedFields.has(col.name)}
              registerRef={el => registerFieldRef(`${side}:${groupId}:${tableName}:${col.name}`, el)}
              isDragTarget={
                draggingSource !== null &&
                side === 'dest' &&
                draggingSource.sourceTable !== tableName
              }
            />
          ))}
        </div>
      )}

      {!collapsed && !schema && (
        <div className="px-4 py-3 text-xs text-muted-foreground">Loading schema...</div>
      )}
    </div>
  );
}

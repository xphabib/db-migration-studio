import { useState, useRef, useCallback } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { MigrationMapping, FieldMapping } from '../../types';
import { useMappingStore } from '../../stores/mappingStore';
import { TablePanel } from './TablePanel';
import { MappingLines } from './MappingLines';
import { TransformEditor } from './TransformEditor';

interface Props {
  mapping: MigrationMapping;
}

export interface FieldRef {
  tableGroupId: string;
  tableName: string;
  fieldName: string;
  side: 'source' | 'dest';
  el: HTMLElement;
}

// Context shared from Canvas to children
export type DragHint = { sourceTable: string; sourceField: string } | null;

export function MappingCanvas({ mapping }: Props) {
  const { addTableGroup, addFieldMapping } = useMappingStore();
  const [selectedFieldMapping, setSelectedFieldMapping] = useState<{ groupId: string; fm: FieldMapping } | null>(null);
  const [showTransformPanel, setShowTransformPanel] = useState(false);
  const [draggingSource, setDraggingSource] = useState<DragHint>(null);

  // Track DOM element positions for SVG lines
  const fieldRefs = useRef<Map<string, HTMLElement>>(new Map());
  const canvasRef = useRef<HTMLDivElement>(null);

  const registerFieldRef = useCallback((key: string, el: HTMLElement | null) => {
    if (el) fieldRefs.current.set(key, el);
    else fieldRefs.current.delete(key);
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } })
  );

  const handleDragStart = (e: DragStartEvent) => {
    const { tableName, fieldName } = e.active.data.current as {
      tableGroupId: string;
      tableName: string;
      fieldName: string;
    };
    setDraggingSource({ sourceTable: tableName, sourceField: fieldName });
  };

  const handleDragEnd = (e: DragEndEvent) => {
    setDraggingSource(null);
    if (!e.over) return;

    const source = e.active.data.current as {
      tableGroupId: string;
      tableName: string;
      fieldName: string;
    };
    const dest = e.over.data.current as {
      tableGroupId: string;
      tableName: string;
      fieldName: string;
    };

    if (source.tableGroupId !== dest.tableGroupId) return;
    if (source.tableGroupId !== dest.tableGroupId) return;

    // Avoid duplicate mappings
    const group = mapping.tableGroups.find(g => g.id === source.tableGroupId);
    if (!group) return;
    const exists = group.fieldMappings.some(
      fm =>
        fm.sourceTable === source.tableName &&
        fm.sourceField === source.fieldName &&
        fm.destinationTable === dest.tableName &&
        fm.destinationField === dest.fieldName
    );
    if (exists) return;

    addFieldMapping(source.tableGroupId, {
      sourceTable: source.tableName,
      sourceField: source.fieldName,
      destinationTable: dest.tableName,
      destinationField: dest.fieldName,
      skipIfNull: false,
    });
  };

  const handleLineClick = (groupId: string, fm: FieldMapping) => {
    setSelectedFieldMapping({ groupId, fm });
    setShowTransformPanel(true);
  };

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="flex flex-col flex-1 h-full overflow-hidden">
        {/* Main canvas area */}
        <div ref={canvasRef} className="flex flex-1 overflow-auto min-h-0 relative">
          {/* SVG overlay for bezier lines */}
          <MappingLines
            mapping={mapping}
            fieldRefs={fieldRefs}
            canvasRef={canvasRef}
            onLineClick={handleLineClick}
            selectedFieldMappingId={selectedFieldMapping?.fm.id ?? null}
          />

          <div className="flex flex-1 gap-0 min-w-0">
            {/* SOURCE side */}
            <div className="flex-1 min-w-0 border-r border-border bg-background/50 overflow-auto p-4">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Source</div>
                </div>
                <button
                  onClick={addTableGroup}
                  className="text-xs px-2 py-1 rounded border border-border hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                >
                  + Add Group
                </button>
              </div>

              {mapping.tableGroups.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground text-sm">
                  Click "+ Add Group" to start mapping tables
                </div>
              ) : (
                <div className="space-y-4">
                  {mapping.tableGroups.map(group => (
                    <TablePanel
                      key={group.id}
                      group={group}
                      side="source"
                      connectionId={mapping.sourceConnectionId}
                      registerFieldRef={registerFieldRef}
                      draggingSource={draggingSource}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* DESTINATION side */}
            <div className="flex-1 min-w-0 bg-background/50 overflow-auto p-4">
              <div className="flex items-center justify-between mb-4">
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Destination</div>
              </div>

              {mapping.tableGroups.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground text-sm">
                  Groups added on the source side will appear here
                </div>
              ) : (
                <div className="space-y-4">
                  {mapping.tableGroups.map(group => (
                    <TablePanel
                      key={group.id}
                      group={group}
                      side="dest"
                      connectionId={mapping.destinationConnectionId}
                      registerFieldRef={registerFieldRef}
                      draggingSource={draggingSource}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Transform panel (collapsible bottom drawer) */}
        {showTransformPanel && selectedFieldMapping && (
          <div className="border-t border-border bg-background shrink-0">
            <TransformEditor
              groupId={selectedFieldMapping.groupId}
              fieldMapping={selectedFieldMapping.fm}
              onClose={() => {
                setShowTransformPanel(false);
                setSelectedFieldMapping(null);
              }}
            />
          </div>
        )}
      </div>
    </DndContext>
  );
}

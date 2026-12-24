import { useDraggable, useDroppable } from '@dnd-kit/core';
import type { ColumnSchema } from '../../types';
import { Circle } from 'lucide-react';

interface Props {
  col: ColumnSchema;
  tableName: string;
  groupId: string;
  side: 'source' | 'dest';
  isMapped: boolean;
  registerRef: (el: HTMLElement | null) => void;
  isDragTarget: boolean;
}

const typeColors: Record<string, string> = {
  string: 'text-blue-400',
  number: 'text-green-400',
  boolean: 'text-yellow-400',
  date: 'text-purple-400',
  json: 'text-orange-400',
};

export function FieldItem({ col, tableName, groupId, side, isMapped, registerRef, isDragTarget }: Props) {
  const draggableId = `drag:${side}:${groupId}:${tableName}:${col.name}`;
  const droppableId = `drop:${side}:${groupId}:${tableName}:${col.name}`;

  const { attributes, listeners, setNodeRef: setDragRef, isDragging } = useDraggable({
    id: draggableId,
    disabled: side !== 'source',
    data: { tableGroupId: groupId, tableName, fieldName: col.name },
  });

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: droppableId,
    disabled: side !== 'dest',
    data: { tableGroupId: groupId, tableName, fieldName: col.name },
  });

  const setRef = (el: HTMLElement | null) => {
    if (side === 'source') setDragRef(el);
    else setDropRef(el);
    registerRef(el);
  };

  const colorClass = typeColors[col.normalizedType] ?? 'text-muted-foreground';

  return (
    <div
      ref={setRef}
      {...(side === 'source' ? { ...attributes, ...listeners } : {})}
      className={`flex items-center gap-2 px-4 py-1 text-xs transition-colors select-none
        ${side === 'source' ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'}
        ${isDragging ? 'opacity-40' : ''}
        ${isOver && isDragTarget ? 'bg-primary/20' : 'hover:bg-background/50'}
        ${isMapped ? 'bg-primary/5' : ''}
        ${isDragTarget && !isOver ? 'hover:bg-secondary/80' : ''}
      `}
      style={{ userSelect: 'none' }}
    >
      <Circle className={`w-2 h-2 shrink-0 fill-current ${isMapped ? colorClass : 'text-muted-foreground/40'}`} />
      <span className={`font-mono flex-1 ${isMapped ? 'text-foreground' : 'text-muted-foreground'}`}>
        {col.name}
      </span>
      <span className={`text-[10px] ${colorClass} opacity-70`}>{col.type}</span>
      {col.nullable ? null : (
        <span className="text-[10px] text-red-400/70">*</span>
      )}
    </div>
  );
}

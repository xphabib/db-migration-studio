import { useLayoutEffect, useState, useRef, RefObject } from 'react';
import type { MigrationMapping, FieldMapping } from '../../types';
import { useMappingStore } from '../../stores/mappingStore';

interface Props {
  mapping: MigrationMapping;
  fieldRefs: RefObject<Map<string, HTMLElement>>;
  canvasRef: RefObject<HTMLDivElement>;
  onLineClick: (groupId: string, fm: FieldMapping) => void;
  selectedFieldMappingId: string | null;
}

interface Line {
  groupId: string;
  fm: FieldMapping;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  status: 'compatible' | 'warn' | 'incompatible';
}

export function MappingLines({ mapping, fieldRefs, canvasRef, onLineClick, selectedFieldMappingId }: Props) {
  const { removeFieldMapping } = useMappingStore();
  const [lines, setLines] = useState<Line[]>([]);
  const [svgSize, setSvgSize] = useState({ w: 0, h: 0 });
  const svgRef = useRef<SVGSVGElement>(null);

  useLayoutEffect(() => {
    const recalc = () => {
      if (!canvasRef.current) return;
      const canvasRect = canvasRef.current.getBoundingClientRect();
      setSvgSize({ w: canvasRect.width, h: canvasRect.height });

      const newLines: Line[] = [];
      for (const group of mapping.tableGroups) {
        for (const fm of group.fieldMappings) {
          const srcKey = `source:${group.id}:${fm.sourceTable}:${fm.sourceField}`;
          const dstKey = `dest:${group.id}:${fm.destinationTable}:${fm.destinationField}`;
          const srcEl = fieldRefs.current?.get(srcKey);
          const dstEl = fieldRefs.current?.get(dstKey);
          if (!srcEl || !dstEl) continue;

          const srcRect = srcEl.getBoundingClientRect();
          const dstRect = dstEl.getBoundingClientRect();

          const x1 = srcRect.right - canvasRect.left + canvasRef.current.scrollLeft;
          const y1 = srcRect.top + srcRect.height / 2 - canvasRect.top + canvasRef.current.scrollTop;
          const x2 = dstRect.left - canvasRect.left + canvasRef.current.scrollLeft;
          const y2 = dstRect.top + dstRect.height / 2 - canvasRect.top + canvasRef.current.scrollTop;

          newLines.push({ groupId: group.id, fm, x1, y1, x2, y2, status: 'compatible' });
        }
      }
      setLines(newLines);
    };

    recalc();
    const observer = new ResizeObserver(recalc);
    if (canvasRef.current) observer.observe(canvasRef.current);
    window.addEventListener('scroll', recalc, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', recalc, true);
    };
  }, [mapping, fieldRefs, canvasRef]);

  if (lines.length === 0) return null;

  return (
    <svg
      ref={svgRef}
      className="absolute inset-0 pointer-events-none z-10"
      width={svgSize.w}
      height={svgSize.h}
      style={{ overflow: 'visible' }}
    >
      <defs>
        <marker id="arrowhead" markerWidth="6" markerHeight="4" refX="6" refY="2" orient="auto">
          <polygon points="0 0, 6 2, 0 4" fill="#3b82f6" opacity="0.7" />
        </marker>
      </defs>
      {lines.map(line => {
        const isSelected = line.fm.id === selectedFieldMappingId;
        const strokeColor =
          line.status === 'incompatible' ? '#ef4444' :
          line.status === 'warn' ? '#f59e0b' :
          isSelected ? '#60a5fa' : '#3b82f6';
        const cp1x = line.x1 + (line.x2 - line.x1) * 0.4;
        const cp2x = line.x1 + (line.x2 - line.x1) * 0.6;
        const d = `M ${line.x1} ${line.y1} C ${cp1x} ${line.y1} ${cp2x} ${line.y2} ${line.x2} ${line.y2}`;

        return (
          <g key={line.fm.id} className="pointer-events-auto">
            {/* Invisible fat hit area */}
            <path
              d={d}
              fill="none"
              stroke="transparent"
              strokeWidth={12}
              className="cursor-pointer"
              onClick={() => onLineClick(line.groupId, line.fm)}
              onContextMenu={e => {
                e.preventDefault();
                removeFieldMapping(line.groupId, line.fm.id);
              }}
            />
            {/* Visible line */}
            <path
              d={d}
              fill="none"
              stroke={strokeColor}
              strokeWidth={isSelected ? 2 : 1.5}
              strokeOpacity={isSelected ? 1 : 0.65}
              strokeDasharray={line.status === 'incompatible' ? '4 3' : undefined}
              markerEnd="url(#arrowhead)"
              className="transition-all duration-150"
            />
          </g>
        );
      })}
    </svg>
  );
}

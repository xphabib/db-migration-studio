import { useState } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import { useMappingStore } from '../../stores/mappingStore';
import type { FieldMapping, TransformRule, TransformType } from '../../types';

interface Props {
  groupId: string;
  fieldMapping: FieldMapping;
  onClose: () => void;
}

const TRANSFORM_TYPES: { value: TransformType; label: string; desc: string }[] = [
  { value: 'static_value', label: 'Static Value', desc: 'Always write a fixed value' },
  { value: 'value_map', label: 'Value Map', desc: "Map 'active' → 1, 'inactive' → 0" },
  { value: 'expression', label: 'Expression', desc: 'Sandboxed JS: value.trim().toLowerCase()' },
  { value: 'split', label: 'Split', desc: 'Split by delimiter, pick part by index' },
  { value: 'concat', label: 'Concat', desc: 'Join multiple source fields' },
];

export function TransformEditor({ groupId, fieldMapping, onClose }: Props) {
  const { updateTransform } = useMappingStore();
  const [rule, setRule] = useState<TransformRule | undefined>(fieldMapping.transformation);
  const [vmPairs, setVmPairs] = useState<[string, string][]>(
    Object.entries(fieldMapping.transformation?.valueMap ?? {}).map(([k, v]) => [k, String(v)])
  );

  const handleTypeChange = (type: TransformType) => {
    setRule({ type } as TransformRule);
    if (type === 'value_map') setVmPairs([['', '']]);
  };

  const save = () => {
    if (!rule) {
      updateTransform(groupId, fieldMapping.id, undefined);
      onClose();
      return;
    }
    let finalRule = { ...rule };
    if (rule.type === 'value_map') {
      const map: Record<string, unknown> = {};
      for (const [k, v] of vmPairs) {
        if (k) map[k] = isNaN(Number(v)) ? v : Number(v);
      }
      finalRule = { ...rule, valueMap: map };
    }
    updateTransform(groupId, fieldMapping.id, finalRule as TransformRule);
    onClose();
  };

  const clear = () => {
    updateTransform(groupId, fieldMapping.id, undefined);
    onClose();
  };

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-4">
        <div className="text-sm font-medium">
          Transform:{' '}
          <span className="font-mono text-primary">
            {fieldMapping.sourceTable}.{fieldMapping.sourceField}
          </span>
          {' → '}
          <span className="font-mono text-green-400">
            {fieldMapping.destinationTable}.{fieldMapping.destinationField}
          </span>
        </div>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex gap-4">
        {/* Type selector */}
        <div className="w-44 shrink-0">
          <div className="text-xs font-medium text-muted-foreground mb-2">Transform Type</div>
          <div className="space-y-1">
            <button
              onClick={clear}
              className={`w-full text-left px-3 py-2 rounded text-xs transition-colors ${
                !rule ? 'bg-primary/20 text-primary' : 'hover:bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              None (direct copy)
            </button>
            {TRANSFORM_TYPES.map(t => (
              <button
                key={t.value}
                onClick={() => handleTypeChange(t.value)}
                className={`w-full text-left px-3 py-2 rounded text-xs transition-colors ${
                  rule?.type === t.value
                    ? 'bg-primary/20 text-primary'
                    : 'hover:bg-secondary text-muted-foreground hover:text-foreground'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Rule editor */}
        <div className="flex-1 min-w-0">
          {!rule && (
            <div className="text-xs text-muted-foreground pt-8 text-center">
              Select a transform type to configure a rule.
            </div>
          )}

          {rule?.type === 'static_value' && (
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Static Value</label>
              <input
                className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder='e.g. 1 or "active"'
                value={String(rule.staticValue ?? '')}
                onChange={e => setRule({ ...rule, staticValue: e.target.value })}
              />
            </div>
          )}

          {rule?.type === 'value_map' && (
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-2">Value Map</div>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {vmPairs.map(([k, v], i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      className="flex-1 bg-secondary border border-border rounded-md px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                      placeholder="Source value"
                      value={k}
                      onChange={e => {
                        const updated = [...vmPairs];
                        updated[i] = [e.target.value, updated[i][1]];
                        setVmPairs(updated);
                      }}
                    />
                    <span className="text-muted-foreground text-xs">→</span>
                    <input
                      className="flex-1 bg-secondary border border-border rounded-md px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                      placeholder="Dest value"
                      value={v}
                      onChange={e => {
                        const updated = [...vmPairs];
                        updated[i] = [updated[i][0], e.target.value];
                        setVmPairs(updated);
                      }}
                    />
                    <button
                      onClick={() => setVmPairs(vmPairs.filter((_, j) => j !== i))}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                onClick={() => setVmPairs([...vmPairs, ['', '']])}
                className="mt-2 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <Plus className="w-3 h-3" />
                Add Pair
              </button>
            </div>
          )}

          {rule?.type === 'expression' && (
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                JS Expression <span className="text-muted-foreground/60">(use `value` for current field, `row` for full row)</span>
              </label>
              <textarea
                className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm font-mono focus:outline-none focus:ring-1 focus:ring-primary resize-none"
                rows={3}
                placeholder="value.trim().toLowerCase()"
                value={rule.expression ?? ''}
                onChange={e => setRule({ ...rule, expression: e.target.value })}
              />
            </div>
          )}

          {rule?.type === 'split' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Delimiter</label>
                <input
                  className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  placeholder='e.g. " " or ","'
                  value={rule.splitBy ?? ''}
                  onChange={e => setRule({ ...rule, splitBy: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Part Index (0-based)</label>
                <input
                  className="w-24 bg-secondary border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  type="number"
                  min={0}
                  value={rule.splitIndex ?? 0}
                  onChange={e => setRule({ ...rule, splitIndex: parseInt(e.target.value, 10) })}
                />
              </div>
            </div>
          )}

          {rule?.type === 'concat' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Fields to Concatenate (one per line)</label>
                <textarea
                  className="w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm font-mono focus:outline-none focus:ring-1 focus:ring-primary resize-none"
                  rows={3}
                  placeholder="first_name&#10;last_name"
                  value={(rule.concatFields ?? []).join('\n')}
                  onChange={e => setRule({ ...rule, concatFields: e.target.value.split('\n').filter(Boolean) })}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Separator</label>
                <input
                  className="w-32 bg-secondary border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  placeholder='" "'
                  value={rule.concatSeparator ?? ''}
                  onChange={e => setRule({ ...rule, concatSeparator: e.target.value })}
                />
              </div>
            </div>
          )}

          {rule && (
            <div className="flex justify-end mt-4">
              <button
                onClick={save}
                className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
              >
                Apply Transform
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

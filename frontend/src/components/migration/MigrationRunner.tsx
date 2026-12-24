import type { MigrationMapping, MigrationOptions } from '../../types';
import { Play } from 'lucide-react';

interface Props {
  mappings: MigrationMapping[];
  selectedMappingId: string | null;
  onSelectMapping: (id: string) => void;
  options: Partial<MigrationOptions>;
  onOptionsChange: (opts: Partial<MigrationOptions>) => void;
  onStart: () => void;
  loading: boolean;
  disabled: boolean;
}

export function MigrationRunner({
  mappings,
  selectedMappingId,
  onSelectMapping,
  options,
  onOptionsChange,
  onStart,
  loading,
  disabled,
}: Props) {
  const inputClass =
    'w-full bg-background border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary';
  const labelClass = 'block text-xs font-medium text-muted-foreground mb-1';

  return (
    <div className="bg-secondary border border-border rounded-lg p-4 space-y-4">
      <div>
        <label className={labelClass}>Mapping</label>
        <select
          className={inputClass}
          value={selectedMappingId ?? ''}
          onChange={e => onSelectMapping(e.target.value)}
        >
          <option value="">Select a mapping...</option>
          {mappings.map(m => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
      </div>

      <div>
        <label className={labelClass}>Batch Size</label>
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={100}
            max={10000}
            step={100}
            value={options.batchSize ?? 1000}
            onChange={e => onOptionsChange({ ...options, batchSize: parseInt(e.target.value, 10) })}
            className="flex-1"
          />
          <span className="text-sm text-muted-foreground w-14 text-right">
            {(options.batchSize ?? 1000).toLocaleString()}
          </span>
        </div>
      </div>

      <div>
        <label className={labelClass}>On Conflict</label>
        <select
          className={inputClass}
          value={options.onConflict ?? 'skip'}
          onChange={e => onOptionsChange({ ...options, onConflict: e.target.value as MigrationOptions['onConflict'] })}
        >
          <option value="skip">Skip (ignore duplicates)</option>
          <option value="update">Update (upsert)</option>
          <option value="error">Error (abort on conflict)</option>
        </select>
      </div>

      <div className="space-y-2">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={options.dryRun ?? false}
            onChange={e => onOptionsChange({ ...options, dryRun: e.target.checked })}
            className="rounded"
          />
          <span className="text-sm">Dry Run (validate only, no inserts)</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={options.truncateDestination ?? false}
            onChange={e => onOptionsChange({ ...options, truncateDestination: e.target.checked })}
            className="rounded"
          />
          <span className="text-sm text-muted-foreground">Truncate destination before migrating</span>
        </label>
      </div>

      <button
        onClick={onStart}
        disabled={disabled || loading}
        className="w-full flex items-center justify-center gap-2 py-2.5 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
      >
        <Play className="w-4 h-4" />
        {loading ? 'Starting...' : options.dryRun ? 'Run Dry Run' : 'Start Migration'}
      </button>
    </div>
  );
}

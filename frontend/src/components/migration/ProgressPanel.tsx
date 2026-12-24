import type { MigrationJob } from '../../types';
import { useMigrationErrors } from '../../hooks/useMigration';
import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface Props {
  job: MigrationJob;
}

const statusColors: Record<string, string> = {
  pending: 'bg-muted-foreground',
  running: 'bg-blue-500',
  completed: 'bg-green-500',
  failed: 'bg-red-500',
  paused: 'bg-yellow-500',
  cancelled: 'bg-muted-foreground',
};

export function ProgressPanel({ job }: Props) {
  const [page, setPage] = useState(1);
  const { data: errors } = useMigrationErrors(
    job.progress.failedRows > 0 ? job.id : null,
    page
  );

  const p = job.progress;
  const statusColor = statusColors[job.status] ?? 'bg-muted-foreground';

  return (
    <div className="bg-secondary border border-border rounded-lg p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium">Job Progress</div>
        <div className="flex items-center gap-2">
          <span className={`inline-block w-2 h-2 rounded-full ${statusColor}`} />
          <span className="text-xs text-muted-foreground capitalize">{job.status}</span>
        </div>
      </div>

      {/* Progress bar */}
      <div>
        <div className="flex justify-between text-xs text-muted-foreground mb-1">
          <span>
            {p.processedRows.toLocaleString()} / {p.totalRows.toLocaleString()} rows
          </span>
          <span>{p.percentage}%</span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${statusColor}`}
            style={{ width: `${Math.min(p.percentage, 100)}%` }}
          />
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-4 gap-3">
        <Stat label="Processed" value={p.processedRows.toLocaleString()} />
        <Stat label="Success" value={p.successRows.toLocaleString()} color="text-green-400" />
        <Stat label="Failed" value={p.failedRows.toLocaleString()} color={p.failedRows > 0 ? 'text-destructive' : undefined} />
        <Stat label="Speed" value={`${p.rowsPerSecond.toLocaleString()} r/s`} />
      </div>

      {p.currentTable && (
        <div className="text-xs text-muted-foreground">
          Current table: <span className="font-mono text-foreground">{p.currentTable}</span>
          {p.estimatedTimeRemaining > 0 && (
            <span className="ml-2">· ETA: {formatTime(p.estimatedTimeRemaining)}</span>
          )}
        </div>
      )}

      {/* Error log */}
      {errors && errors.data.length > 0 && (
        <div>
          <div className="text-xs font-medium text-muted-foreground mb-2">
            Error Log ({errors.total.toLocaleString()} total)
          </div>
          <div className="bg-background rounded-md border border-border overflow-auto max-h-48">
            <table className="w-full text-xs">
              <thead className="border-b border-border">
                <tr className="text-muted-foreground">
                  <th className="text-left px-3 py-1.5 font-medium">Row</th>
                  <th className="text-left px-3 py-1.5 font-medium">Table</th>
                  <th className="text-left px-3 py-1.5 font-medium">Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {errors.data.map((e, i) => (
                  <tr key={i} className="text-muted-foreground hover:bg-secondary">
                    <td className="px-3 py-1.5 font-mono">{e.rowIndex}</td>
                    <td className="px-3 py-1.5 font-mono">{e.sourceTable}</td>
                    <td className="px-3 py-1.5 text-destructive truncate max-w-xs" title={e.error}>
                      {e.error}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {errors.total > errors.pageSize && (
            <div className="flex items-center justify-between mt-2">
              <span className="text-xs text-muted-foreground">
                Page {page} of {Math.ceil(errors.total / errors.pageSize)}
              </span>
              <div className="flex gap-1">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-1 rounded hover:bg-secondary disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setPage(p => p + 1)}
                  disabled={page >= Math.ceil(errors.total / errors.pageSize)}
                  className="p-1 rounded hover:bg-secondary disabled:opacity-40"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="text-center">
      <div className={`text-base font-semibold ${color ?? 'text-foreground'}`}>{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

function formatTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}

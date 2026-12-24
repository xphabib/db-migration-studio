import { useState } from 'react';
import { Play, Pause, X, Download } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { mappingsApi, migrationsApi } from '../api/client';
import { useStartMigration, useMigrationJob, useSSEProgress, useMigrationErrors } from '../hooks/useMigration';
import { ProgressPanel } from '../components/migration/ProgressPanel';
import { MigrationRunner } from '../components/migration/MigrationRunner';
import type { MigrationJob, MigrationOptions } from '../types';
import { toast } from 'sonner';

export function MigrationPage() {
  const [selectedMappingId, setSelectedMappingId] = useState<string | null>(null);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [options, setOptions] = useState<Partial<MigrationOptions>>({
    batchSize: 1000,
    onConflict: 'skip',
    dryRun: false,
    truncateDestination: false,
  });

  const { data: mappings = [] } = useQuery({ queryKey: ['mappings'], queryFn: mappingsApi.list });
  const { data: jobs = [] } = useQuery({
    queryKey: ['migrations'],
    queryFn: migrationsApi.list,
    refetchInterval: 3000,
  });
  const startMutation = useStartMigration();

  const { data: activeJob } = useMigrationJob(activeJobId);
  useSSEProgress(activeJobId && activeJob?.status === 'running' ? activeJobId : null);

  const qc = useQueryClient();

  const handleStart = async () => {
    if (!selectedMappingId) return;
    const job = await startMutation.mutateAsync({ mappingId: selectedMappingId, options });
    setActiveJobId(job.id);
  };

  const pause = async () => {
    if (!activeJobId) return;
    await migrationsApi.pause(activeJobId);
    qc.invalidateQueries({ queryKey: ['migrations', activeJobId] });
    toast.success('Migration paused');
  };

  const resume = async () => {
    if (!activeJobId) return;
    await migrationsApi.resume(activeJobId);
    qc.invalidateQueries({ queryKey: ['migrations', activeJobId] });
    toast.success('Migration resumed');
  };

  const cancel = async () => {
    if (!activeJobId) return;
    await migrationsApi.cancel(activeJobId);
    qc.invalidateQueries({ queryKey: ['migrations', activeJobId] });
    toast.info('Migration cancelled');
  };

  return (
    <div className="p-6 flex gap-6 h-full overflow-auto">
      {/* Left: Config + Controls */}
      <div className="w-80 shrink-0 space-y-4">
        <h1 className="text-xl font-semibold">Migration Runner</h1>

        <MigrationRunner
          mappings={mappings}
          selectedMappingId={selectedMappingId}
          onSelectMapping={setSelectedMappingId}
          options={options}
          onOptionsChange={setOptions}
          onStart={handleStart}
          loading={startMutation.isPending}
          disabled={!selectedMappingId}
        />

        {/* Active job controls */}
        {activeJob && ['running', 'paused'].includes(activeJob.status) && (
          <div className="bg-secondary border border-border rounded-lg p-4 space-y-2">
            <div className="text-xs font-medium text-muted-foreground mb-3">Controls</div>
            <div className="flex gap-2">
              {activeJob.status === 'running' ? (
                <button
                  onClick={pause}
                  className="flex items-center gap-1.5 flex-1 justify-center px-3 py-2 text-sm border border-border rounded-md hover:bg-background transition-colors"
                >
                  <Pause className="w-3.5 h-3.5" />
                  Pause
                </button>
              ) : (
                <button
                  onClick={resume}
                  className="flex items-center gap-1.5 flex-1 justify-center px-3 py-2 text-sm bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />
                  Resume
                </button>
              )}
              <button
                onClick={cancel}
                className="flex items-center gap-1.5 px-3 py-2 text-sm border border-destructive/50 text-destructive rounded-md hover:bg-destructive/10 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Right: Progress + History */}
      <div className="flex-1 min-w-0 space-y-4">
        {/* Active job progress */}
        {activeJob && (
          <ProgressPanel job={activeJob} />
        )}

        {/* History */}
        <div>
          <h2 className="text-sm font-semibold mb-3">Migration History</h2>
          {jobs.length === 0 ? (
            <div className="text-sm text-muted-foreground text-center py-8">No migrations yet.</div>
          ) : (
            <div className="space-y-2">
              {jobs.map(job => (
                <JobHistoryRow
                  key={job.id}
                  job={job}
                  isActive={job.id === activeJobId}
                  onSelect={() => setActiveJobId(job.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function JobHistoryRow({ job, isActive, onSelect }: { job: MigrationJob; isActive: boolean; onSelect: () => void }) {
  const statusColors: Record<string, string> = {
    pending: 'text-muted-foreground',
    running: 'text-blue-400',
    completed: 'text-green-400',
    failed: 'text-destructive',
    paused: 'text-yellow-400',
    cancelled: 'text-muted-foreground',
  };

  const { data: errors } = useMigrationErrors(job.id);

  const exportCsv = () => {
    if (!errors?.data.length) return;
    const header = 'rowIndex,sourceTable,error\n';
    const rows = errors.data
      .map(e => `${e.rowIndex},"${e.sourceTable}","${e.error.replace(/"/g, '""')}"`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `migration-${job.id}-errors.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className={`bg-secondary border rounded-lg p-4 cursor-pointer transition-colors ${
        isActive ? 'border-primary/50' : 'border-border hover:border-border/80'
      }`}
      onClick={onSelect}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className={`text-xs font-medium uppercase ${statusColors[job.status]}`}>
            {job.status}
          </span>
          {job.options.dryRun && (
            <span className="text-xs bg-yellow-400/10 text-yellow-400 px-1.5 py-0.5 rounded">Dry Run</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {job.progress.failedRows > 0 && (
            <button
              onClick={e => { e.stopPropagation(); exportCsv(); }}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <Download className="w-3 h-3" />
              Export errors
            </button>
          )}
          <span className="text-xs text-muted-foreground">
            {new Date(job.createdAt).toLocaleString()}
          </span>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
        <span>{job.progress.processedRows.toLocaleString()} processed</span>
        {job.progress.failedRows > 0 && (
          <span className="text-destructive">{job.progress.failedRows} failed</span>
        )}
        {job.status === 'completed' && (
          <span className="text-green-400">{job.progress.successRows.toLocaleString()} succeeded</span>
        )}
      </div>
    </div>
  );
}

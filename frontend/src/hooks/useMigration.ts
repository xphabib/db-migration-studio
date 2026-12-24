import { useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { migrationsApi } from '../api/client';
import type { MigrationOptions, MigrationProgress } from '../types';
import { useMigrationStore } from '../stores/migrationStore';
import { toast } from 'sonner';

export function useMigrations() {
  return useQuery({
    queryKey: ['migrations'],
    queryFn: migrationsApi.list,
    refetchInterval: 5000,
  });
}

export function useMigrationJob(id: string | null) {
  return useQuery({
    queryKey: ['migrations', id],
    queryFn: () => migrationsApi.get(id!),
    enabled: !!id,
    refetchInterval: 2000,
  });
}

export function useStartMigration() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ mappingId, options }: { mappingId: string; options: Partial<MigrationOptions> }) =>
      migrationsApi.start(mappingId, options),
    onSuccess: job => {
      qc.invalidateQueries({ queryKey: ['migrations'] });
      useMigrationStore.getState().updateJob(job);
      toast.success('Migration started');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useSSEProgress(jobId: string | null) {
  const updateProgress = useMigrationStore(s => s.updateProgress);
  const updateJob = useMigrationStore(s => s.updateJob);
  const esRef = useRef<EventSource | null>(null);
  const qc = useQueryClient();

  useEffect(() => {
    if (!jobId) return;

    const es = new EventSource(`/api/migrations/${jobId}/progress`);
    esRef.current = es;

    es.onmessage = e => {
      try {
        const progress: MigrationProgress = JSON.parse(e.data);
        updateProgress(jobId, progress);
        if (progress.percentage >= 100) {
          qc.invalidateQueries({ queryKey: ['migrations', jobId] });
        }
      } catch {
        // ignore parse errors
      }
    };

    es.onerror = () => {
      es.close();
    };

    return () => {
      es.close();
    };
  }, [jobId, updateProgress, updateJob, qc]);
}

export function useMigrationErrors(jobId: string | null, page = 1) {
  return useQuery({
    queryKey: ['migrations', jobId, 'errors', page],
    queryFn: () => migrationsApi.errors(jobId!, page),
    enabled: !!jobId,
  });
}

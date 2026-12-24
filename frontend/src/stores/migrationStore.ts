import { create } from 'zustand';
import type { MigrationJob } from '../types';
import { migrationsApi } from '../api/client';

interface MigrationStore {
  jobs: MigrationJob[];
  activeJob: MigrationJob | null;
  loading: boolean;

  fetch: () => Promise<void>;
  setActiveJob: (job: MigrationJob | null) => void;
  updateJob: (job: MigrationJob) => void;
  updateProgress: (id: string, progress: MigrationJob['progress']) => void;
}

export const useMigrationStore = create<MigrationStore>(set => ({
  jobs: [],
  activeJob: null,
  loading: false,

  fetch: async () => {
    set({ loading: true });
    try {
      const jobs = await migrationsApi.list();
      set({ jobs, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  setActiveJob: job => set({ activeJob: job }),

  updateJob: job =>
    set(state => ({
      jobs: state.jobs.map(j => (j.id === job.id ? job : j)),
      activeJob: state.activeJob?.id === job.id ? job : state.activeJob,
    })),

  updateProgress: (id, progress) =>
    set(state => ({
      jobs: state.jobs.map(j => (j.id === id ? { ...j, progress } : j)),
      activeJob:
        state.activeJob?.id === id ? { ...state.activeJob, progress } : state.activeJob,
    })),
}));

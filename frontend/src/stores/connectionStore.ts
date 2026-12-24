import { create } from 'zustand';
import type { DbConnection } from '../types';
import { connectionsApi } from '../api/client';

interface ConnectionStore {
  connections: DbConnection[];
  loading: boolean;
  fetch: () => Promise<void>;
  add: (conn: DbConnection) => void;
  remove: (id: string) => void;
  updateStatus: (id: string, status: DbConnection['status']) => void;
}

export const useConnectionStore = create<ConnectionStore>(set => ({
  connections: [],
  loading: false,

  fetch: async () => {
    set({ loading: true });
    try {
      const connections = await connectionsApi.list();
      set({ connections, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  add: conn =>
    set(state => ({ connections: [conn, ...state.connections] })),

  remove: id =>
    set(state => ({ connections: state.connections.filter(c => c.id !== id) })),

  updateStatus: (id, status) =>
    set(state => ({
      connections: state.connections.map(c => (c.id === id ? { ...c, status } : c)),
    })),
}));

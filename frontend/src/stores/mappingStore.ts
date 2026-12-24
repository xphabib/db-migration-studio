import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import type {
  MigrationMapping,
  TableGroup,
  FieldMapping,
  TransformRule,
} from '../types';
import { mappingsApi } from '../api/client';

interface MappingStore {
  mappings: MigrationMapping[];
  activeMapping: MigrationMapping | null;
  loading: boolean;
  saving: boolean;

  fetch: () => Promise<void>;
  loadMapping: (id: string) => Promise<void>;
  setActiveMapping: (mapping: MigrationMapping) => void;
  createMapping: (name: string, srcId: string, dstId: string) => Promise<MigrationMapping>;
  saveMapping: () => Promise<void>;
  deleteMapping: (id: string) => Promise<void>;

  // Table group operations
  addTableGroup: () => void;
  addSourceTable: (groupId: string, tableName: string) => void;
  addDestTable: (groupId: string, tableName: string) => void;
  removeSourceTable: (groupId: string, tableName: string) => void;
  removeDestTable: (groupId: string, tableName: string) => void;
  setExecutionOrder: (groupId: string, order: string[]) => void;

  // Field mapping operations
  addFieldMapping: (groupId: string, fm: Omit<FieldMapping, 'id'>) => void;
  removeFieldMapping: (groupId: string, fieldMappingId: string) => void;
  updateTransform: (groupId: string, fieldMappingId: string, transform: TransformRule | undefined) => void;
  updateFieldMapping: (groupId: string, fieldMappingId: string, patch: Partial<FieldMapping>) => void;

  // Name
  setMappingName: (name: string) => void;
}

export const useMappingStore = create<MappingStore>((set, get) => ({
  mappings: [],
  activeMapping: null,
  loading: false,
  saving: false,

  fetch: async () => {
    set({ loading: true });
    try {
      const mappings = await mappingsApi.list();
      set({ mappings, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  loadMapping: async (id: string) => {
    set({ loading: true });
    try {
      const mapping = await mappingsApi.get(id);
      set({ activeMapping: mapping, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  setActiveMapping: mapping => set({ activeMapping: mapping }),

  createMapping: async (name, srcId, dstId) => {
    const mapping = await mappingsApi.create({
      name,
      sourceConnectionId: srcId,
      destinationConnectionId: dstId,
      tableGroups: [],
    });
    set(state => ({ mappings: [mapping, ...state.mappings], activeMapping: mapping }));
    return mapping;
  },

  saveMapping: async () => {
    const { activeMapping } = get();
    if (!activeMapping) return;
    set({ saving: true });
    try {
      const updated = await mappingsApi.update(activeMapping.id, activeMapping);
      set(state => ({
        activeMapping: updated,
        mappings: state.mappings.map(m => (m.id === updated.id ? updated : m)),
        saving: false,
      }));
    } catch {
      set({ saving: false });
    }
  },

  deleteMapping: async (id: string) => {
    await mappingsApi.delete(id);
    set(state => ({
      mappings: state.mappings.filter(m => m.id !== id),
      activeMapping: state.activeMapping?.id === id ? null : state.activeMapping,
    }));
  },

  setMappingName: name =>
    set(state => ({
      activeMapping: state.activeMapping ? { ...state.activeMapping, name } : null,
    })),

  addTableGroup: () =>
    set(state => {
      if (!state.activeMapping) return state;
      const group: TableGroup = {
        id: uuidv4(),
        sourceTables: [],
        destinationTables: [],
        fieldMappings: [],
        joinConditions: [],
        executionOrder: [],
      };
      return {
        activeMapping: {
          ...state.activeMapping,
          tableGroups: [...state.activeMapping.tableGroups, group],
        },
      };
    }),

  addSourceTable: (groupId, tableName) =>
    set(state => ({
      activeMapping: state.activeMapping
        ? {
            ...state.activeMapping,
            tableGroups: state.activeMapping.tableGroups.map(g =>
              g.id !== groupId
                ? g
                : { ...g, sourceTables: [...g.sourceTables, tableName] }
            ),
          }
        : null,
    })),

  addDestTable: (groupId, tableName) =>
    set(state => ({
      activeMapping: state.activeMapping
        ? {
            ...state.activeMapping,
            tableGroups: state.activeMapping.tableGroups.map(g =>
              g.id !== groupId
                ? g
                : {
                    ...g,
                    destinationTables: [...g.destinationTables, tableName],
                    executionOrder: [...g.executionOrder, tableName],
                  }
            ),
          }
        : null,
    })),

  removeSourceTable: (groupId, tableName) =>
    set(state => ({
      activeMapping: state.activeMapping
        ? {
            ...state.activeMapping,
            tableGroups: state.activeMapping.tableGroups.map(g =>
              g.id !== groupId
                ? g
                : {
                    ...g,
                    sourceTables: g.sourceTables.filter(t => t !== tableName),
                    fieldMappings: g.fieldMappings.filter(fm => fm.sourceTable !== tableName),
                  }
            ),
          }
        : null,
    })),

  removeDestTable: (groupId, tableName) =>
    set(state => ({
      activeMapping: state.activeMapping
        ? {
            ...state.activeMapping,
            tableGroups: state.activeMapping.tableGroups.map(g =>
              g.id !== groupId
                ? g
                : {
                    ...g,
                    destinationTables: g.destinationTables.filter(t => t !== tableName),
                    executionOrder: g.executionOrder.filter(t => t !== tableName),
                    fieldMappings: g.fieldMappings.filter(fm => fm.destinationTable !== tableName),
                  }
            ),
          }
        : null,
    })),

  setExecutionOrder: (groupId, order) =>
    set(state => ({
      activeMapping: state.activeMapping
        ? {
            ...state.activeMapping,
            tableGroups: state.activeMapping.tableGroups.map(g =>
              g.id !== groupId ? g : { ...g, executionOrder: order }
            ),
          }
        : null,
    })),

  addFieldMapping: (groupId, fm) =>
    set(state => ({
      activeMapping: state.activeMapping
        ? {
            ...state.activeMapping,
            tableGroups: state.activeMapping.tableGroups.map(g =>
              g.id !== groupId
                ? g
                : { ...g, fieldMappings: [...g.fieldMappings, { id: uuidv4(), ...fm }] }
            ),
          }
        : null,
    })),

  removeFieldMapping: (groupId, fieldMappingId) =>
    set(state => ({
      activeMapping: state.activeMapping
        ? {
            ...state.activeMapping,
            tableGroups: state.activeMapping.tableGroups.map(g =>
              g.id !== groupId
                ? g
                : { ...g, fieldMappings: g.fieldMappings.filter(fm => fm.id !== fieldMappingId) }
            ),
          }
        : null,
    })),

  updateTransform: (groupId, fieldMappingId, transform) =>
    set(state => ({
      activeMapping: state.activeMapping
        ? {
            ...state.activeMapping,
            tableGroups: state.activeMapping.tableGroups.map(g =>
              g.id !== groupId
                ? g
                : {
                    ...g,
                    fieldMappings: g.fieldMappings.map(fm =>
                      fm.id !== fieldMappingId ? fm : { ...fm, transformation: transform }
                    ),
                  }
            ),
          }
        : null,
    })),

  updateFieldMapping: (groupId, fieldMappingId, patch) =>
    set(state => ({
      activeMapping: state.activeMapping
        ? {
            ...state.activeMapping,
            tableGroups: state.activeMapping.tableGroups.map(g =>
              g.id !== groupId
                ? g
                : {
                    ...g,
                    fieldMappings: g.fieldMappings.map(fm =>
                      fm.id !== fieldMappingId ? fm : { ...fm, ...patch }
                    ),
                  }
            ),
          }
        : null,
    })),
}));

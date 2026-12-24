import axios from 'axios';
import type {
  ApiResponse,
  DbConnection,
  CreateConnectionDto,
  TableSchema,
  MigrationMapping,
  ValidationResult,
  MigrationJob,
  PaginatedErrors,
  MigrationOptions,
} from '../types';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.response.use(
  res => res,
  err => {
    const message = err.response?.data?.error?.message ?? err.message;
    return Promise.reject(new Error(message));
  }
);

function data<T>(res: { data: ApiResponse<T> }): T {
  return res.data.data;
}

// ── Connections ──────────────────────────────────────────────────
export const connectionsApi = {
  list: () => api.get<ApiResponse<DbConnection[]>>('/connections').then(data),
  get: (id: string) => api.get<ApiResponse<DbConnection>>(`/connections/${id}`).then(data),
  create: (dto: CreateConnectionDto) =>
    api.post<ApiResponse<DbConnection>>('/connections', dto).then(data),
  delete: (id: string) => api.delete(`/connections/${id}`),
  test: (id: string) =>
    api.post<ApiResponse<{ success: boolean; message: string }>>(`/connections/${id}/test`).then(data),
};

// ── Schema ────────────────────────────────────────────────────────
export const schemaApi = {
  tables: (connectionId: string) =>
    api.get<ApiResponse<string[]>>(`/schema/${connectionId}/tables`).then(data),
  tableSchema: (connectionId: string, tableName: string) =>
    api.get<ApiResponse<TableSchema>>(`/schema/${connectionId}/tables/${tableName}`).then(data),
  tableCount: (connectionId: string, tableName: string) =>
    api.get<ApiResponse<{ count: number }>>(`/schema/${connectionId}/tables/${tableName}/count`).then(data),
};

// ── Mappings ──────────────────────────────────────────────────────
export const mappingsApi = {
  list: () => api.get<ApiResponse<MigrationMapping[]>>('/mappings').then(data),
  get: (id: string) => api.get<ApiResponse<MigrationMapping>>(`/mappings/${id}`).then(data),
  create: (dto: Partial<MigrationMapping>) =>
    api.post<ApiResponse<MigrationMapping>>('/mappings', dto).then(data),
  update: (id: string, dto: Partial<MigrationMapping>) =>
    api.put<ApiResponse<MigrationMapping>>(`/mappings/${id}`, dto).then(data),
  delete: (id: string) => api.delete(`/mappings/${id}`),
  validate: (id: string) =>
    api.post<ApiResponse<ValidationResult>>(`/mappings/${id}/validate`).then(data),
};

// ── Migrations ────────────────────────────────────────────────────
export const migrationsApi = {
  list: () => api.get<ApiResponse<MigrationJob[]>>('/migrations').then(data),
  get: (id: string) => api.get<ApiResponse<MigrationJob>>(`/migrations/${id}`).then(data),
  start: (mappingId: string, options: Partial<MigrationOptions>) =>
    api.post<ApiResponse<MigrationJob>>('/migrations', { mappingId, options }).then(data),
  pause: (id: string) => api.post(`/migrations/${id}/pause`),
  resume: (id: string) => api.post(`/migrations/${id}/resume`),
  cancel: (id: string) => api.post(`/migrations/${id}/cancel`),
  errors: (id: string, page = 1, pageSize = 50) =>
    api.get<ApiResponse<PaginatedErrors>>(`/migrations/${id}/errors`, { params: { page, pageSize } }).then(data),
};

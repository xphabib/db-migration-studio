import { useQuery } from '@tanstack/react-query';
import { schemaApi } from '../api/client';

export function useTables(connectionId: string | null) {
  return useQuery({
    queryKey: ['schema', 'tables', connectionId],
    queryFn: () => schemaApi.tables(connectionId!),
    enabled: !!connectionId,
  });
}

export function useTableSchema(connectionId: string | null, tableName: string | null) {
  return useQuery({
    queryKey: ['schema', 'table', connectionId, tableName],
    queryFn: () => schemaApi.tableSchema(connectionId!, tableName!),
    enabled: !!connectionId && !!tableName,
  });
}

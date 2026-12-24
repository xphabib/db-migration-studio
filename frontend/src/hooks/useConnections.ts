import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { connectionsApi } from '../api/client';
import type { CreateConnectionDto } from '../types';
import { toast } from 'sonner';

export function useConnections() {
  return useQuery({
    queryKey: ['connections'],
    queryFn: connectionsApi.list,
  });
}

export function useCreateConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateConnectionDto) => connectionsApi.create(dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['connections'] });
      toast.success('Connection created');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useDeleteConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => connectionsApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['connections'] });
      toast.success('Connection deleted');
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useTestConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => connectionsApi.test(id),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['connections'] });
      if (result.success) {
        toast.success('Connection test passed');
      } else {
        toast.error(`Connection test failed: ${result.message}`);
      }
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

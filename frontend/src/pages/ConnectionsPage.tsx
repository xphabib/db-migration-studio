import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useConnections, useCreateConnection, useDeleteConnection, useTestConnection } from '../hooks/useConnections';
import { ConnectionCard } from '../components/connection/ConnectionCard';
import { ConnectionForm } from '../components/connection/ConnectionForm';
import type { CreateConnectionDto } from '../types';

export function ConnectionsPage() {
  const [showForm, setShowForm] = useState(false);
  const { data: connections = [], isLoading } = useConnections();
  const createMutation = useCreateConnection();
  const deleteMutation = useDeleteConnection();
  const testMutation = useTestConnection();

  const handleCreate = async (dto: CreateConnectionDto) => {
    await createMutation.mutateAsync(dto);
    setShowForm(false);
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold">Connections</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage source and destination database connections
          </p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Connection
        </button>
      </div>

      {showForm && (
        <div className="mb-6">
          <ConnectionForm
            onSubmit={handleCreate}
            onCancel={() => setShowForm(false)}
            loading={createMutation.isPending}
          />
        </div>
      )}

      {isLoading ? (
        <div className="text-muted-foreground text-sm">Loading connections...</div>
      ) : connections.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p>No connections yet.</p>
          <p className="text-sm mt-1">Add a source or destination database to get started.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {connections.map(conn => (
            <ConnectionCard
              key={conn.id}
              connection={conn}
              onDelete={() => deleteMutation.mutate(conn.id)}
              onTest={() => testMutation.mutate(conn.id)}
              testing={testMutation.isPending && testMutation.variables === conn.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}

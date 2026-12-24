import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Save, CheckSquare, Plus, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { useMappingStore } from '../stores/mappingStore';
import { useConnections } from '../hooks/useConnections';
import { useQuery, useMutation } from '@tanstack/react-query';
import { mappingsApi } from '../api/client';
import { MappingCanvas } from '../components/mapper/MappingCanvas';
import type { MigrationMapping } from '../types';

export function MappingPage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { data: connections = [] } = useConnections();
  const { activeMapping, loadMapping, createMapping, saveMapping, setMappingName, saving } =
    useMappingStore();
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSrcId, setNewSrcId] = useState('');
  const [newDstId, setNewDstId] = useState('');

  const { data: allMappings, isLoading } = useQuery({
    queryKey: ['mappings'],
    queryFn: mappingsApi.list,
  });

  useEffect(() => {
    if (id) {
      loadMapping(id);
    }
  }, [id, loadMapping]);

  const validateMutation = useMutation({
    mutationFn: (mappingId: string) => mappingsApi.validate(mappingId),
    onSuccess: result => {
      if (result.valid) {
        toast.success('Mapping is valid — no type conflicts found');
      } else {
        const errors = result.issues.filter(i => i.status === 'incompatible').length;
        const warns = result.issues.filter(i => i.status === 'warn').length;
        toast.warning(`${errors} incompatible, ${warns} warnings found`);
      }
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleCreate = async () => {
    if (!newName || !newSrcId || !newDstId) return;
    const m = await createMapping(newName, newSrcId, newDstId);
    setShowNewDialog(false);
    navigate(`/mappings/${m.id}`);
  };

  if (!id && !showNewDialog) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-xl font-semibold">Mappings</h1>
          <button
            onClick={() => setShowNewDialog(true)}
            className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Mapping
          </button>
        </div>
        {isLoading ? (
          <div className="text-muted-foreground text-sm">Loading...</div>
        ) : !allMappings?.length ? (
          <div className="text-center py-16 text-muted-foreground">
            <p>No mappings yet.</p>
            <p className="text-sm mt-1">Create a mapping to define how data flows between databases.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {allMappings.map(m => (
              <MappingListCard key={m.id} mapping={m} />
            ))}
          </div>
        )}
      </div>
    );
  }

  if (showNewDialog) {
    return (
      <div className="p-6 max-w-lg">
        <h1 className="text-xl font-semibold mb-6">New Mapping</h1>
        <div className="bg-secondary border border-border rounded-lg p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Name</label>
            <input
              className="w-full bg-background border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="My Migration"
              value={newName}
              onChange={e => setNewName(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Source Connection</label>
            <select
              className="w-full bg-background border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
              value={newSrcId}
              onChange={e => setNewSrcId(e.target.value)}
            >
              <option value="">Select source...</option>
              {connections.map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.host}/{c.database})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Destination Connection</label>
            <select
              className="w-full bg-background border border-border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
              value={newDstId}
              onChange={e => setNewDstId(e.target.value)}
            >
              <option value="">Select destination...</option>
              {connections.map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.host}/{c.database})</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setShowNewDialog(false)} className="px-4 py-2 text-sm border border-border rounded-md">Cancel</button>
            <button
              onClick={handleCreate}
              disabled={!newName || !newSrcId || !newDstId}
              className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-md disabled:opacity-50"
            >
              Create
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-2 border-b border-border bg-background shrink-0">
        <button
          onClick={() => navigate('/mappings')}
          className="p-1.5 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <input
          className="bg-transparent text-sm font-medium focus:outline-none border-b border-transparent focus:border-primary px-1 py-0.5 w-56"
          value={activeMapping?.name ?? ''}
          onChange={e => setMappingName(e.target.value)}
          placeholder="Mapping name..."
        />
        <div className="flex-1" />
        <button
          onClick={() => activeMapping && validateMutation.mutate(activeMapping.id)}
          disabled={!activeMapping || validateMutation.isPending}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm border border-border rounded-md hover:bg-secondary disabled:opacity-50 transition-colors"
        >
          <CheckSquare className="w-3.5 h-3.5" />
          Validate
        </button>
        <button
          onClick={saveMapping}
          disabled={!activeMapping || saving}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>

      {/* Canvas */}
      {activeMapping && (
        <MappingCanvas mapping={activeMapping} />
      )}
    </div>
  );
}

function MappingListCard({ mapping }: { mapping: MigrationMapping }) {
  const navigate = useNavigate();
  const { deleteMapping } = useMappingStore();

  return (
    <div
      className="bg-secondary border border-border rounded-lg p-4 cursor-pointer hover:border-primary/50 transition-colors"
      onClick={() => navigate(`/mappings/${mapping.id}`)}
    >
      <div className="font-medium text-sm mb-1">{mapping.name}</div>
      <div className="text-xs text-muted-foreground">
        {mapping.tableGroups.length} table group{mapping.tableGroups.length !== 1 ? 's' : ''}
      </div>
      <div className="flex justify-end mt-3">
        <button
          onClick={e => { e.stopPropagation(); deleteMapping(mapping.id); }}
          className="text-xs text-muted-foreground hover:text-destructive transition-colors"
        >
          Delete
        </button>
      </div>
    </div>
  );
}

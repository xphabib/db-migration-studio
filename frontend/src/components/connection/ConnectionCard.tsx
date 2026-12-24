import { Trash2, RefreshCw, CheckCircle, XCircle, Circle } from 'lucide-react';
import type { DbConnection } from '../../types';

interface Props {
  connection: DbConnection;
  onDelete: () => void;
  onTest: () => void;
  testing: boolean;
}

const statusConfig = {
  connected: { icon: CheckCircle, color: 'text-green-400', label: 'Connected' },
  failed: { icon: XCircle, color: 'text-destructive', label: 'Failed' },
  untested: { icon: Circle, color: 'text-muted-foreground', label: 'Untested' },
};

export function ConnectionCard({ connection, onDelete, onTest, testing }: Props) {
  const { icon: Icon, color, label } = statusConfig[connection.status];

  return (
    <div className="bg-secondary border border-border rounded-lg p-4">
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm">{connection.name}</span>
            <span className="text-xs bg-muted px-1.5 py-0.5 rounded text-muted-foreground uppercase tracking-wide">
              {connection.type === 'postgresql' ? 'PG' : 'MySQL'}
            </span>
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            {connection.host}:{connection.port} / {connection.database}
          </div>
        </div>
        <Icon className={`w-4 h-4 mt-0.5 ${color}`} />
      </div>

      <div className="text-xs text-muted-foreground mb-3">
        User: <span className="text-foreground">{connection.username}</span>
        {connection.ssl && (
          <span className="ml-2 text-blue-400">SSL</span>
        )}
      </div>

      <div className="flex items-center justify-between">
        <span className={`text-xs ${color}`}>{label}</span>
        <div className="flex items-center gap-2">
          <button
            onClick={onTest}
            disabled={testing}
            title="Test connection"
            className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={onDelete}
            title="Delete connection"
            className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-destructive transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

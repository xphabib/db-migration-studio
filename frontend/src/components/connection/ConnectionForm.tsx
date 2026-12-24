import { useState } from 'react';
import type { CreateConnectionDto } from '../../types';

interface Props {
  onSubmit: (dto: CreateConnectionDto) => void;
  onCancel: () => void;
  loading: boolean;
}

const defaultPorts: Record<string, number> = {
  mysql: 3306,
  postgresql: 5432,
};

export function ConnectionForm({ onSubmit, onCancel, loading }: Props) {
  const [form, setForm] = useState<CreateConnectionDto>({
    name: '',
    type: 'postgresql',
    host: 'localhost',
    port: 5432,
    database: '',
    username: '',
    password: '',
    ssl: false,
  });

  const set = (k: keyof CreateConnectionDto, v: unknown) =>
    setForm(f => ({ ...f, [k]: v }));

  const handleTypeChange = (type: 'mysql' | 'postgresql') => {
    setForm(f => ({ ...f, type, port: defaultPorts[type] }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(form);
  };

  const inputClass =
    'w-full bg-secondary border border-border rounded-md px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-primary text-foreground placeholder-muted-foreground';
  const labelClass = 'block text-xs font-medium text-muted-foreground mb-1';

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-secondary border border-border rounded-lg p-5"
    >
      <h2 className="text-sm font-semibold mb-4">New Connection</h2>

      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <label className={labelClass}>Name</label>
          <input
            className={inputClass}
            placeholder="My Database"
            value={form.name}
            onChange={e => set('name', e.target.value)}
            required
          />
        </div>

        <div>
          <label className={labelClass}>Type</label>
          <select
            className={inputClass}
            value={form.type}
            onChange={e => handleTypeChange(e.target.value as 'mysql' | 'postgresql')}
          >
            <option value="postgresql">PostgreSQL</option>
            <option value="mysql">MySQL</option>
          </select>
        </div>

        <div>
          <label className={labelClass}>Port</label>
          <input
            className={inputClass}
            type="number"
            value={form.port}
            onChange={e => set('port', parseInt(e.target.value, 10))}
            required
          />
        </div>

        <div className="col-span-2">
          <label className={labelClass}>Host</label>
          <input
            className={inputClass}
            placeholder="localhost"
            value={form.host}
            onChange={e => set('host', e.target.value)}
            required
          />
        </div>

        <div>
          <label className={labelClass}>Database</label>
          <input
            className={inputClass}
            placeholder="mydb"
            value={form.database}
            onChange={e => set('database', e.target.value)}
            required
          />
        </div>

        <div>
          <label className={labelClass}>Username</label>
          <input
            className={inputClass}
            placeholder="root"
            value={form.username}
            onChange={e => set('username', e.target.value)}
            required
          />
        </div>

        <div className="col-span-2">
          <label className={labelClass}>Password</label>
          <input
            className={inputClass}
            type="password"
            placeholder="••••••••"
            value={form.password}
            onChange={e => set('password', e.target.value)}
            required
          />
        </div>

        <div className="col-span-2 flex items-center gap-2">
          <input
            id="ssl"
            type="checkbox"
            checked={form.ssl}
            onChange={e => set('ssl', e.target.checked)}
            className="rounded border-border"
          />
          <label htmlFor="ssl" className="text-sm text-muted-foreground cursor-pointer">
            Use SSL
          </label>
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-5">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm rounded-md border border-border hover:bg-secondary transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {loading ? 'Saving...' : 'Save Connection'}
        </button>
      </div>
    </form>
  );
}

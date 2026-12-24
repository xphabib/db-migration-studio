import { Outlet, NavLink } from 'react-router-dom';
import { Database, GitMerge, Play } from 'lucide-react';

export function Layout() {
  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
      isActive
        ? 'bg-primary/20 text-primary'
        : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
    }`;

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <aside className="w-56 border-r border-border flex flex-col p-4 gap-1 shrink-0">
        <div className="flex items-center gap-2 mb-6 px-2">
          <Database className="w-5 h-5 text-primary" />
          <span className="font-semibold text-sm">Migration Studio</span>
        </div>
        <NavLink to="/connections" className={navClass}>
          <Database className="w-4 h-4" />
          Connections
        </NavLink>
        <NavLink to="/mappings" className={navClass}>
          <GitMerge className="w-4 h-4" />
          Mappings
        </NavLink>
        <NavLink to="/migrations" className={navClass}>
          <Play className="w-4 h-4" />
          Migrations
        </NavLink>
      </aside>
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}

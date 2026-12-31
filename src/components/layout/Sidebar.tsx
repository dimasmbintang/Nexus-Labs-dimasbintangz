import React from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Layers,
  Cpu,
  Compass,
  X,
  FileDown,
  Database,
  Search,
  GraduationCap,
  Sun,
  Moon,
} from 'lucide-react';
import { DashboardMetrics } from '../../types/nexus';
import { Theme } from '../../hooks/useTheme';

export type ActiveModule = 'command' | 'knowledge' | 'academic' | 'projects' | 'ai' | 'career';

interface SidebarProps {
  activeModule: ActiveModule;
  onSelectModule: (module: ActiveModule) => void;
  isOpen: boolean;
  onClose: () => void;
  metrics?: DashboardMetrics;
  onOpenSearch: () => void;
  onOpenExportImport: () => void;
  theme: Theme;
  onToggleTheme: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  isOpen,
  onClose,
  metrics,
  onOpenSearch,
  onOpenExportImport,
  theme,
  onToggleTheme,
}) => {
  const navItems = [
    {
      id: 'command' as ActiveModule,
      label: 'Command Center',
      icon: LayoutDashboard,
      badge: metrics ? `${metrics.pendingTasks} tasks` : undefined,
    },
    {
      id: 'knowledge' as ActiveModule,
      label: 'Knowledge Lab',
      icon: BookOpen,
      badge: metrics ? `${metrics.totalNotes} notes` : undefined,
    },
    {
      id: 'academic' as ActiveModule,
      label: 'Academic Lab',
      icon: GraduationCap,
      badge: metrics?.totalMatkul !== undefined ? `${metrics.totalMatkul} matkul` : undefined,
    },
    {
      id: 'projects' as ActiveModule,
      label: 'Project Lab',
      icon: Layers,
      badge: metrics ? `${metrics.activeProjects} active` : undefined,
    },
    {
      id: 'ai' as ActiveModule,
      label: 'AI Studio',
      icon: Cpu,
      badge: '6 Copilots',
    },
    {
      id: 'career' as ActiveModule,
      label: 'Career & Opportunities',
      icon: Compass,
      badge: metrics ? `${metrics.activeOpportunities} active` : undefined,
    },
  ];

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 dark:bg-black/70 backdrop-blur-xs md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 md:w-72 bg-white dark:bg-[#090D16] border-r border-slate-200 dark:border-slate-800/80 flex flex-col transition-transform duration-200 ease-out md:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Workspace Brand Header */}
        <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200 dark:border-slate-800/80 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-600/10 dark:bg-blue-600/20 border border-blue-600/25 dark:border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-400 font-bold text-sm tracking-widest">
              NX
            </div>
            <div>
              <h1 className="font-bold text-base tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
                NEXUS LAB
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">Physics & Tech Workspace</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="md:hidden p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Global Quick Action / Search bar */}
        <div className="px-4 pt-4 pb-2">
          <button
            onClick={onOpenSearch}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-900/80 hover:bg-slate-200/80 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-slate-500 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
              <span>Universal Search</span>
            </div>
            <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-slate-950 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-800 rounded">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Navigation Modules */}
        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
          <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono">
            Core Modules
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectModule(item.id);
                  onClose();
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer text-left ${
                  isActive
                    ? 'bg-blue-50 dark:bg-blue-600/15 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-500/20'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900/60 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </div>
                {item.badge && (
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0 ml-2">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Theme Switcher + Database & Storage Status Bar */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-950/40 space-y-3">
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
            aria-label="Ganti tema gelap atau cerah"
          >
            <span className="flex items-center gap-2 font-medium">
              {theme === 'dark' ? (
                <Moon className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-500" />
              )}
              <span>Tema: {theme === 'dark' ? 'Gelap' : 'Cerah'}</span>
            </span>
            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
              {theme === 'dark' ? 'Switch Light' : 'Switch Dark'}
            </span>
          </button>

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span className="font-mono text-[11px]">SQLite Storage</span>
            </div>
            <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">WAL Active</span>
          </div>

          <button
            onClick={onOpenExportImport}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>Workspace Backup / Sync</span>
          </button>
        </div>
      </aside>
    </>
  );
};

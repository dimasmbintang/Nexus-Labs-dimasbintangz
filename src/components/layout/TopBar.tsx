import React from 'react';
import { Menu, Search, Plus, Download, Sun, Moon } from 'lucide-react';
import { ActiveModule } from './Sidebar';
import { Theme } from '../../hooks/useTheme';

interface TopBarProps {
  activeModule: ActiveModule;
  onOpenSidebar: () => void;
  onOpenSearch: () => void;
  onQuickNewItem: () => void;
  onExport: () => void;
  theme: Theme;
  onToggleTheme: () => void;
}

const MODULE_TITLES: Record<ActiveModule, { label: string; path: string }> = {
  command: { label: 'Command Center', path: 'Overview' },
  knowledge: { label: 'Knowledge Lab', path: 'Research Notes' },
  academic: { label: 'Academic Lab', path: 'Matkul & Rumus' },
  projects: { label: 'Project Lab', path: 'Active Repositories' },
  ai: { label: 'AI Studio', path: 'Gemini Copilots' },
  career: { label: 'Career & Opportunities', path: 'Pipeline & Skills' },
};

export const TopBar: React.FC<TopBarProps> = ({
  activeModule,
  onOpenSidebar,
  onOpenSearch,
  onQuickNewItem,
  onExport,
  theme,
  onToggleTheme,
}) => {
  const current = MODULE_TITLES[activeModule];

  return (
    <header className="h-16 px-4 md:px-8 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#090D16]/90 backdrop-blur-md sticky top-0 z-30 flex items-center justify-between gap-4">
      {/* Zone 1: Mobile toggle & Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenSidebar}
          className="md:hidden p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 focus:outline-none cursor-pointer"
          aria-label="Open sidebar menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-xs md:text-sm whitespace-nowrap min-w-0">
          <span className="text-slate-500 dark:text-slate-400 font-mono hidden sm:inline">NEXUS</span>
          <span className="text-slate-300 dark:text-slate-600 hidden sm:inline" aria-hidden="true">/</span>
          <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">{current.label}</span>
          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
          <span className="text-slate-500 dark:text-slate-400 font-mono text-xs hidden md:inline">{current.path}</span>
        </div>
      </div>

      {/* Zone 2: Universal Live Search affordance */}
      <div className="hidden sm:flex items-center justify-center flex-1 max-w-md mx-4">
        <button
          onClick={onOpenSearch}
          className="w-full flex items-center justify-between px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900/60 hover:bg-slate-200/70 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-3.5 h-3.5 text-slate-500" />
            <span className="truncate">Search notes, projects, tasks...</span>
          </span>
          <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-slate-950 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-800 rounded">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Zone 3: Theme toggle, Export & Primary Action */}
      <div className="flex items-center gap-2 md:gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          className="p-2 sm:px-2.5 sm:py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-900/80 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          title={theme === 'dark' ? 'Ganti ke mode cerah' : 'Ganti ke mode gelap'}
          aria-label={theme === 'dark' ? 'Ganti ke mode cerah' : 'Ganti ke mode gelap'}
        >
          {theme === 'dark' ? (
            <Sun className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-blue-600" />
          )}
          <span className="hidden lg:inline">{theme === 'dark' ? 'Cerah' : 'Gelap'}</span>
        </button>

        <button
          onClick={onExport}
          className="p-2 sm:px-3 sm:py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-900/80 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          title="Export Workspace JSON"
        >
          <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          <span className="hidden sm:inline">Export</span>
        </button>

        <button
          onClick={onQuickNewItem}
          className="px-3.5 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors flex items-center gap-1.5 shadow-sm shadow-blue-600/20 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Entry</span>
        </button>
      </div>
    </header>
  );
};

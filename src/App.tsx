/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar, ActiveModule } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { CommandCenter } from './components/modules/CommandCenter';
import { KnowledgeLab } from './components/modules/KnowledgeLab';
import { AcademicLab } from './components/modules/AcademicLab';
import { ProjectLab } from './components/modules/ProjectLab';
import { AIStudio } from './components/modules/AIStudio';
import { CareerLab } from './components/modules/CareerLab';
import { QuickSearchModal } from './components/common/QuickSearchModal';
import { ExportImportModal } from './components/common/ExportImportModal';
import { QuickNewItemModal } from './components/common/QuickNewItemModal';
import { api } from './services/api';
import { useTheme } from './hooks/useTheme';
import {
  Note,
  Project,
  Task,
  Skill,
  Opportunity,
  Experience,
  Certificate,
  PromptTemplate,
  OverviewData,
  Matkul,
  Koleksi,
  Rumus,
  Referensi,
  Latihan,
} from './types/nexus';

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [activeModule, setActiveModule] = useState<ActiveModule>('command');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isExportImportOpen, setIsExportImportOpen] = useState(false);
  const [isQuickNewOpen, setIsQuickNewOpen] = useState(false);

  // Core Data States
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [prompts, setPrompts] = useState<PromptTemplate[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [matkul, setMatkul] = useState<Matkul[]>([]);
  const [koleksi, setKoleksi] = useState<Koleksi[]>([]);
  const [rumus, setRumus] = useState<Rumus[]>([]);
  const [referensi, setReferensi] = useState<Referensi[]>([]);
  const [latihan, setLatihan] = useState<Latihan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Cross-module navigation state
  const [attachedNoteForAI, setAttachedNoteForAI] = useState<Note | null>(null);
  const [selectedNoteIdForKnowledge, setSelectedNoteIdForKnowledge] = useState<string | null>(null);
  const [selectedProjectIdForLab, setSelectedProjectIdForLab] = useState<string | null>(null);
  const [careerInitialTab, setCareerInitialTab] = useState<'opportunities' | 'skills' | 'portfolio'>('opportunities');

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    if (type === 'success') {
      setTimeout(() => {
        setToast((prev) => (prev?.text === text ? null : prev));
      }, 3000);
    }
  }, []);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const loadAllData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [
        ovData,
        notesData,
        projectsData,
        skillsData,
        oppsData,
        expData,
        certData,
        promptsData,
        tasksData,
        matkulData,
        koleksiData,
        rumusData,
        referensiData,
        latihanData,
      ] = await Promise.all([
        api.getOverview().catch(() => null),
        api.getNotes().catch(() => []),
        api.getProjects().catch(() => []),
        api.getSkills().catch(() => []),
        api.getOpportunities().catch(() => []),
        api.getExperiences().catch(() => []),
        api.getCertificates().catch(() => []),
        api.getPrompts().catch(() => []),
        api.getTasks().catch(() => []),
        api.getMatkul().catch(() => []),
        api.getKoleksi().catch(() => []),
        api.getRumus().catch(() => []),
        api.getReferensi().catch(() => []),
        api.getLatihan().catch(() => []),
      ]);

      if (ovData) setOverview(ovData);
      setNotes(notesData);
      setProjects(projectsData);
      setSkills(skillsData);
      setOpportunities(oppsData);
      setExperiences(expData);
      setCertificates(certData);
      setPrompts(promptsData);
      setTasks(tasksData);
      setMatkul(matkulData);
      setKoleksi(koleksiData);
      setRumus(rumusData);
      setReferensi(referensiData);
      setLatihan(latihanData);
    } catch (err: any) {
      console.error('Failed to load workspace data:', err);
      setError(err.message || 'Error connecting to NEXUS SQLite server');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Task event handlers with optimistic UI updates
  const handleToggleTask = async (task: Task) => {
    const newStatus = task.status === 'completed' ? 'pending' : 'completed';
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: newStatus } : t)));
    if (overview) {
      setOverview({
        ...overview,
        todayTasks: overview.todayTasks.map((t) => (t.id === task.id ? { ...t, status: newStatus } : t)),
      });
    }

    try {
      await api.updateTask(task.id, { status: newStatus });
      const freshOverview = await api.getOverview();
      setOverview(freshOverview);
    } catch (err: any) {
      notify('error', `Gagal memperbarui tugas: ${err.message}`);
      loadAllData();
    }
  };

  const handleUpdateTask = async (id: string, data: Partial<Task>) => {
    try {
      await api.updateTask(id, data);
      await loadAllData();
      notify('success', 'Tugas berhasil diperbarui.');
    } catch (err: any) {
      notify('error', `Gagal memperbarui tugas: ${err.message}`);
      throw err;
    }
  };

  const handleDeleteTask = async (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    if (overview) {
      setOverview({
        ...overview,
        todayTasks: overview.todayTasks.filter((t) => t.id !== id),
      });
    }

    try {
      await api.deleteTask(id);
      const freshOverview = await api.getOverview();
      setOverview(freshOverview);
      notify('success', 'Tugas dihapus.');
    } catch (err: any) {
      notify('error', `Gagal menghapus tugas: ${err.message}`);
      loadAllData();
    }
  };

  const handleAddTask = async (taskData: Partial<Task>) => {
    try {
      await api.createTask(taskData);
      await loadAllData();
      notify('success', 'Tugas baru ditambahkan.');
    } catch (err: any) {
      notify('error', `Gagal membuat tugas: ${err.message}`);
    }
  };

  const handleExportFromTopBar = async () => {
    try {
      await api.exportWorkspace();
      notify('success', 'Backup JSON berhasil diunduh.');
    } catch (err: any) {
      notify('error', err.message || 'Gagal mengekspor workspace.');
    }
  };

  const handleSelectNoteForAI = (note: Note) => {
    setAttachedNoteForAI(note);
    setActiveModule('ai');
  };

  const handleOpenProject = (projectId: string) => {
    setSelectedProjectIdForLab(projectId);
    setActiveModule('projects');
  };

  const handleOpenOpportunities = () => {
    setCareerInitialTab('opportunities');
    setActiveModule('career');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-150">
      {/* Global Error Banner if server is unreachable */}
      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/80 border-b border-rose-200 dark:border-rose-800 px-4 py-2 text-xs text-rose-700 dark:text-rose-200 flex items-center justify-between z-50">
          <span>{error}</span>
          <button
            onClick={() => loadAllData()}
            className="underline hover:text-rose-900 dark:hover:text-white ml-2 cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* Global Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-[60] px-4 py-2.5 rounded-lg border shadow-lg text-xs flex items-center gap-3 ${
            toast.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/90 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{toast.text}</span>
          <button
            onClick={() => setToast(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer font-mono"
            aria-label="Tutup notifikasi"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Layout Container */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar Navigation */}
        <Sidebar
          activeModule={activeModule}
          onSelectModule={(mod) => setActiveModule(mod)}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          metrics={overview?.metrics}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenExportImport={() => setIsExportImportOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
        />

        {/* Primary Viewport Area (Offset by sidebar on desktop md:ml-64 lg:ml-72) */}
        <div className="flex-1 flex flex-col min-w-0 md:ml-64 lg:ml-72">
          {/* Top Bar Contract (One-row, three-zone) */}
          <TopBar
            activeModule={activeModule}
            onOpenSidebar={() => setIsSidebarOpen(true)}
            onOpenSearch={() => setIsSearchOpen(true)}
            onQuickNewItem={() => setIsQuickNewOpen(true)}
            onExport={handleExportFromTopBar}
            theme={theme}
            onToggleTheme={toggleTheme}
          />

          {/* Module Viewports */}
          <main className="flex-1 overflow-y-auto">
            {activeModule === 'command' && (
              <CommandCenter
                overview={overview}
                tasks={tasks}
                loading={loading}
                onRefresh={loadAllData}
                onToggleTask={handleToggleTask}
                onUpdateTask={handleUpdateTask}
                onDeleteTask={handleDeleteTask}
                onAddTask={handleAddTask}
                onNavigate={(mod) => setActiveModule(mod)}
                onOpenProject={handleOpenProject}
                onOpenOpportunities={handleOpenOpportunities}
              />
            )}

            {activeModule === 'knowledge' && (
              <KnowledgeLab
                notes={notes}
                loading={loading}
                initialNoteId={selectedNoteIdForKnowledge}
                onClearInitialNote={() => setSelectedNoteIdForKnowledge(null)}
                onRefresh={loadAllData}
                onSelectNoteForAI={handleSelectNoteForAI}
              />
            )}

            {activeModule === 'academic' && (
              <AcademicLab
                matkul={matkul}
                koleksi={koleksi}
                rumus={rumus}
                referensi={referensi}
                latihan={latihan}
                loading={loading}
                onRefresh={loadAllData}
              />
            )}

            {activeModule === 'projects' && (
              <ProjectLab
                projects={projects}
                notes={notes}
                loading={loading}
                initialProjectId={selectedProjectIdForLab}
                onClearInitialProject={() => setSelectedProjectIdForLab(null)}
                onRefresh={loadAllData}
                onOpenNote={(noteId) => {
                  setSelectedNoteIdForKnowledge(noteId);
                  setActiveModule('knowledge');
                }}
              />
            )}

            {activeModule === 'ai' && (
              <AIStudio
                notes={notes}
                prompts={prompts}
                initialAttachedNote={attachedNoteForAI}
                onClearInitialNote={() => setAttachedNoteForAI(null)}
                onRefreshPrompts={loadAllData}
              />
            )}

            {activeModule === 'career' && (
              <CareerLab
                skills={skills}
                opportunities={opportunities}
                experiences={experiences}
                certificates={certificates}
                initialTab={careerInitialTab}
                loading={loading}
                onRefresh={loadAllData}
              />
            )}
          </main>
        </div>
      </div>

      {/* Universal Search Modal (Cmd+K) */}
      <QuickSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        notes={notes}
        projects={projects}
        tasks={tasks}
        opportunities={opportunities}
        matkul={matkul}
        koleksi={koleksi}
        rumus={rumus}
        referensi={referensi}
        latihan={latihan}
        onNavigate={(mod) => setActiveModule(mod)}
        onSelectNote={(note) => {
          setSelectedNoteIdForKnowledge(note.id);
          setActiveModule('knowledge');
        }}
        onSelectProject={handleOpenProject}
        onSelectOpportunity={handleOpenOpportunities}
      />

      {/* Workspace JSON Export & SQLite Backup / Restore Modal */}
      <ExportImportModal
        isOpen={isExportImportOpen}
        onClose={() => setIsExportImportOpen(false)}
        onRefreshAll={loadAllData}
      />

      {/* Quick Add Modal */}
      <QuickNewItemModal
        isOpen={isQuickNewOpen}
        onClose={() => setIsQuickNewOpen(false)}
        onRefreshAll={loadAllData}
      />
    </div>
  );
}

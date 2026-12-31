import React, { useState, useEffect } from 'react';
import {
  Layers,
  Plus,
  Github,
  ExternalLink,
  Calendar,
  CheckCircle2,
  Circle,
  FileText,
  Download,
  Trash2,
  Edit2,
  X,
  Target,
  Code2,
} from 'lucide-react';
import { Project, ProjectStatus, ProjectMilestone, Note } from '../../types/nexus';
import { MarkdownView } from '../common/MarkdownView';
import { api } from '../../services/api';

interface ProjectLabProps {
  projects: Project[];
  notes: Note[];
  loading: boolean;
  initialProjectId?: string | null;
  onClearInitialProject?: () => void;
  onRefresh: () => void;
  onOpenNote?: (noteId: string) => void;
}

export const ProjectLab: React.FC<ProjectLabProps> = ({
  projects,
  notes,
  loading,
  initialProjectId,
  onClearInitialProject,
  onRefresh,
  onOpenNote,
}) => {
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form states
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategory, setFormCategory] = useState('Computational Physics');
  const [formStatus, setFormStatus] = useState<ProjectStatus>('in_progress');
  const [formTech, setFormTech] = useState('');
  const [formObjectives, setFormObjectives] = useState('');
  const [formDocumentation, setFormDocumentation] = useState('');
  const [formRepo, setFormRepo] = useState('');
  const [formDemo, setFormDemo] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // New milestone inputs
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newMilestoneDue, setNewMilestoneDue] = useState('');

  const notify = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    if (type === 'success') {
      setTimeout(() => {
        setFeedback((prev) => (prev?.text === text ? null : prev));
      }, 3000);
    }
  };

  useEffect(() => {
    if (initialProjectId && projects.length > 0) {
      const target = projects.find((p) => p.id === initialProjectId);
      if (target) {
        setSelectedProject(target);
        setSelectedStatus('all');
      }
      onClearInitialProject?.();
    }
  }, [initialProjectId, projects, onClearInitialProject]);

  const filteredProjects = projects.filter((p) => {
    if (selectedStatus === 'all') return true;
    return p.status === selectedStatus;
  });

  const handleStartCreate = () => {
    setFormTitle('');
    setFormDescription('');
    setFormCategory('Computational Physics');
    setFormStatus('in_progress');
    setFormTech('');
    setFormObjectives('');
    setFormDocumentation('# Project Overview\n\nDetailed theoretical background, simulation parameters, and validation benchmarks.');
    setFormRepo('');
    setFormDemo('');
    setIsCreating(true);
    setIsEditing(false);
  };

  const handleStartEdit = (p: Project) => {
    setFormTitle(p.title);
    setFormDescription(p.description);
    setFormCategory(p.category);
    setFormStatus(p.status);
    setFormTech(p.technologies.join(', '));
    setFormObjectives(p.objectives.join('\n'));
    setFormDocumentation(p.documentation);
    setFormRepo(p.repo_url || '');
    setFormDemo(p.demo_url || '');
    setIsEditing(true);
    setIsCreating(false);
  };

  const handleSaveProject = async () => {
    if (!formTitle.trim()) {
      notify('error', 'Judul proyek wajib diisi.');
      return;
    }

    const payload = {
      title: formTitle.trim(),
      description: formDescription.trim(),
      category: formCategory.trim(),
      status: formStatus,
      technologies: formTech.split(',').map((t) => t.trim()).filter(Boolean),
      objectives: formObjectives.split('\n').map((o) => o.trim()).filter(Boolean),
      documentation: formDocumentation,
      repo_url: formRepo.trim(),
      demo_url: formDemo.trim(),
    };

    try {
      setIsSaving(true);
      if (isEditing && selectedProject) {
        const updated = await api.updateProject(selectedProject.id, payload);
        setSelectedProject(updated);
        notify('success', 'Proyek berhasil diperbarui.');
      } else {
        const created = await api.createProject(payload);
        setSelectedProject(created);
        notify('success', 'Proyek baru berhasil dibuat.');
      }
      setIsCreating(false);
      setIsEditing(false);
      onRefresh();
    } catch (err: any) {
      notify('error', `Gagal menyimpan proyek: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const executeDeleteProject = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteProject(deleteTarget.id);
      if (selectedProject?.id === deleteTarget.id) setSelectedProject(null);
      setDeleteTarget(null);
      notify('success', 'Proyek berhasil dihapus.');
      onRefresh();
    } catch (err: any) {
      notify('error', `Gagal menghapus proyek: ${err.message}`);
    }
  };

  const handleAddMilestone = async () => {
    if (!selectedProject || !newMilestoneTitle.trim()) return;
    try {
      await api.addMilestone(selectedProject.id, {
        title: newMilestoneTitle.trim(),
        due_date: newMilestoneDue || null,
      });
      setNewMilestoneTitle('');
      setNewMilestoneDue('');
      const fresh = await api.getProjects();
      const updated = fresh.find((p) => p.id === selectedProject.id);
      if (updated) setSelectedProject(updated);
      notify('success', 'Milestone ditambahkan.');
      onRefresh();
    } catch (err: any) {
      notify('error', `Gagal menambah milestone: ${err.message}`);
    }
  };

  const handleToggleMilestone = async (m: ProjectMilestone) => {
    if (!selectedProject) return;
    try {
      await api.updateMilestone(m.id, { completed: !m.completed });
      const fresh = await api.getProjects();
      const updated = fresh.find((p) => p.id === selectedProject.id);
      if (updated) setSelectedProject(updated);
      onRefresh();
    } catch (err: any) {
      notify('error', `Gagal memperbarui milestone: ${err.message}`);
    }
  };

  const handleDeleteMilestone = async (mId: string) => {
    if (!selectedProject) return;
    try {
      await api.deleteMilestone(mId);
      const fresh = await api.getProjects();
      const updated = fresh.find((p) => p.id === selectedProject.id);
      if (updated) setSelectedProject(updated);
      onRefresh();
    } catch (err: any) {
      notify('error', `Gagal menghapus milestone: ${err.message}`);
    }
  };

  const handleExportProjectDoc = (project: Project) => {
    const filename = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-doc.md`;
    let content = `# ${project.title}\n\n`;
    content += `**Category:** ${project.category}\n`;
    content += `**Status:** ${project.status}\n`;
    content += `**Technologies:** ${project.technologies.join(', ')}\n\n`;
    content += `## Description\n${project.description}\n\n`;
    content += `## Key Objectives\n${project.objectives.map((o) => `- ${o}`).join('\n')}\n\n`;
    content += `## Milestones\n${(project.milestones || []).map((m) => `- [${m.completed ? 'x' : ' '}] ${m.title} ${m.due_date ? `(Due: ${m.due_date})` : ''}`).join('\n')}\n\n`;
    content += `## Technical Documentation\n\n${project.documentation}`;

    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify('success', 'Dokumentasi proyek (.md) diunduh.');
  };

  const linkedNotes = selectedProject ? notes.filter((n) => n.project_id === selectedProject.id) : [];

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800/80">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <span>Project Lab</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Computational experiments, simulation repos, smart contracts, and full-stack applications.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 text-xs overflow-x-auto">
            {['all', 'in_progress', 'review', 'completed', 'idea'].map((status) => (
              <button
                key={status}
                onClick={() => setSelectedStatus(status)}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  selectedStatus === status
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {status === 'all' ? 'All' : status.replace('_', ' ')}
              </button>
            ))}
          </div>

          <button
            onClick={handleStartCreate}
            className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Project</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`px-4 py-2.5 rounded-lg border text-xs flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/50 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button onClick={() => setFeedback(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Projects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading && projects.length === 0 ? (
          [1, 2, 3].map((i) => (
            <div key={i} className="h-64 bg-slate-100 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
          ))
        ) : filteredProjects.length === 0 ? (
          <div className="col-span-full p-12 text-center text-xs text-slate-500 border border-slate-200 dark:border-slate-800/80 rounded-xl bg-white dark:bg-transparent">
            No projects found in this category. Click &ldquo;New Project&rdquo; to initialize a computational physics or AI codebase.
          </div>
        ) : (
          filteredProjects.map((proj) => {
            const milestones = proj.milestones || [];
            const completedCount = milestones.filter((m) => m.completed).length;
            const progress = milestones.length > 0 ? Math.round((completedCount / milestones.length) * 100) : 0;

            return (
              <div
                key={proj.id}
                onClick={() => setSelectedProject(proj)}
                className="group flex flex-col p-5 rounded-xl bg-white dark:bg-slate-900/60 hover:bg-slate-50 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-2">
                  <span className="font-mono text-blue-600 dark:text-blue-400">{proj.category}</span>
                  <span className="font-mono uppercase tracking-wider">
                    {proj.status.replace('_', ' ')}
                  </span>
                </div>

                <h3 className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-300 transition-colors line-clamp-1 mb-1.5">
                  {proj.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed flex-1">
                  {proj.description}
                </p>

                {proj.technologies.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 my-3 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{proj.technologies.join(' · ')}</span>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 mt-auto">
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 mb-1">
                    <span>Milestones</span>
                    <span className="tabular-nums">
                      {completedCount}/{milestones.length} ({progress}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 dark:bg-blue-500 rounded-full transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Project Detail Modal */}
      {selectedProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-4xl bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-blue-600 dark:text-blue-400">{selectedProject.category}</span>
                <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                <span className="text-xs font-mono uppercase text-slate-500 dark:text-slate-400">
                  {selectedProject.status.replace('_', ' ')}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleExportProjectDoc(selectedProject)}
                  className="px-2.5 py-1 rounded bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
                  title="Export Documentation as Markdown"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export</span>
                </button>
                <button
                  onClick={() => handleStartEdit(selectedProject)}
                  className="px-2.5 py-1 rounded bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  onClick={() => setDeleteTarget(selectedProject)}
                  className="p-1 rounded text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                  title="Delete project"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setSelectedProject(null)}
                  className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">{selectedProject.title}</h2>
                <p className="text-xs md:text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                  {selectedProject.description}
                </p>

                <div className="flex flex-wrap items-center gap-3 mt-3">
                  {selectedProject.repo_url && (
                    <a
                      href={selectedProject.repo_url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 font-mono"
                    >
                      <Github className="w-3.5 h-3.5" />
                      <span>{selectedProject.repo_url.replace('https://github.com/', '')}</span>
                    </a>
                  )}
                  {selectedProject.demo_url && (
                    <a
                      href={selectedProject.demo_url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 font-mono"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Live Simulation Demo</span>
                    </a>
                  )}
                </div>
              </div>

              {selectedProject.technologies.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Code2 className="w-3.5 h-3.5" />
                    <span>Technology Stack</span>
                  </div>
                  <div className="text-xs text-slate-700 dark:text-slate-300">
                    {selectedProject.technologies.join(' · ')}
                  </div>
                </div>
              )}

              {selectedProject.objectives.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5" />
                    <span>Research & Engineering Objectives</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    {selectedProject.objectives.map((obj, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-blue-600 dark:text-blue-400 mt-0.5">•</span>
                        <span>{obj}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-200">Milestone Roadmap</div>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {(selectedProject.milestones || []).filter((m) => m.completed).length}/
                    {(selectedProject.milestones || []).length} Completed
                  </span>
                </div>

                <div className="space-y-2">
                  {(selectedProject.milestones || []).map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          onClick={() => handleToggleMilestone(m)}
                          className="cursor-pointer shrink-0 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400"
                        >
                          {m.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-400" />
                          )}
                        </button>
                        <span className={m.completed ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-800 dark:text-slate-200'}>
                          {m.title}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {m.due_date && (
                          <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {m.due_date}
                          </span>
                        )}
                        <button
                          onClick={() => handleDeleteMilestone(m.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          title="Delete milestone"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddMilestone();
                    }}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={newMilestoneTitle}
                      onChange={(e) => setNewMilestoneTitle(e.target.value)}
                      placeholder="Add new milestone..."
                      className="flex-1 min-w-[160px] bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                    />
                    <input
                      type="date"
                      value={newMilestoneDue}
                      onChange={(e) => setNewMilestoneDue(e.target.value)}
                      className="bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1.5 text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium cursor-pointer"
                    >
                      Add
                    </button>
                  </form>
                </div>
              </div>

              {linkedNotes.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-200">Linked Research Notes</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {linkedNotes.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => {
                          if (onOpenNote) onOpenNote(n.id);
                        }}
                        className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-slate-700 cursor-pointer text-xs"
                      >
                        <div className="font-medium text-slate-900 dark:text-slate-200 line-clamp-1">{n.title}</div>
                        <div className="text-[10px] font-mono text-blue-600 dark:text-blue-400 mt-1">{n.category}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedProject.documentation && (
                <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-200 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>Technical Documentation</span>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80">
                    <MarkdownView content={selectedProject.documentation} />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Project Modal */}
      {(isCreating || isEditing) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                {isEditing ? 'Edit Project' : 'Create New Project'}
              </h3>
              <button
                onClick={() => {
                  setIsCreating(false);
                  setIsEditing(false);
                }}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-mono text-slate-600 dark:text-slate-400">Project Title</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. QuantumSim: 2D Wavepacket Dynamics"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono text-slate-600 dark:text-slate-400">Category</label>
                  <input
                    type="text"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    placeholder="e.g. Computational Physics / AI"
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-mono text-slate-600 dark:text-slate-400">Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as ProjectStatus)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="idea">Idea</option>
                    <option value="in_progress">In Progress</option>
                    <option value="review">Review</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-mono text-slate-600 dark:text-slate-400">Description</label>
                <textarea
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  rows={2}
                  placeholder="Concise abstract of the computational goal or system architecture"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-mono text-slate-600 dark:text-slate-400">Technologies (comma-separated)</label>
                <input
                  type="text"
                  value={formTech}
                  onChange={(e) => setFormTech(e.target.value)}
                  placeholder="Python, JAX, NumPy, PyTorch, C++"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label className="font-mono text-slate-600 dark:text-slate-400">Objectives (one per line)</label>
                <textarea
                  value={formObjectives}
                  onChange={(e) => setFormObjectives(e.target.value)}
                  rows={3}
                  placeholder={'Formulate Hamiltonian matrix\nBenchmark against analytical barrier solution'}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono text-slate-600 dark:text-slate-400">GitHub Repository URL</label>
                  <input
                    type="url"
                    value={formRepo}
                    onChange={(e) => setFormRepo(e.target.value)}
                    placeholder="https://github.com/..."
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-mono text-slate-600 dark:text-slate-400">Live Demo URL</label>
                  <input
                    type="url"
                    value={formDemo}
                    onChange={(e) => setFormDemo(e.target.value)}
                    placeholder="https://..."
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-mono text-slate-600 dark:text-slate-400">Documentation (Markdown + LaTeX)</label>
                <textarea
                  value={formDocumentation}
                  onChange={(e) => setFormDocumentation(e.target.value)}
                  rows={6}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 font-mono"
                />
              </div>
            </div>

            <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex justify-end gap-2">
              <button
                onClick={() => {
                  setIsCreating(false);
                  setIsEditing(false);
                }}
                className="px-3.5 py-1.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveProject}
                disabled={isSaving}
                className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                {isSaving ? 'Saving...' : 'Save Project'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal (no native confirm) */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-6 space-y-4 text-xs">
            <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Hapus Proyek</h3>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              Yakin ingin menghapus proyek{' '}
              <span className="text-slate-900 dark:text-slate-200 font-medium">&ldquo;{deleteTarget.title}&rdquo;</span> beserta seluruh milestone-nya?
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={executeDeleteProject}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Calendar,
  Layers,
  Plus,
  Trash2,
  Edit2,
  ArrowRight,
  BookOpen,
  Sparkles,
  X,
} from 'lucide-react';
import { OverviewData, Task, Priority, TaskStatus } from '../../types/nexus';
import { ActiveModule } from '../layout/Sidebar';

interface CommandCenterProps {
  overview: OverviewData | null;
  tasks: Task[];
  loading: boolean;
  onRefresh: () => void;
  onToggleTask: (task: Task) => void;
  onUpdateTask: (id: string, data: Partial<Task>) => Promise<void>;
  onDeleteTask: (id: string) => void;
  onAddTask: (task: Partial<Task>) => Promise<void>;
  onNavigate: (module: ActiveModule) => void;
  onOpenProject: (projectId: string) => void;
  onOpenOpportunities: () => void;
}

type TaskFilter = 'pending' | 'completed' | 'all';

export const CommandCenter: React.FC<CommandCenterProps> = ({
  overview,
  tasks,
  loading,
  onToggleTask,
  onUpdateTask,
  onDeleteTask,
  onAddTask,
  onNavigate,
  onOpenProject,
  onOpenOpportunities,
}) => {
  const [newTitle, setNewTitle] = useState('');
  const [newPriority, setNewPriority] = useState<Priority>('medium');
  const [newCategory, setNewCategory] = useState('Physics');
  const [newDueDate, setNewDueDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [taskFilter, setTaskFilter] = useState<TaskFilter>('pending');
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPriority, setEditPriority] = useState<Priority>('medium');
  const [editStatus, setEditStatus] = useState<TaskStatus>('pending');
  const [editCategory, setEditCategory] = useState('Physics');
  const [editDueDate, setEditDueDate] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || isSubmitting) return;

    try {
      setIsSubmitting(true);
      await onAddTask({
        title: newTitle.trim(),
        priority: newPriority,
        category: newCategory,
        due_date: newDueDate || null,
        status: 'pending',
      });
      setNewTitle('');
      setNewDueDate('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditDesc(task.description || '');
    setEditPriority(task.priority);
    setEditStatus(task.status);
    setEditCategory(task.category);
    setEditDueDate(task.due_date || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !editTitle.trim() || isSavingEdit) return;
    try {
      setIsSavingEdit(true);
      await onUpdateTask(editingTask.id, {
        title: editTitle.trim(),
        description: editDesc.trim(),
        priority: editPriority,
        status: editStatus,
        category: editCategory,
        due_date: editDueDate || null,
      });
      setEditingTask(null);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const getPriorityStyle = (priority: Priority) => {
    switch (priority) {
      case 'high':
        return 'text-rose-600 dark:text-rose-400';
      case 'medium':
        return 'text-amber-600 dark:text-amber-400';
      case 'low':
        return 'text-slate-500 dark:text-slate-400';
    }
  };

  const calculateDaysRemaining = (dueDateStr?: string | null) => {
    if (!dueDateStr) return null;
    const due = new Date(dueDateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    due.setHours(0, 0, 0, 0);
    return Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  };

  if (loading && !overview) {
    return (
      <div className="p-8 space-y-6 animate-pulse">
        <div className="h-8 w-64 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  const metrics = overview?.metrics;
  const activeProjects = overview?.activeProjects || [];
  const upcomingOpps = overview?.upcomingOpportunities || [];

  const filteredTasks = tasks.filter((t) => {
    if (taskFilter === 'pending') return t.status !== 'completed';
    if (taskFilter === 'completed') return t.status === 'completed';
    return true;
  });

  const pendingCount = tasks.filter((t) => t.status !== 'completed').length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8">
      {/* Welcome & High-Density Status Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800/60">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Command Center
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
            <span>Student Computational Physics & STEM Station</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-700 dark:text-slate-300">
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
            </span>
          </div>
        </div>

        {/* Action quick links */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('ai')}
            className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800/50 text-xs font-medium text-blue-700 dark:text-blue-300 hover:text-blue-900 dark:hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Launch AI Copilot</span>
          </button>
          <button
            onClick={() => onNavigate('knowledge')}
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>Research Notes</span>
          </button>
        </div>
      </div>

      {/* Overview Metric Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-lg bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">Pending Tasks</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {metrics?.pendingTasks ?? pendingCount}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-2">/ {metrics?.totalTasks ?? tasks.length} total</span>
          </div>
        </div>

        <div className="p-4 rounded-lg bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">Active Projects</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {metrics?.activeProjects ?? 0}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-2">repositories</span>
          </div>
        </div>

        <div className="p-4 rounded-lg bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">Knowledge Base</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {metrics?.totalNotes ?? 0}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-2">research notes</span>
          </div>
        </div>

        <div className="p-4 rounded-lg bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">Active Opportunities</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {metrics?.activeOpportunities ?? 0}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-2">fellowships/internships</span>
          </div>
        </div>
      </div>

      {/* Academic Database Strip (nexus_schema.py integration) */}
      <button
        onClick={() => onNavigate('academic')}
        className="w-full text-left p-4 rounded-lg bg-white dark:bg-slate-900/40 hover:bg-slate-50 dark:hover:bg-slate-900/80 border border-slate-200 dark:border-slate-800/80 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer group"
      >
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-300 transition-colors">
            Academic Lab (SQLite)
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2 font-mono tabular-nums">
            <span>{metrics?.totalMatkul ?? 0} matkul</span>
            <span aria-hidden="true">·</span>
            <span>{metrics?.totalKoleksi ?? 0} koleksi</span>
            <span aria-hidden="true">·</span>
            <span>{metrics?.totalRumus ?? 0} rumus</span>
            <span aria-hidden="true">·</span>
            <span>{metrics?.totalReferensi ?? 0} referensi</span>
            <span aria-hidden="true">·</span>
            <span>{metrics?.totalLatihan ?? 0} latihan</span>
          </div>
        </div>
        <div className="text-xs text-blue-600 dark:text-blue-400 font-medium flex items-center gap-1 shrink-0">
          <span>Buka Academic Lab</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </div>
      </button>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column (7 cols): Tasks Manager */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Priority Action Items</span>
            </h3>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-[11px]">
              {[
                { id: 'pending' as TaskFilter, label: `Pending (${pendingCount})` },
                { id: 'completed' as TaskFilter, label: `Done (${completedCount})` },
                { id: 'all' as TaskFilter, label: `All (${tasks.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setTaskFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    taskFilter === tab.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Add Task Input */}
          <form onSubmit={handleCreateTask} className="p-3 rounded-lg bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-3">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Add next computational task, derivation, or paper draft..."
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-md px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as Priority)}
                  className="bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-slate-700 dark:text-slate-300 text-xs focus:outline-none focus:border-blue-500"
                >
                  <option value="high">High Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="low">Low Priority</option>
                </select>

                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-slate-700 dark:text-slate-300 text-xs focus:outline-none focus:border-blue-500"
                >
                  <option value="Physics">Physics</option>
                  <option value="AI">AI & ML</option>
                  <option value="Mathematics">Mathematics</option>
                  <option value="Web3">Web3</option>
                  <option value="Programming">Programming</option>
                  <option value="Career">Career</option>
                </select>

                <input
                  type="date"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-slate-700 dark:text-slate-300 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <button
                type="submit"
                disabled={!newTitle.trim() || isSubmitting}
                className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ml-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Task</span>
              </button>
            </div>
          </form>

          {/* Task List */}
          <div className="space-y-2">
            {filteredTasks.length === 0 ? (
              <div className="p-8 text-center rounded-lg bg-white dark:bg-slate-900/30 border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs">
                {taskFilter === 'completed'
                  ? 'Belum ada tugas yang selesai.'
                  : 'No active tasks logged. Use the field above to record today’s research or coding milestones.'}
              </div>
            ) : (
              filteredTasks.map((task) => {
                const daysLeft = calculateDaysRemaining(task.due_date);
                const isCompleted = task.status === 'completed';

                return (
                  <div
                    key={task.id}
                    className="group flex items-start justify-between gap-3 p-3.5 rounded-lg bg-white dark:bg-slate-900/60 hover:bg-slate-50 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-800/80 transition-colors"
                  >
                    <button
                      onClick={() => onToggleTask(task)}
                      className="mt-0.5 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer shrink-0"
                      title={isCompleted ? 'Mark incomplete' : 'Mark completed'}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div
                        className={`text-xs font-medium ${
                          isCompleted
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-200'
                        }`}
                      >
                        {task.title}
                      </div>

                      {task.description && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                          {task.description}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className={`font-mono ${getPriorityStyle(task.priority)}`}>
                          {task.priority.toUpperCase()}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{task.category}</span>
                        {task.due_date && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {task.due_date}
                              {daysLeft !== null && !isCompleted && (
                                <span
                                  className={`ml-1 ${
                                    daysLeft < 2
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : daysLeft < 5
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  ({daysLeft === 0 ? 'Today' : daysLeft > 0 ? `${daysLeft}d left` : 'Overdue'})
                                </span>
                              )}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => openEditModal(task)}
                        className="p-1 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                        title="Edit task"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteTask(task.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        title="Delete task"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column (5 cols): Active Projects & Upcoming Deadlines */}
        <div className="lg:col-span-5 space-y-6">
          {/* Active Projects Tracker */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Active Research Projects</span>
              </h3>
              <button
                onClick={() => onNavigate('projects')}
                className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 font-medium flex items-center gap-1 cursor-pointer"
              >
                <span>View all</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="space-y-3">
              {activeProjects.length === 0 ? (
                <div className="p-6 text-center rounded-lg bg-white dark:bg-slate-900/30 border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs">
                  No active projects currently listed.
                </div>
              ) : (
                activeProjects.map((proj) => {
                  const total = proj.total_milestones || 0;
                  const completed = proj.completed_milestones || 0;
                  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

                  return (
                    <div
                      key={proj.id}
                      onClick={() => onOpenProject(proj.id)}
                      className="p-4 rounded-lg bg-white dark:bg-slate-900/60 hover:bg-slate-50 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-800/80 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-xs text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-300 transition-colors line-clamp-1">
                          {proj.title}
                        </div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 shrink-0">
                          {proj.status.replace('_', ' ')}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                        {proj.description}
                      </p>

                      {/* Milestone Progress Bar */}
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono mb-1">
                          <span>Milestones</span>
                          <span className="tabular-nums">
                            {completed}/{total} ({percent}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 dark:bg-blue-500 rounded-full transition-all duration-300"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2 mt-3 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{proj.category}</span>
                        {proj.technologies && proj.technologies.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{proj.technologies.slice(0, 3).join(', ')}</span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Upcoming Fellowship & Grant Deadlines */}
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Opportunity Pipeline</span>
              </h3>
              <button
                onClick={onOpenOpportunities}
                className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 font-medium flex items-center gap-1 cursor-pointer"
              >
                <span>Pipeline</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="space-y-2">
              {upcomingOpps.length === 0 ? (
                <div className="p-4 text-center rounded-lg bg-white dark:bg-slate-900/30 border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs">
                  No upcoming deadlines currently tracked.
                </div>
              ) : (
                upcomingOpps.map((opp) => {
                  const daysLeft = calculateDaysRemaining(opp.deadline);
                  return (
                    <div
                      key={opp.id}
                      onClick={onOpenOpportunities}
                      className="p-3 rounded-lg bg-white dark:bg-slate-900/50 hover:bg-slate-50 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-800/80 transition-colors cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-900 dark:text-slate-200 truncate">{opp.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{opp.organization}</div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {opp.deadline || 'Ongoing'}
                        </div>
                        {daysLeft !== null && (
                          <div
                            className={`text-[10px] font-mono ${
                              daysLeft < 7
                                ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                : daysLeft < 30
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {daysLeft > 0 ? `${daysLeft} days left` : 'Due today'}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Edit Task Modal */}
      {editingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col text-xs">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Edit Task</h3>
              <button
                onClick={() => setEditingTask(null)}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-6 space-y-3">
              <div>
                <label className="font-mono text-slate-600 dark:text-slate-400">Task Title</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="font-mono text-slate-600 dark:text-slate-400">Description</label>
                <textarea
                  rows={2}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-mono text-slate-600 dark:text-slate-400">Priority</label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as Priority)}
                    className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="font-mono text-slate-600 dark:text-slate-400">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as TaskStatus)}
                    className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-mono text-slate-600 dark:text-slate-400">Category</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="Physics">Physics</option>
                    <option value="AI">AI & ML</option>
                    <option value="Mathematics">Mathematics</option>
                    <option value="Web3">Web3</option>
                    <option value="Programming">Programming</option>
                    <option value="Career">Career</option>
                    <option value="General">General</option>
                  </select>
                </div>
                <div>
                  <label className="font-mono text-slate-600 dark:text-slate-400">Due Date</label>
                  <input
                    type="date"
                    value={editDueDate}
                    onChange={(e) => setEditDueDate(e.target.value)}
                    className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  className="px-3.5 py-1.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium cursor-pointer disabled:opacity-50"
                >
                  {isSavingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

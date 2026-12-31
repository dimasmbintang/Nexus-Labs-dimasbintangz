import React, { useState, useEffect } from 'react';
import { CheckSquare, BookOpen, Layers, Compass, X, AlertCircle } from 'lucide-react';
import { Priority, NoteCategory, OpportunityType } from '../../types/nexus';
import { api } from '../../services/api';

interface QuickNewItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRefreshAll: () => void;
}

type ItemType = 'task' | 'note' | 'project' | 'opportunity';

export const QuickNewItemModal: React.FC<QuickNewItemModalProps> = ({
  isOpen,
  onClose,
  onRefreshAll,
}) => {
  const [itemType, setItemType] = useState<ItemType>('task');
  const [title, setTitle] = useState('');
  const [secondary, setSecondary] = useState('');
  const [category, setCategory] = useState('Physics');
  const [priority, setPriority] = useState<Priority>('medium');
  const [oppType, setOppType] = useState<OpportunityType>('research');
  const [dueDate, setDueDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTitle('');
      setSecondary('');
      setCategory('Physics');
      setPriority('medium');
      setOppType('research');
      setDueDate('');
      setFormError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleClose = () => {
    setFormError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSubmitting) return;

    try {
      setIsSubmitting(true);
      setFormError(null);
      if (itemType === 'task') {
        await api.createTask({
          title: title.trim(),
          description: secondary.trim(),
          priority,
          category,
          due_date: dueDate || null,
        });
      } else if (itemType === 'note') {
        await api.createNote({
          title: title.trim(),
          category: category as NoteCategory,
          content: secondary.trim() || `# ${title.trim()}\n\nAdd theoretical derivations or research notes here.`,
          tags: [category],
        });
      } else if (itemType === 'project') {
        await api.createProject({
          title: title.trim(),
          description: secondary.trim(),
          category,
          status: 'in_progress',
          technologies: ['Python', 'TypeScript'],
        });
      } else if (itemType === 'opportunity') {
        await api.createOpportunity({
          title: title.trim(),
          organization: secondary.trim() || 'Academic Institution',
          type: oppType,
          deadline: dueDate || null,
          status: 'discovering',
        });
      }

      setTitle('');
      setSecondary('');
      setDueDate('');
      onRefreshAll();
      onClose();
    } catch (err: any) {
      setFormError(err.message || 'Gagal membuat entri baru.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col text-xs">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
          <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Create New Workspace Entry</h3>
          <button
            onClick={handleClose}
            className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Item Type Selector */}
        <div className="px-6 pt-4 flex items-center gap-2 flex-wrap sm:flex-nowrap">
          {[
            { id: 'task', label: 'Task', icon: CheckSquare },
            { id: 'note', label: 'Note', icon: BookOpen },
            { id: 'project', label: 'Project', icon: Layers },
            { id: 'opportunity', label: 'Opportunity', icon: Compass },
          ].map((tab) => {
            const Icon = tab.icon;
            const isSelected = itemType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setItemType(tab.id as ItemType);
                  setFormError(null);
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-blue-50 dark:bg-blue-600/15 text-blue-700 dark:text-blue-400 border-blue-300 dark:border-blue-500/40 font-medium'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label className="font-mono text-slate-600 dark:text-slate-400">
              {itemType === 'task'
                ? 'Task Title'
                : itemType === 'note'
                ? 'Note Title'
                : itemType === 'project'
                ? 'Project Title'
                : 'Program / Opportunity Title'}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Derive 2D Laplacian operator matrix"
              className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="font-mono text-slate-600 dark:text-slate-400">
              {itemType === 'task'
                ? 'Description (optional)'
                : itemType === 'note'
                ? 'Initial Content / Summary'
                : itemType === 'project'
                ? 'Abstract / Description'
                : 'Host Organization / Lab'}
            </label>
            <textarea
              value={secondary}
              onChange={(e) => setSecondary(e.target.value)}
              rows={3}
              placeholder="Additional details, background notes, or references..."
              className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {itemType === 'opportunity' ? (
              <div>
                <label className="font-mono text-slate-600 dark:text-slate-400">Opportunity Type</label>
                <select
                  value={oppType}
                  onChange={(e) => setOppType(e.target.value as OpportunityType)}
                  className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="research">Research</option>
                  <option value="internship">Internship</option>
                  <option value="scholarship">Scholarship</option>
                  <option value="fellowship">Fellowship</option>
                  <option value="competition">Competition</option>
                  <option value="volunteering">Volunteering</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="font-mono text-slate-600 dark:text-slate-400">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="Physics">Physics</option>
                  <option value="Mathematics">Mathematics</option>
                  <option value="AI">AI & ML</option>
                  <option value="Web3">Web3</option>
                  <option value="Programming">Programming</option>
                  <option value="Research">Research</option>
                </select>
              </div>
            )}

            {itemType === 'task' ? (
              <div>
                <label className="font-mono text-slate-600 dark:text-slate-400">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as Priority)}
                  className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="font-mono text-slate-600 dark:text-slate-400">Deadline (optional)</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            )}
          </div>

          {itemType === 'task' && (
            <div>
              <label className="font-mono text-slate-600 dark:text-slate-400">Due Date (optional)</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          )}

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !title.trim()}
              className="px-4 py-2 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Creating...' : 'Create Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Plus,
  Pin,
  Trash2,
  Edit3,
  Eye,
  Columns2,
  Sparkles,
  Download,
  BookOpen,
  Brain,
  Lightbulb,
  ListTodo,
  X,
  Sigma,
  Loader2,
} from 'lucide-react';
import { Note, NoteCategory } from '../../types/nexus';
import { MarkdownView } from '../common/MarkdownView';
import { api } from '../../services/api';

const CATEGORIES: NoteCategory[] = ['Physics', 'Mathematics', 'AI', 'Web3', 'Programming', 'Research'];

type EditorMode = 'write' | 'split' | 'preview';

interface KnowledgeLabProps {
  notes: Note[];
  loading: boolean;
  initialNoteId?: string | null;
  onClearInitialNote?: () => void;
  onRefresh: () => void;
  onSelectNoteForAI?: (note: Note) => void;
}

function stripLeadingH1(markdown: string): string {
  const trimmed = markdown.replace(/^\s+/, '');
  if (trimmed.startsWith('# ')) {
    const firstNewline = trimmed.indexOf('\n');
    if (firstNewline === -1) return '';
    return trimmed.slice(firstNewline + 1).replace(/^\n+/, '');
  }
  return markdown;
}

export const KnowledgeLab: React.FC<KnowledgeLabProps> = ({
  notes,
  loading,
  initialNoteId,
  onClearInitialNote,
  onRefresh,
  onSelectNoteForAI,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeNote, setActiveNote] = useState<Note | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editorMode, setEditorMode] = useState<EditorMode>('split');
  const [isSaving, setIsSaving] = useState(false);

  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<NoteCategory>('Physics');
  const [editContent, setEditContent] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editSummary, setEditSummary] = useState('');

  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiAnalysisModal, setAiAnalysisModal] = useState<{ title: string; content: string; loading: boolean } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setStatusMessage({ type, text });
    if (type === 'success') {
      setTimeout(() => {
        setStatusMessage((prev) => (prev?.text === text ? null : prev));
      }, 3000);
    }
  };

  // Open specific note if routed from Search or Project Lab
  useEffect(() => {
    if (initialNoteId && notes.length > 0) {
      const target = notes.find((n) => n.id === initialNoteId);
      if (target) {
        setActiveNote(target);
        setSelectedCategory('all');
        setIsEditing(false);
      }
      onClearInitialNote?.();
    }
  }, [initialNoteId, notes, onClearInitialNote]);

  // Keep activeNote synced with refreshed list
  useEffect(() => {
    if (isEditing) return;
    if (!activeNote && notes.length > 0) {
      setActiveNote(notes[0]);
    } else if (activeNote) {
      const refreshed = notes.find((n) => n.id === activeNote.id);
      if (refreshed) {
        setActiveNote(refreshed);
      } else {
        setActiveNote(notes[0] || null);
      }
    }
  }, [notes, isEditing]);

  const filteredNotes = notes.filter((note) => {
    const matchesCategory = selectedCategory === 'all' || note.category === selectedCategory;
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      note.title.toLowerCase().includes(q) ||
      note.content.toLowerCase().includes(q) ||
      (note.summary || '').toLowerCase().includes(q) ||
      note.tags.some((t) => t.toLowerCase().includes(q));
    return matchesCategory && matchesSearch;
  });

  const handleStartCreate = () => {
    setActiveNote(null);
    setEditTitle('');
    setEditCategory(selectedCategory !== 'all' ? (selectedCategory as NoteCategory) : 'Physics');
    setEditSummary('');
    setEditContent(
      'Tulis derivasi teori, konsep fisika, atau catatan riset di sini.\n\n## Persamaan Utama\n\n$$i\\hbar \\frac{\\partial}{\\partial t} \\psi(x,t) = \\hat{H}\\psi(x,t)$$\n\n- Gunakan `$...$` untuk rumus sebaris (inline).\n- Gunakan `$$...$$` untuk rumus blok terpisah.'
    );
    setEditTags('');
    setEditorMode('split');
    setIsEditing(true);
  };

  const handleStartEdit = (note: Note) => {
    setActiveNote(note);
    setEditTitle(note.title);
    setEditCategory(note.category);
    setEditSummary(note.summary || '');
    setEditContent(note.content);
    setEditTags(note.tags.join(', '));
    setEditorMode('split');
    setIsEditing(true);
  };

  const insertSnippet = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setEditContent((prev) => `${prev}${snippet}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = editContent.slice(0, start) + snippet + editContent.slice(end);
    setEditContent(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + snippet.length, start + snippet.length);
    });
  };

  const handleSaveNote = async () => {
    if (!editTitle.trim() || !editContent.trim()) {
      showToast('error', 'Judul dan isi catatan wajib diisi.');
      return;
    }

    try {
      setIsSaving(true);
      const tagsArray = editTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      if (activeNote) {
        const updated = await api.updateNote(activeNote.id, {
          title: editTitle.trim(),
          category: editCategory,
          summary: editSummary.trim(),
          content: editContent,
          tags: tagsArray,
        });
        setActiveNote(updated);
        showToast('success', 'Catatan berhasil disimpan.');
      } else {
        const created = await api.createNote({
          title: editTitle.trim(),
          category: editCategory,
          summary: editSummary.trim(),
          content: editContent,
          tags: tagsArray,
        });
        setActiveNote(created);
        showToast('success', 'Catatan baru berhasil dibuat.');
      }
      setIsEditing(false);
      onRefresh();
    } catch (err: any) {
      showToast('error', `Gagal menyimpan: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePin = async (note: Note) => {
    try {
      const updated = await api.updateNote(note.id, { is_pinned: !note.is_pinned });
      if (activeNote?.id === note.id) setActiveNote(updated);
      onRefresh();
    } catch (err: any) {
      showToast('error', err.message);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const targetId = deleteTarget.id;
      await api.deleteNote(targetId);
      setDeleteTarget(null);
      if (activeNote?.id === targetId) {
        const remaining = notes.filter((n) => n.id !== targetId);
        setActiveNote(remaining.length > 0 ? remaining[0] : null);
      }
      showToast('success', 'Catatan dihapus.');
      onRefresh();
    } catch (err: any) {
      showToast('error', err.message);
    }
  };

  const handleExportMarkdown = (note: Note) => {
    const filename = `${note.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    const body = note.content.trimStart().startsWith('# ') ? note.content : `# ${note.title}\n\n${note.content}`;
    const blob = new Blob([body], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleRunAiAssist = async (action: 'summarize' | 'explain' | 'generate_tasks') => {
    if (!activeNote) return;
    let modalTitle = 'Ringkasan AI';
    if (action === 'explain') modalTitle = 'Penjelasan Konsep & Persamaan';
    if (action === 'generate_tasks') modalTitle = 'Rekomendasi Tugas Riset';

    setIsAiLoading(true);
    setAiAnalysisModal({ title: modalTitle, content: '', loading: true });

    try {
      const resp = await api.aiAssist({
        action,
        noteId: activeNote.id,
        title: activeNote.title,
        category: activeNote.category,
        content: activeNote.content,
      });

      setAiAnalysisModal({
        title: modalTitle,
        content: resp.result,
        loading: false,
      });
    } catch (err: any) {
      setAiAnalysisModal({
        title: modalTitle,
        content: `Gagal memproses dengan Gemini AI: ${err.message}. Pastikan GEMINI_API_KEY sudah diatur di Settings > Secrets.`,
        loading: false,
      });
    } finally {
      setIsAiLoading(false);
    }
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col md:flex-row overflow-hidden bg-slate-50 dark:bg-[#090D16]">
      {/* Left Sidebar: Note Explorer */}
      <div className="w-full md:w-80 lg:w-[340px] border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800/80 flex flex-col shrink-0 bg-white dark:bg-[#0A0F1D] max-h-64 md:max-h-none">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800/80 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white truncate">Knowledge Lab</h2>
            </div>
            <button
              onClick={handleStartCreate}
              className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Note</span>
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul, persamaan, tag..."
              className="w-full pl-8 pr-8 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
                aria-label="Hapus pencarian"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none text-[11px]">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-slate-200 text-slate-900 dark:bg-slate-800 dark:text-white font-medium'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900'
              }`}
            >
              All <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 ml-0.5">{notes.length}</span>
            </button>
            {CATEGORIES.map((cat) => {
              const count = notes.filter((n) => n.category === cat).length;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-600/20 dark:text-blue-300 font-medium dark:border-blue-500/30'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900'
                  }`}
                >
                  {cat} <span className="font-mono tabular-nums opacity-70 ml-0.5">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {loading && notes.length === 0 ? (
            <div className="p-2 space-y-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-16 bg-slate-100 dark:bg-slate-900/60 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : filteredNotes.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Tidak ada catatan yang cocok. Klik &ldquo;New Note&rdquo; untuk membuat catatan baru.
            </div>
          ) : (
            filteredNotes.map((note) => {
              const isSelected = activeNote?.id === note.id && !isEditing;
              return (
                <button
                  key={note.id}
                  onClick={() => {
                    setActiveNote(note);
                    setIsEditing(false);
                  }}
                  className={`w-full p-3 rounded-lg text-left transition-colors cursor-pointer border ${
                    isSelected
                      ? 'bg-blue-50 border-blue-200 dark:bg-blue-600/12 dark:border-blue-500/30'
                      : 'bg-transparent border-transparent hover:bg-slate-100 dark:hover:bg-slate-900/60 hover:border-slate-200 dark:hover:border-slate-800/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3
                      className={`text-xs font-semibold line-clamp-1 ${
                        isSelected ? 'text-blue-800 dark:text-blue-200' : 'text-slate-900 dark:text-slate-200'
                      }`}
                    >
                      {note.title}
                    </h3>
                    {note.is_pinned && <Pin className="w-3 h-3 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />}
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 mt-1 leading-relaxed">
                    {note.summary || note.content.replace(/^#+\s*/gm, '').replace(/\$/g, '').slice(0, 110)}
                  </p>

                  <div className="flex items-center gap-2 mt-2 text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                    <span className={isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}>{note.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {new Date(note.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Pane: Reader / Split Editor */}
      <div className="flex-1 flex flex-col overflow-hidden bg-slate-50 dark:bg-[#090D16] min-w-0">
        {statusMessage && (
          <div
            className={`px-6 py-2 border-b text-xs flex items-center justify-between ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800/50 dark:text-emerald-300'
                : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800/50 dark:text-rose-300'
            }`}
          >
            <span>{statusMessage.text}</span>
            <button onClick={() => setStatusMessage(null)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {isEditing ? (
          /* Editor Mode with Live KaTeX Split Preview */
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Editor Toolbar */}
            <div className="px-4 md:px-6 py-3 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-950/50 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  {activeNote ? 'Edit Catatan' : 'Catatan Baru'}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Mode Toggle */}
                <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-[11px]">
                  <button
                    type="button"
                    onClick={() => setEditorMode('write')}
                    className={`px-2 py-1 rounded flex items-center gap-1 cursor-pointer ${
                      editorMode === 'write'
                        ? 'bg-white text-slate-900 shadow-xs dark:shadow-none dark:bg-slate-800 dark:text-white font-medium'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>Write</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode('split')}
                    className={`hidden lg:flex px-2 py-1 rounded items-center gap-1 cursor-pointer ${
                      editorMode === 'split'
                        ? 'bg-white text-slate-900 shadow-xs dark:shadow-none dark:bg-slate-800 dark:text-white font-medium'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Columns2 className="w-3 h-3" />
                    <span>Split</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode('preview')}
                    className={`px-2 py-1 rounded flex items-center gap-1 cursor-pointer ${
                      editorMode === 'preview'
                        ? 'bg-white text-slate-900 shadow-xs dark:shadow-none dark:bg-slate-800 dark:text-white font-medium'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    <span>Preview</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveNote}
                  disabled={isSaving}
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-medium text-white transition-colors cursor-pointer"
                >
                  {isSaving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </div>

            {/* Metadata Inputs */}
            <div className="px-4 md:px-6 pt-4 pb-3 border-b border-slate-200 dark:border-slate-800/60 space-y-3 shrink-0 bg-slate-50/80 dark:bg-[#0A0F1D]/60">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="text-[11px] font-mono text-slate-600 dark:text-slate-400">Judul Catatan</label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="misal: Persamaan Schrödinger Bergantung Waktu (TDSE)"
                    className="w-full mt-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-mono text-slate-600 dark:text-slate-400">Kategori</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as NoteCategory)}
                    className="w-full mt-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-blue-500"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-mono text-slate-600 dark:text-slate-400">Ringkasan Singkat (opsional)</label>
                  <input
                    type="text"
                    value={editSummary}
                    onChange={(e) => setEditSummary(e.target.value)}
                    placeholder="Inti dari catatan ini..."
                    className="w-full mt-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-mono text-slate-600 dark:text-slate-400">Tag (pisahkan koma)</label>
                  <input
                    type="text"
                    value={editTags}
                    onChange={(e) => setEditTags(e.target.value)}
                    placeholder="Quantum Mechanics, FFT, Hamiltonian"
                    className="w-full mt-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Editor Body */}
            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
              {(editorMode === 'write' || editorMode === 'split') && (
                <div
                  className={`flex-1 flex flex-col overflow-hidden ${
                    editorMode === 'split' ? 'border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800/80' : ''
                  }`}
                >
                  {/* LaTeX quick-insert bar */}
                  <div className="px-4 py-2 bg-slate-100/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800/60 flex items-center gap-1.5 overflow-x-auto text-[11px] font-mono text-slate-600 dark:text-slate-400 shrink-0">
                    <Sigma className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 mr-1" />
                    <button
                      type="button"
                      onClick={() => insertSnippet('$x$')}
                      className="px-2 py-0.5 rounded bg-white hover:bg-slate-200/70 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer whitespace-nowrap"
                    >
                      $inline$
                    </button>
                    <button
                      type="button"
                      onClick={() => insertSnippet('\n$$\nE = mc^2\n$$\n')}
                      className="px-2 py-0.5 rounded bg-white hover:bg-slate-200/70 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer whitespace-nowrap"
                    >
                      $$blok$$
                    </button>
                    <button
                      type="button"
                      onClick={() => insertSnippet('\\frac{a}{b}')}
                      className="px-2 py-0.5 rounded bg-white hover:bg-slate-200/70 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer whitespace-nowrap"
                    >
                      frac
                    </button>
                    <button
                      type="button"
                      onClick={() => insertSnippet('\\int_{a}^{b} f(x)\\,dx')}
                      className="px-2 py-0.5 rounded bg-white hover:bg-slate-200/70 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer whitespace-nowrap"
                    >
                      integral
                    </button>
                    <button
                      type="button"
                      onClick={() => insertSnippet('\\sum_{i=1}^{n}')}
                      className="px-2 py-0.5 rounded bg-white hover:bg-slate-200/70 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer whitespace-nowrap"
                    >
                      sum
                    </button>
                    <button
                      type="button"
                      onClick={() => insertSnippet('\\frac{\\partial}{\\partial t}')}
                      className="px-2 py-0.5 rounded bg-white hover:bg-slate-200/70 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer whitespace-nowrap"
                    >
                      partial
                    </button>
                  </div>

                  <textarea
                    ref={textareaRef}
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    placeholder="Tulis catatan Markdown & persamaan LaTeX di sini..."
                    className="flex-1 w-full p-5 bg-white dark:bg-slate-950/60 text-xs md:text-sm font-mono text-slate-800 dark:text-slate-200 focus:outline-none leading-relaxed resize-none"
                  />
                </div>
              )}

              {(editorMode === 'preview' || editorMode === 'split') && (
                <div className="flex-1 overflow-y-auto p-6 bg-slate-50 dark:bg-[#090D16]">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-3">
                    Live Preview (KaTeX)
                  </div>
                  <div className="max-w-3xl">
                    {editTitle && (
                      <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 dark:text-white mb-4">
                        {editTitle}
                      </h1>
                    )}
                    <MarkdownView content={stripLeadingH1(editContent)} />
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : activeNote ? (
          /* Reader Mode */
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Clean Reader Toolbar */}
            <div className="px-4 md:px-6 py-3 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-950/40 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono text-blue-600 dark:text-blue-400">{activeNote.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {new Date(activeNote.updated_at).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <button
                    onClick={() => handleRunAiAssist('summarize')}
                    disabled={isAiLoading}
                    className="px-2.5 py-1 rounded-md text-[11px] text-slate-700 hover:text-slate-900 hover:bg-white dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    title="Ringkas catatan dengan Gemini AI"
                  >
                    <Brain className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Summarize</span>
                  </button>
                  <button
                    onClick={() => handleRunAiAssist('explain')}
                    disabled={isAiLoading}
                    className="px-2.5 py-1 rounded-md text-[11px] text-slate-700 hover:text-slate-900 hover:bg-white dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    title="Jelaskan konsep & persamaan secara mendalam"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                    <span>Explain</span>
                  </button>
                  <button
                    onClick={() => handleRunAiAssist('generate_tasks')}
                    disabled={isAiLoading}
                    className="px-2.5 py-1 rounded-md text-[11px] text-slate-700 hover:text-slate-900 hover:bg-white dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    title="Buat daftar tugas riset dari catatan ini"
                  >
                    <ListTodo className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Tasks</span>
                  </button>
                </div>

                {onSelectNoteForAI && (
                  <button
                    onClick={() => onSelectNoteForAI(activeNote)}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 dark:border-blue-800/40 dark:text-blue-300 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    title="Lampirkan catatan ini ke AI Studio"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span className="hidden lg:inline">AI Studio</span>
                  </button>
                )}

                <button
                  onClick={() => handleTogglePin(activeNote)}
                  className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                    activeNote.is_pinned
                      ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-600/20 dark:text-blue-300 dark:border-blue-500/40'
                      : 'bg-white text-slate-500 hover:text-slate-900 border-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-white dark:border-slate-800'
                  }`}
                  title={activeNote.is_pinned ? 'Lepas sematan' : 'Sematkan catatan'}
                >
                  <Pin className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => handleExportMarkdown(activeNote)}
                  className="p-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 border border-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-400 dark:hover:text-white dark:border-slate-800 transition-colors cursor-pointer"
                  title="Unduh Markdown (.md)"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => handleStartEdit(activeNote)}
                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-200 dark:hover:text-white dark:border-slate-800 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>

                <button
                  onClick={() => setDeleteTarget(activeNote)}
                  className="p-1.5 rounded-lg bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200 dark:bg-slate-900 dark:hover:bg-rose-950/60 dark:text-slate-400 dark:hover:text-rose-400 dark:border-slate-800 transition-colors cursor-pointer"
                  title="Hapus catatan"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Clean Article Reading Canvas */}
            <div className="flex-1 overflow-y-auto px-6 md:px-10 py-8">
              <article className="max-w-3xl mx-auto space-y-5">
                <header className="space-y-3 pb-5 border-b border-slate-200 dark:border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
                    <span className="text-blue-600 dark:text-blue-400">{activeNote.category}</span>
                    {activeNote.tags.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeNote.tags.join(' · ')}</span>
                      </>
                    )}
                  </div>
                  <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
                    {activeNote.title}
                  </h1>
                  {activeNote.summary && (
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {activeNote.summary}
                    </p>
                  )}
                </header>

                <MarkdownView content={stripLeadingH1(activeNote.content)} />
              </article>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 dark:text-slate-400">
            <BookOpen className="w-10 h-10 text-slate-400 dark:text-slate-600 mb-3" />
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Belum Ada Catatan Dipilih</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1 mb-4">
              Pilih catatan riset dari daftar di samping atau buat catatan baru lengkap dengan dukungan rumus LaTeX.
            </p>
            <button
              onClick={handleStartCreate}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Buat Catatan Pertama</span>
            </button>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal (no native confirm) */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-6 space-y-4 text-xs">
            <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Hapus Catatan</h3>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              Yakin ingin menghapus catatan{' '}
              <span className="text-slate-900 dark:text-slate-200 font-medium">&ldquo;{deleteTarget.title}&rdquo;</span>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 font-medium cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI Analysis Modal */}
      {aiAnalysisModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h3 className="font-semibold text-sm text-slate-900 dark:text-white">{aiAnalysisModal.title}</h3>
              </div>
              <button
                onClick={() => setAiAnalysisModal(null)}
                className="text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white p-1 rounded-md dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              {aiAnalysisModal.loading ? (
                <div className="py-12 flex flex-col items-center justify-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-5 h-5 text-blue-600 dark:text-blue-400 animate-spin" />
                  <span>Memproses catatan dengan Gemini AI...</span>
                </div>
              ) : (
                <MarkdownView content={aiAnalysisModal.content} />
              )}
            </div>
            <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex justify-end">
              <button
                onClick={() => setAiAnalysisModal(null)}
                className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

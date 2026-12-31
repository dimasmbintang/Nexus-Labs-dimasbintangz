import React, { useState, useEffect } from 'react';
import { Search, BookOpen, Layers, CheckSquare, Compass, GraduationCap, Sigma, X } from 'lucide-react';
import { Note, Project, Task, Opportunity, Matkul, Koleksi, Rumus, Referensi, Latihan } from '../../types/nexus';
import { ActiveModule } from '../layout/Sidebar';

interface QuickSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  notes: Note[];
  projects: Project[];
  tasks: Task[];
  opportunities: Opportunity[];
  matkul?: Matkul[];
  koleksi?: Koleksi[];
  rumus?: Rumus[];
  referensi?: Referensi[];
  latihan?: Latihan[];
  onNavigate: (module: ActiveModule) => void;
  onSelectNote: (note: Note) => void;
  onSelectProject?: (projectId: string) => void;
  onSelectOpportunity?: () => void;
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  isOpen,
  onClose,
  notes,
  projects,
  tasks,
  opportunities,
  matkul = [],
  koleksi = [],
  rumus = [],
  referensi = [],
  latihan = [],
  onNavigate,
  onSelectNote,
  onSelectProject,
  onSelectOpportunity,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const q = query.toLowerCase().trim();

  const matchingNotes = notes.filter((n) => !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)).slice(0, 4);
  const matchingProjects = projects.filter((p) => !q || p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)).slice(0, 3);
  const matchingTasks = tasks.filter((t) => !q || t.title.toLowerCase().includes(q)).slice(0, 3);
  const matchingOpps = opportunities.filter((o) => !q || o.title.toLowerCase().includes(q) || o.organization.toLowerCase().includes(q)).slice(0, 3);
  const matchingMatkul = matkul.filter((m) => !q || m.nama.toLowerCase().includes(q) || (m.topik_utama || '').toLowerCase().includes(q)).slice(0, 3);
  const matchingRumus = rumus.filter((r) => !q || r.nama.toLowerCase().includes(q) || r.persamaan.toLowerCase().includes(q)).slice(0, 3);
  const matchingKoleksi = koleksi.filter((k) => !q || k.nama.toLowerCase().includes(q) || (k.isi || '').toLowerCase().includes(q)).slice(0, 2);
  const matchingReferensi = referensi.filter((ref) => !q || ref.judul.toLowerCase().includes(q) || (ref.penulis || '').toLowerCase().includes(q)).slice(0, 2);
  const matchingLatihan = latihan.filter((l) => !q || l.soal.toLowerCase().includes(q)).slice(0, 2);

  const hasResults =
    matchingNotes.length > 0 ||
    matchingProjects.length > 0 ||
    matchingTasks.length > 0 ||
    matchingOpps.length > 0 ||
    matchingMatkul.length > 0 ||
    matchingRumus.length > 0 ||
    matchingKoleksi.length > 0 ||
    matchingReferensi.length > 0 ||
    matchingLatihan.length > 0;

  const rowClass =
    'p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/50 hover:bg-slate-100 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-800/80 cursor-pointer flex items-center justify-between transition-colors';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[75vh]">
        {/* Search Input Bar */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3 bg-slate-50 dark:bg-slate-950/70">
          <Search className="w-4 h-4 text-slate-500" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search all notes, equations, projects, tasks, opportunities..."
            className="flex-1 bg-transparent text-xs md:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          <button
            onClick={onClose}
            className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results List */}
        <div className="p-4 overflow-y-auto space-y-4 text-xs">
          {!hasResults ? (
            <div className="p-8 text-center text-slate-500">
              No results found matching "{query}".
            </div>
          ) : (
            <>
              {/* Notes */}
              {matchingNotes.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500 flex items-center gap-1.5 px-2">
                    <BookOpen className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                    <span>Research Notes</span>
                  </div>
                  {matchingNotes.map((note) => (
                    <div
                      key={note.id}
                      onClick={() => {
                        onSelectNote(note);
                        onNavigate('knowledge');
                        onClose();
                      }}
                      className={rowClass}
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 dark:text-slate-200 truncate">{note.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{note.summary || note.content.slice(0, 80)}</div>
                      </div>
                      <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400 ml-2 shrink-0">{note.category}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Projects */}
              {matchingProjects.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500 flex items-center gap-1.5 px-2">
                    <Layers className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    <span>Projects</span>
                  </div>
                  {matchingProjects.map((p) => (
                    <div
                      key={p.id}
                      onClick={() => {
                        if (onSelectProject) onSelectProject(p.id);
                        else onNavigate('projects');
                        onClose();
                      }}
                      className={rowClass}
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 dark:text-slate-200 truncate">{p.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{p.description}</div>
                      </div>
                      <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 uppercase ml-2 shrink-0">{p.status}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Tasks */}
              {matchingTasks.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500 flex items-center gap-1.5 px-2">
                    <CheckSquare className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                    <span>Tasks</span>
                  </div>
                  {matchingTasks.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => {
                        onNavigate('command');
                        onClose();
                      }}
                      className={rowClass}
                    >
                      <div className="font-medium text-slate-900 dark:text-slate-200 truncate">{t.title}</div>
                      <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 ml-2 shrink-0">{t.priority}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Opportunities */}
              {matchingOpps.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500 flex items-center gap-1.5 px-2">
                    <Compass className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                    <span>Opportunities</span>
                  </div>
                  {matchingOpps.map((o) => (
                    <div
                      key={o.id}
                      onClick={() => {
                        if (onSelectOpportunity) onSelectOpportunity();
                        else onNavigate('career');
                        onClose();
                      }}
                      className={rowClass}
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 dark:text-slate-200 truncate">{o.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{o.organization}</div>
                      </div>
                      <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 uppercase ml-2 shrink-0">{o.type}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Matkul & Koleksi */}
              {(matchingMatkul.length > 0 || matchingKoleksi.length > 0) && (
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500 flex items-center gap-1.5 px-2">
                    <GraduationCap className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                    <span>Mata Kuliah & Koleksi</span>
                  </div>
                  {matchingMatkul.map((m) => (
                    <div
                      key={`mk-${m.id}`}
                      onClick={() => {
                        onNavigate('academic');
                        onClose();
                      }}
                      className={rowClass}
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 dark:text-slate-200 truncate">{m.nama}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{m.topik_utama}</div>
                      </div>
                      <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400 ml-2 shrink-0">{m.bidang}</span>
                    </div>
                  ))}
                  {matchingKoleksi.map((k) => (
                    <div
                      key={`kl-${k.id}`}
                      onClick={() => {
                        onNavigate('academic');
                        onClose();
                      }}
                      className={rowClass}
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 dark:text-slate-200 truncate">{k.nama}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{k.isi}</div>
                      </div>
                      <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 ml-2 shrink-0">{k.kategori}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Rumus, Referensi, Latihan */}
              {(matchingRumus.length > 0 || matchingReferensi.length > 0 || matchingLatihan.length > 0) && (
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500 flex items-center gap-1.5 px-2">
                    <Sigma className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                    <span>Rumus, Referensi & Latihan</span>
                  </div>
                  {matchingRumus.map((r) => (
                    <div
                      key={`rm-${r.id}`}
                      onClick={() => {
                        onNavigate('academic');
                        onClose();
                      }}
                      className={rowClass}
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 dark:text-slate-200 truncate">{r.nama}</div>
                        <div className="text-[11px] font-mono text-blue-600 dark:text-blue-300 truncate">{r.persamaan}</div>
                      </div>
                      <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 ml-2 shrink-0">Rumus</span>
                    </div>
                  ))}
                  {matchingReferensi.map((ref) => (
                    <div
                      key={`rf-${ref.id}`}
                      onClick={() => {
                        onNavigate('academic');
                        onClose();
                      }}
                      className={rowClass}
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 dark:text-slate-200 truncate">{ref.judul}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{ref.penulis}</div>
                      </div>
                      <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 ml-2 shrink-0">Referensi</span>
                    </div>
                  ))}
                  {matchingLatihan.map((l) => (
                    <div
                      key={`lt-${l.id}`}
                      onClick={() => {
                        onNavigate('academic');
                        onClose();
                      }}
                      className={rowClass}
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 dark:text-slate-200 truncate">{l.soal}</div>
                      </div>
                      <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 ml-2 shrink-0">{l.kesulitan || 'Latihan'}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

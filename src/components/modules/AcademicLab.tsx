import React, { useState } from 'react';
import {
  GraduationCap,
  FolderKanban,
  Sigma,
  BookMarked,
  ClipboardList,
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  Copy,
  Check,
  CheckCircle2,
  Circle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Download,
} from 'lucide-react';
import { Matkul, Koleksi, Rumus, Referensi, Latihan } from '../../types/nexus';
import { api } from '../../services/api';
import { MarkdownView } from '../common/MarkdownView';
import { MathFormula } from '../common/MathFormula';

export type AcademicTab = 'matkul' | 'koleksi' | 'rumus' | 'referensi' | 'latihan';

interface AcademicLabProps {
  matkul: Matkul[];
  koleksi: Koleksi[];
  rumus: Rumus[];
  referensi: Referensi[];
  latihan: Latihan[];
  loading: boolean;
  initialTab?: AcademicTab;
  onRefresh: () => void;
}

const BIDANG_OPTIONS = ['Fisika', 'Matematika', 'Komputasi'];
const STATUS_OPTIONS = ['Belum mulai', 'Berjalan', 'Selesai'];
const KATEGORI_OPTIONS = ['Fisika', 'Matematika', 'Referensi', 'Rumus', 'Latihan'];
const LEVEL_OPTIONS = ['Sarjana', 'Lanjut'];
const PRIORITAS_OPTIONS = ['Tinggi', 'Sedang', 'Rendah'];
const KESULITAN_OPTIONS = ['Mudah', 'Sedang', 'Sulit'];

function formatDoiUrl(doi: string): string | null {
  const trimmed = doi.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^10\./.test(trimmed)) return `https://doi.org/${encodeURIComponent(trimmed)}`;
  return null;
}

export const AcademicLab: React.FC<AcademicLabProps> = ({
  matkul,
  koleksi,
  rumus,
  referensi,
  latihan,
  loading,
  initialTab = 'matkul',
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<AcademicTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [bidangFilter, setBidangFilter] = useState('all');
  const [kategoriFilter, setKategoriFilter] = useState('all');
  const [koleksiFilter, setKoleksiFilter] = useState('all');
  const [dibacaFilter, setDibacaFilter] = useState('all');
  const [kesulitanFilter, setKesulitanFilter] = useState('all');

  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [expandedLatihan, setExpandedLatihan] = useState<Record<number, boolean>>({});
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ table: AcademicTab; id: number; label: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // AI Explain modal
  const [aiModal, setAiModal] = useState<{ title: string; content: string; loading: boolean } | null>(null);

  // Modal editor state
  const [modalType, setModalType] = useState<AcademicTab | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);

  // Form states for each table
  const [matkulForm, setMatkulForm] = useState({ nama: '', bidang: 'Fisika', topik_utama: '', status: 'Belum mulai' });
  const [koleksiForm, setKoleksiForm] = useState({
    kategori: 'Fisika',
    nama: '',
    isi: '',
    level: 'Sarjana',
    sumber: '',
    prioritas: 'Sedang',
    status: 'Belum mulai',
  });
  const [rumusForm, setRumusForm] = useState({
    koleksi_id: '',
    nama: '',
    persamaan: '',
    variabel: '',
    syarat: '',
    catatan: '',
  });
  const [refForm, setRefForm] = useState({
    judul: '',
    penulis: '',
    tahun: '',
    doi: '',
    jurnal: '',
    ringkasan: '',
    dibaca: false,
  });
  const [latihanForm, setLatihanForm] = useState({
    koleksi_id: '',
    soal: '',
    kesulitan: 'Sedang',
    jawaban: '',
    pembahasan: '',
  });

  const notify = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    if (type === 'success') {
      setTimeout(() => {
        setFeedback((prev) => (prev?.text === text ? null : prev));
      }, 3000);
    }
  };

  const handleCopyEquation = (id: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleExportSqlite = async () => {
    try {
      await api.exportSqliteDb();
      notify('success', 'File nexus.db berhasil diunduh.');
    } catch (err: any) {
      notify('error', err.message || 'Gagal mengunduh nexus.db.');
    }
  };

  const handleTabChange = (tab: AcademicTab) => {
    setActiveTab(tab);
    setSearchQuery('');
  };

  // Open create/edit modals
  const openCreateModal = (tab: AcademicTab) => {
    setEditingId(null);
    setModalType(tab);
    if (tab === 'matkul') {
      setMatkulForm({ nama: '', bidang: 'Fisika', topik_utama: '', status: 'Belum mulai' });
    } else if (tab === 'koleksi') {
      setKoleksiForm({
        kategori: 'Fisika',
        nama: '',
        isi: '',
        level: 'Sarjana',
        sumber: '',
        prioritas: 'Sedang',
        status: 'Belum mulai',
      });
    } else if (tab === 'rumus') {
      setRumusForm({
        koleksi_id: koleksiFilter !== 'all' ? koleksiFilter : koleksi[0]?.id ? String(koleksi[0].id) : '',
        nama: '',
        persamaan: '',
        variabel: '',
        syarat: '',
        catatan: '',
      });
    } else if (tab === 'referensi') {
      setRefForm({ judul: '', penulis: '', tahun: String(new Date().getFullYear()), doi: '', jurnal: '', ringkasan: '', dibaca: false });
    } else if (tab === 'latihan') {
      setLatihanForm({
        koleksi_id: koleksiFilter !== 'all' ? koleksiFilter : koleksi[0]?.id ? String(koleksi[0].id) : '',
        soal: '',
        kesulitan: 'Sedang',
        jawaban: '',
        pembahasan: '',
      });
    }
  };

  const openEditMatkul = (item: Matkul) => {
    setEditingId(item.id);
    setMatkulForm({
      nama: item.nama,
      bidang: item.bidang || 'Fisika',
      topik_utama: item.topik_utama || '',
      status: item.status || 'Belum mulai',
    });
    setModalType('matkul');
  };

  const openEditKoleksi = (item: Koleksi) => {
    setEditingId(item.id);
    setKoleksiForm({
      kategori: item.kategori || 'Fisika',
      nama: item.nama,
      isi: item.isi || '',
      level: item.level || 'Sarjana',
      sumber: item.sumber || '',
      prioritas: item.prioritas || 'Sedang',
      status: item.status || 'Belum mulai',
    });
    setModalType('koleksi');
  };

  const openEditRumus = (item: Rumus) => {
    setEditingId(item.id);
    setRumusForm({
      koleksi_id: item.koleksi_id ? String(item.koleksi_id) : '',
      nama: item.nama,
      persamaan: item.persamaan,
      variabel: item.variabel || '',
      syarat: item.syarat || '',
      catatan: item.catatan || '',
    });
    setModalType('rumus');
  };

  const openEditRef = (item: Referensi) => {
    setEditingId(item.id);
    setRefForm({
      judul: item.judul,
      penulis: item.penulis || '',
      tahun: item.tahun ? String(item.tahun) : '',
      doi: item.doi || '',
      jurnal: item.jurnal || '',
      ringkasan: item.ringkasan || '',
      dibaca: Boolean(item.dibaca),
    });
    setModalType('referensi');
  };

  const openEditLatihan = (item: Latihan) => {
    setEditingId(item.id);
    setLatihanForm({
      koleksi_id: item.koleksi_id ? String(item.koleksi_id) : '',
      soal: item.soal,
      kesulitan: item.kesulitan || 'Sedang',
      jawaban: item.jawaban || '',
      pembahasan: item.pembahasan || '',
    });
    setModalType('latihan');
  };

  // Submit handlers
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalType || isSaving) return;

    try {
      setIsSaving(true);
      if (modalType === 'matkul') {
        if (!matkulForm.nama.trim()) throw new Error('Nama mata kuliah wajib diisi.');
        if (editingId) {
          await api.updateMatkul(editingId, matkulForm);
          notify('success', 'Mata kuliah diperbarui.');
        } else {
          await api.createMatkul(matkulForm);
          notify('success', 'Mata kuliah ditambahkan.');
        }
      } else if (modalType === 'koleksi') {
        if (!koleksiForm.nama.trim()) throw new Error('Nama koleksi wajib diisi.');
        if (editingId) {
          await api.updateKoleksi(editingId, koleksiForm);
          notify('success', 'Koleksi materi diperbarui.');
        } else {
          await api.createKoleksi(koleksiForm);
          notify('success', 'Koleksi materi ditambahkan.');
        }
      } else if (modalType === 'rumus') {
        if (!rumusForm.nama.trim() || !rumusForm.persamaan.trim()) {
          throw new Error('Nama rumus dan persamaan wajib diisi.');
        }
        const payload = {
          koleksi_id: rumusForm.koleksi_id ? Number(rumusForm.koleksi_id) : null,
          nama: rumusForm.nama,
          persamaan: rumusForm.persamaan,
          variabel: rumusForm.variabel,
          syarat: rumusForm.syarat,
          catatan: rumusForm.catatan,
        };
        if (editingId) {
          await api.updateRumus(editingId, payload);
          notify('success', 'Rumus diperbarui.');
        } else {
          await api.createRumus(payload);
          notify('success', 'Rumus ditambahkan.');
        }
      } else if (modalType === 'referensi') {
        if (!refForm.judul.trim()) throw new Error('Judul referensi wajib diisi.');
        const payload = {
          judul: refForm.judul,
          penulis: refForm.penulis,
          tahun: refForm.tahun ? Number(refForm.tahun) : null,
          doi: refForm.doi,
          jurnal: refForm.jurnal,
          ringkasan: refForm.ringkasan,
          dibaca: refForm.dibaca,
        };
        if (editingId) {
          await api.updateReferensi(editingId, payload);
          notify('success', 'Referensi diperbarui.');
        } else {
          await api.createReferensi(payload);
          notify('success', 'Referensi ditambahkan.');
        }
      } else if (modalType === 'latihan') {
        if (!latihanForm.soal.trim()) throw new Error('Teks soal wajib diisi.');
        const payload = {
          koleksi_id: latihanForm.koleksi_id ? Number(latihanForm.koleksi_id) : null,
          soal: latihanForm.soal,
          kesulitan: latihanForm.kesulitan,
          jawaban: latihanForm.jawaban,
          pembahasan: latihanForm.pembahasan,
        };
        if (editingId) {
          await api.updateLatihan(editingId, payload);
          notify('success', 'Soal latihan diperbarui.');
        } else {
          await api.createLatihan(payload);
          notify('success', 'Soal latihan ditambahkan.');
        }
      }
      setModalType(null);
      setEditingId(null);
      onRefresh();
    } catch (err: any) {
      notify('error', err.message || 'Gagal menyimpan data.');
    } finally {
      setIsSaving(false);
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    try {
      const { table, id } = confirmDelete;
      if (table === 'matkul') await api.deleteMatkul(id);
      else if (table === 'koleksi') await api.deleteKoleksi(id);
      else if (table === 'rumus') await api.deleteRumus(id);
      else if (table === 'referensi') await api.deleteReferensi(id);
      else if (table === 'latihan') await api.deleteLatihan(id);
      setConfirmDelete(null);
      notify('success', 'Data berhasil dihapus.');
      onRefresh();
    } catch (err: any) {
      notify('error', err.message || 'Gagal menghapus data.');
    }
  };

  const handleQuickMatkulStatus = async (item: Matkul, newStatus: string) => {
    try {
      await api.updateMatkul(item.id, { status: newStatus });
      onRefresh();
    } catch (err: any) {
      notify('error', err.message);
    }
  };

  const handleQuickKoleksiStatus = async (item: Koleksi, newStatus: string) => {
    try {
      await api.updateKoleksi(item.id, { status: newStatus });
      onRefresh();
    } catch (err: any) {
      notify('error', err.message);
    }
  };

  const handleToggleDibaca = async (item: Referensi) => {
    try {
      await api.updateReferensi(item.id, { dibaca: !item.dibaca });
      onRefresh();
    } catch (err: any) {
      notify('error', err.message);
    }
  };

  const handleExplainWithAI = async (title: string, category: string, content: string) => {
    setAiModal({ title, content: '', loading: true });
    try {
      const res = await api.aiAssist({ action: 'explain', title, category, content });
      setAiModal({ title, content: res.result, loading: false });
    } catch (err: any) {
      setAiModal({ title, content: `Gagal memanggil AI: ${err.message}`, loading: false });
    }
  };

  const q = searchQuery.toLowerCase().trim();

  const filteredMatkul = matkul.filter((m) => {
    if (bidangFilter !== 'all' && m.bidang !== bidangFilter) return false;
    return !q || m.nama.toLowerCase().includes(q) || (m.topik_utama || '').toLowerCase().includes(q);
  });

  const filteredKoleksi = koleksi.filter((k) => {
    if (kategoriFilter !== 'all' && k.kategori !== kategoriFilter) return false;
    return (
      !q ||
      k.nama.toLowerCase().includes(q) ||
      (k.isi || '').toLowerCase().includes(q) ||
      (k.sumber || '').toLowerCase().includes(q)
    );
  });

  const filteredRumus = rumus.filter((r) => {
    if (koleksiFilter !== 'all' && String(r.koleksi_id) !== koleksiFilter) return false;
    return (
      !q ||
      r.nama.toLowerCase().includes(q) ||
      r.persamaan.toLowerCase().includes(q) ||
      (r.variabel || '').toLowerCase().includes(q) ||
      (r.syarat || '').toLowerCase().includes(q)
    );
  });

  const filteredReferensi = referensi.filter((ref) => {
    if (dibacaFilter === '1' && !ref.dibaca) return false;
    if (dibacaFilter === '0' && ref.dibaca) return false;
    return (
      !q ||
      ref.judul.toLowerCase().includes(q) ||
      (ref.penulis || '').toLowerCase().includes(q) ||
      (ref.jurnal || '').toLowerCase().includes(q) ||
      (ref.doi || '').toLowerCase().includes(q)
    );
  });

  const filteredLatihan = latihan.filter((l) => {
    if (koleksiFilter !== 'all' && String(l.koleksi_id) !== koleksiFilter) return false;
    if (kesulitanFilter !== 'all' && l.kesulitan !== kesulitanFilter) return false;
    return !q || l.soal.toLowerCase().includes(q) || (l.jawaban || '').toLowerCase().includes(q);
  });

  const statusTextColor = (status: string) => {
    if (status === 'Selesai') return 'text-emerald-700 dark:text-emerald-400';
    if (status === 'Berjalan') return 'text-amber-700 dark:text-amber-400';
    return 'text-slate-600 dark:text-slate-400';
  };

  const priorityTextColor = (p: string) => {
    if (p === 'Tinggi') return 'text-rose-700 dark:text-rose-400';
    if (p === 'Sedang') return 'text-amber-700 dark:text-amber-400';
    return 'text-slate-600 dark:text-slate-400';
  };

  const difficultyTextColor = (d: string) => {
    if (d === 'Sulit') return 'text-rose-700 dark:text-rose-400';
    if (d === 'Sedang') return 'text-amber-700 dark:text-amber-400';
    return 'text-emerald-700 dark:text-emerald-400';
  };

  const tabs: Array<{ id: AcademicTab; label: string; count: number; icon: React.ElementType }> = [
    { id: 'matkul', label: 'Mata Kuliah', count: matkul.length, icon: GraduationCap },
    { id: 'koleksi', label: 'Koleksi', count: koleksi.length, icon: FolderKanban },
    { id: 'rumus', label: 'Rumus', count: rumus.length, icon: Sigma },
    { id: 'referensi', label: 'Referensi', count: referensi.length, icon: BookMarked },
    { id: 'latihan', label: 'Latihan', count: latihan.length, icon: ClipboardList },
  ];

  const activeTabLabel = tabs.find((t) => t.id === activeTab)?.label || '';

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800/80">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <span>Akademik & Basis Data Fisika</span>
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Terintegrasi langsung dengan skema SQLite (matkul, koleksi, rumus, referensi, latihan) — siap diekspor ke nexus.db.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleExportSqlite}
            className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            title="Unduh file nexus.db (kompatibel dengan skrip Python/Colab)"
          >
            <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>Unduh nexus.db</span>
          </button>

          <button
            onClick={() => openCreateModal(activeTab)}
            className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah {activeTabLabel}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`px-4 py-2.5 rounded-lg border text-xs flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800/50 dark:text-emerald-300'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800/50 dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button onClick={() => setFeedback(null)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Segmented Tabs + Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-xs dark:shadow-none dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'}`} />
                <span>{tab.label}</span>
                <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">{tab.count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {activeTab === 'matkul' && (
            <select
              value={bidangFilter}
              onChange={(e) => setBidangFilter(e.target.value)}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:border-blue-500"
            >
              <option value="all">Semua Bidang</option>
              {BIDANG_OPTIONS.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          )}

          {activeTab === 'koleksi' && (
            <select
              value={kategoriFilter}
              onChange={(e) => setKategoriFilter(e.target.value)}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:border-blue-500"
            >
              <option value="all">Semua Kategori</option>
              {KATEGORI_OPTIONS.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
          )}

          {(activeTab === 'rumus' || activeTab === 'latihan') && (
            <select
              value={koleksiFilter}
              onChange={(e) => setKoleksiFilter(e.target.value)}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:border-blue-500"
            >
              <option value="all">Semua Koleksi</option>
              {koleksi.map((k) => (
                <option key={k.id} value={String(k.id)}>{k.nama}</option>
              ))}
            </select>
          )}

          {activeTab === 'latihan' && (
            <select
              value={kesulitanFilter}
              onChange={(e) => setKesulitanFilter(e.target.value)}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:border-blue-500"
            >
              <option value="all">Semua Tingkat</option>
              {KESULITAN_OPTIONS.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
          )}

          {activeTab === 'referensi' && (
            <select
              value={dibacaFilter}
              onChange={(e) => setDibacaFilter(e.target.value)}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:border-blue-500"
            >
              <option value="all">Semua Status</option>
              <option value="0">Belum dibaca</option>
              <option value="1">Sudah dibaca</option>
            </select>
          )}

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Cari ${activeTabLabel.toLowerCase()}...`}
              className="w-48 sm:w-56 pl-8 pr-3 py-1.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading && matkul.length === 0 && koleksi.length === 0 && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-slate-100 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
          ))}
        </div>
      )}

      {/* TAB 1: MATA KULIAH */}
      {activeTab === 'matkul' && (
        <div className="rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs dark:shadow-none">
          {filteredMatkul.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500 dark:text-slate-400">
              Belum ada mata kuliah yang sesuai. Klik &ldquo;Tambah Mata Kuliah&rdquo; untuk memulai.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                    <th className="py-3 px-4 w-12">#</th>
                    <th className="py-3 px-4">Mata Kuliah</th>
                    <th className="py-3 px-4">Bidang</th>
                    <th className="py-3 px-4">Topik Utama</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/60">
                  {filteredMatkul.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/80 transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-400 dark:text-slate-500">{idx + 1}</td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{item.nama}</td>
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400 font-mono">{item.bidang || '-'}</td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{item.topik_utama || '-'}</td>
                      <td className="py-3 px-4">
                        <select
                          value={item.status}
                          onChange={(e) => handleQuickMatkulStatus(item, e.target.value)}
                          className={`bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2 py-1 text-[11px] font-medium focus:outline-none focus:border-blue-500 cursor-pointer ${statusTextColor(item.status)}`}
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s} className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-200">{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => openEditMatkul(item)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setConfirmDelete({ table: 'matkul', id: item.id, label: item.nama })}
                          className="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer ml-1"
                          title="Hapus"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: KOLEKSI MATERI */}
      {activeTab === 'koleksi' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredKoleksi.length === 0 ? (
            <div className="col-span-full p-12 text-center text-xs text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-transparent">
              Belum ada koleksi materi yang sesuai.
            </div>
          ) : (
            filteredKoleksi.map((item) => (
              <div
                key={item.id}
                className="p-5 rounded-xl bg-white hover:bg-slate-50/80 dark:bg-slate-900/60 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-800/80 transition-colors flex flex-col justify-between gap-4 shadow-xs dark:shadow-none"
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-blue-600 dark:text-blue-400">{item.kategori}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.level || 'Sarjana'}</span>
                    </div>
                    <span className={`font-mono ${priorityTextColor(item.prioritas)}`}>
                      Prioritas {item.prioritas}
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{item.nama}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                    {item.isi || 'Belum ada deskripsi topik.'}
                  </p>
                  {item.sumber && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                      Sumber: <span className="text-slate-700 dark:text-slate-300">{item.sumber}</span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-3 font-mono tabular-nums">
                      <button
                        onClick={() => {
                          setKoleksiFilter(String(item.id));
                          setActiveTab('rumus');
                        }}
                        className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                      >
                        {item.jumlah_rumus ?? 0} rumus
                      </button>
                      <span aria-hidden="true">·</span>
                      <button
                        onClick={() => {
                          setKoleksiFilter(String(item.id));
                          setActiveTab('latihan');
                        }}
                        className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                      >
                        {item.jumlah_latihan ?? 0} latihan
                      </button>
                    </div>
                    <select
                      value={item.status}
                      onChange={(e) => handleQuickKoleksiStatus(item, e.target.value)}
                      className={`bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-2 py-0.5 text-[11px] focus:outline-none focus:border-blue-500 cursor-pointer ${statusTextColor(item.status)}`}
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s} className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-200">{s}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center justify-end gap-1">
                    <button
                      onClick={() => openEditKoleksi(item)}
                      className="px-2.5 py-1 rounded bg-slate-50 hover:bg-slate-100 dark:bg-slate-950 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => setConfirmDelete({ table: 'koleksi', id: item.id, label: item.nama })}
                      className="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      title="Hapus"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: RUMUS */}
      {activeTab === 'rumus' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredRumus.length === 0 ? (
            <div className="col-span-full p-12 text-center text-xs text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-transparent">
              Belum ada rumus tersimpan. Klik &ldquo;Tambah Rumus&rdquo; untuk mencatat persamaan baru.
            </div>
          ) : (
            filteredRumus.map((item) => (
              <div
                key={item.id}
                className="p-5 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 flex flex-col justify-between gap-4 shadow-xs dark:shadow-none"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{item.nama}</h3>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.koleksi_nama ? (
                          <span>{item.koleksi_nama} · {item.koleksi_kategori}</span>
                        ) : (
                          <span>Tanpa koleksi</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() =>
                          handleExplainWithAI(
                            item.nama,
                            item.koleksi_kategori || 'Fisika',
                            `Persamaan: ${item.persamaan}\nVariabel: ${item.variabel}\nSyarat berlaku: ${item.syarat}\nCatatan: ${item.catatan}`
                          )
                        }
                        className="p-1.5 text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 rounded hover:bg-blue-50 dark:hover:bg-blue-950/50 cursor-pointer"
                        title="Jelaskan rumus dengan Gemini AI"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => openEditRumus(item)}
                        className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        title="Edit"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setConfirmDelete({ table: 'rumus', id: item.id, label: item.nama })}
                        className="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        title="Hapus"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Equation display (KaTeX rendered + copy original text) */}
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-lg bg-blue-50/60 dark:bg-slate-950 border border-blue-200/80 dark:border-slate-800">
                    <div className="overflow-x-auto flex-1 py-0.5 text-center sm:text-left">
                      <MathFormula
                        expression={item.persamaan}
                        displayMode={true}
                        normalizePlainText={true}
                      />
                    </div>
                    <button
                      onClick={() => handleCopyEquation(item.id, item.persamaan)}
                      className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded hover:bg-blue-100/70 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                      title="Salin persamaan"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {item.variabel && (
                    <div className="text-xs text-slate-700 dark:text-slate-300">
                      <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px] block mb-0.5">Variabel</span>
                      {item.variabel}
                    </div>
                  )}

                  {item.syarat && (
                    <div className="text-xs text-slate-700 dark:text-slate-300">
                      <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px] block mb-0.5">Syarat Berlaku</span>
                      {item.syarat}
                    </div>
                  )}

                  {item.catatan && (
                    <div className="text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800/60">
                      {item.catatan}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: REFERENSI */}
      {activeTab === 'referensi' && (
        <div className="space-y-3">
          {filteredReferensi.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900/30">
              Belum ada referensi paper atau buku tersimpan. Klik &ldquo;Tambah Referensi&rdquo; untuk mencatat literatur riset.
            </div>
          ) : (
            filteredReferensi.map((item) => {
              const doiUrl = formatDoiUrl(item.doi || '');
              return (
                <div
                  key={item.id}
                  className="p-5 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 flex items-start justify-between gap-4 shadow-xs dark:shadow-none"
                >
                  <button
                    onClick={() => handleToggleDibaca(item)}
                    className="mt-0.5 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer shrink-0"
                    title={item.dibaca ? 'Tandai belum dibaca' : 'Tandai sudah dibaca'}
                  >
                    {item.dibaca ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Circle className="w-4 h-4" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <h3 className={`text-sm font-semibold ${item.dibaca ? 'text-slate-600 dark:text-slate-300' : 'text-slate-900 dark:text-white'}`}>
                      {item.judul}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{item.penulis || 'Penulis tidak dicantumkan'}</span>
                      {item.tahun && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{item.tahun}</span>
                        </>
                      )}
                      {item.jurnal && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-700 dark:text-slate-300">{item.jurnal}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className={item.dibaca ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}>
                        {item.dibaca ? 'Sudah dibaca' : 'Belum dibaca'}
                      </span>
                    </div>

                    {item.ringkasan && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-1">{item.ringkasan}</p>
                    )}

                    {doiUrl && (
                      <a
                        href={doiUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 pt-1"
                      >
                        <span>DOI: {item.doi}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => openEditRef(item)}
                      className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      title="Edit"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setConfirmDelete({ table: 'referensi', id: item.id, label: item.judul })}
                      className="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      title="Hapus"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 5: LATIHAN SOAL */}
      {activeTab === 'latihan' && (
        <div className="space-y-4">
          {filteredLatihan.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900/30">
              Belum ada soal latihan tersimpan. Klik &ldquo;Tambah Latihan&rdquo; untuk membuat bank soal.
            </div>
          ) : (
            filteredLatihan.map((item) => {
              const isOpen = Boolean(expandedLatihan[item.id]);
              return (
                <div key={item.id} className="p-5 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 space-y-3 shadow-xs dark:shadow-none">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className={`font-mono ${difficultyTextColor(item.kesulitan)}`}>
                          {item.kesulitan || 'Sedang'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.koleksi_nama || 'Umum'}</span>
                      </div>
                      <div className="text-xs md:text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                        <MarkdownView content={item.soal} />
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() =>
                          handleExplainWithAI(
                            'Pembahasan Soal Latihan',
                            item.koleksi_kategori || 'Fisika',
                            `Soal (${item.kesulitan}):\n${item.soal}\n\nJawaban tersimpan: ${item.jawaban || '(belum diisi)'}`
                          )
                        }
                        className="p-1.5 text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 rounded hover:bg-blue-50 dark:hover:bg-blue-950/50 cursor-pointer"
                        title="Bahas dengan Gemini AI"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => openEditLatihan(item)}
                        className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        title="Edit"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setConfirmDelete({ table: 'latihan', id: item.id, label: item.soal.slice(0, 40) })}
                        className="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        title="Hapus"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {(item.jawaban || item.pembahasan) && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800/60">
                      <button
                        onClick={() =>
                          setExpandedLatihan((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                        }
                        className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium cursor-pointer"
                      >
                        {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        <span>{isOpen ? 'Sembunyikan Jawaban & Pembahasan' : 'Lihat Jawaban & Pembahasan'}</span>
                      </button>

                      {isOpen && (
                        <div className="mt-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                          {item.jawaban && (
                            <div>
                              <div className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 mb-1">Jawaban</div>
                              <MarkdownView content={item.jawaban} />
                            </div>
                          )}
                          {item.pembahasan && (
                            <div>
                              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mb-1">Pembahasan</div>
                              <MarkdownView content={item.pembahasan} />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* CREATE / EDIT MODAL */}
      {modalType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-xs">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                {editingId ? 'Edit' : 'Tambah'} {tabs.find((t) => t.id === modalType)?.label}
              </h3>
              <button onClick={() => setModalType(null)} className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-4">
              {modalType === 'matkul' && (
                <>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Nama Mata Kuliah</label>
                    <input
                      type="text"
                      required
                      value={matkulForm.nama}
                      onChange={(e) => setMatkulForm({ ...matkulForm, nama: e.target.value })}
                      placeholder="misal: Fisika Kuantum I"
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-mono text-slate-600 dark:text-slate-400">Bidang</label>
                      <select
                        value={matkulForm.bidang}
                        onChange={(e) => setMatkulForm({ ...matkulForm, bidang: e.target.value })}
                        className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                      >
                        {BIDANG_OPTIONS.map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-mono text-slate-600 dark:text-slate-400">Status</label>
                      <select
                        value={matkulForm.status}
                        onChange={(e) => setMatkulForm({ ...matkulForm, status: e.target.value })}
                        className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Topik Utama</label>
                    <textarea
                      rows={3}
                      value={matkulForm.topik_utama}
                      onChange={(e) => setMatkulForm({ ...matkulForm, topik_utama: e.target.value })}
                      placeholder="misal: Kirchhoff, Thevenin dan Norton, RLC"
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 resize-none"
                    />
                  </div>
                </>
              )}

              {modalType === 'koleksi' && (
                <>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Nama Koleksi</label>
                    <input
                      type="text"
                      required
                      value={koleksiForm.nama}
                      onChange={(e) => setKoleksiForm({ ...koleksiForm, nama: e.target.value })}
                      placeholder="misal: Mekanika Klasik"
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-mono text-slate-600 dark:text-slate-400">Kategori</label>
                      <select
                        value={koleksiForm.kategori}
                        onChange={(e) => setKoleksiForm({ ...koleksiForm, kategori: e.target.value })}
                        className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                      >
                        {KATEGORI_OPTIONS.map((k) => (
                          <option key={k} value={k}>{k}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-mono text-slate-600 dark:text-slate-400">Level</label>
                      <select
                        value={koleksiForm.level}
                        onChange={(e) => setKoleksiForm({ ...koleksiForm, level: e.target.value })}
                        className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                      >
                        {LEVEL_OPTIONS.map((l) => (
                          <option key={l} value={l}>{l}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-mono text-slate-600 dark:text-slate-400">Prioritas</label>
                      <select
                        value={koleksiForm.prioritas}
                        onChange={(e) => setKoleksiForm({ ...koleksiForm, prioritas: e.target.value })}
                        className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                      >
                        {PRIORITAS_OPTIONS.map((p) => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-mono text-slate-600 dark:text-slate-400">Status</label>
                      <select
                        value={koleksiForm.status}
                        onChange={(e) => setKoleksiForm({ ...koleksiForm, status: e.target.value })}
                        className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Sumber / Buku Utama</label>
                    <input
                      type="text"
                      value={koleksiForm.sumber}
                      onChange={(e) => setKoleksiForm({ ...koleksiForm, sumber: e.target.value })}
                      placeholder="misal: Goldstein / Strang"
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Isi / Cakupan Materi</label>
                    <textarea
                      rows={3}
                      value={koleksiForm.isi}
                      onChange={(e) => setKoleksiForm({ ...koleksiForm, isi: e.target.value })}
                      placeholder="misal: Hukum Newton, energi, momentum"
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 resize-none"
                    />
                  </div>
                </>
              )}

              {modalType === 'rumus' && (
                <>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Koleksi Terkait</label>
                    <select
                      value={rumusForm.koleksi_id}
                      onChange={(e) => setRumusForm({ ...rumusForm, koleksi_id: e.target.value })}
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    >
                      <option value="">-- Tanpa koleksi --</option>
                      {koleksi.map((k) => (
                        <option key={k.id} value={String(k.id)}>{k.nama} ({k.kategori})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Nama Rumus</label>
                    <input
                      type="text"
                      required
                      value={rumusForm.nama}
                      onChange={(e) => setRumusForm({ ...rumusForm, nama: e.target.value })}
                      placeholder="misal: Hukum II Newton"
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Persamaan</label>
                    <input
                      type="text"
                      required
                      value={rumusForm.persamaan}
                      onChange={(e) => setRumusForm({ ...rumusForm, persamaan: e.target.value })}
                      placeholder="misal: F = m * a atau \frac{1}{2}mv^2"
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 font-mono text-blue-700 dark:text-blue-200 focus:outline-none focus:border-blue-500"
                    />
                    {rumusForm.persamaan.trim() && (
                      <div className="mt-2 px-3 py-2.5 rounded-lg bg-blue-50/60 dark:bg-slate-950/80 border border-blue-200/80 dark:border-slate-800/80 text-center overflow-x-auto">
                        <div className="text-[10px] font-mono text-slate-500 mb-1 text-left">Pratinjau</div>
                        <MathFormula
                          expression={rumusForm.persamaan}
                          displayMode={true}
                          normalizePlainText={true}
                        />
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Variabel & Satuan</label>
                    <input
                      type="text"
                      value={rumusForm.variabel}
                      onChange={(e) => setRumusForm({ ...rumusForm, variabel: e.target.value })}
                      placeholder="misal: F gaya (N), m massa (kg), a percepatan (m/s^2)"
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Syarat Berlaku</label>
                    <input
                      type="text"
                      value={rumusForm.syarat}
                      onChange={(e) => setRumusForm({ ...rumusForm, syarat: e.target.value })}
                      placeholder="misal: Kecepatan jauh lebih kecil dari cahaya"
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Catatan Tambahan</label>
                    <textarea
                      rows={2}
                      value={rumusForm.catatan}
                      onChange={(e) => setRumusForm({ ...rumusForm, catatan: e.target.value })}
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 resize-none"
                    />
                  </div>
                </>
              )}

              {modalType === 'referensi' && (
                <>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Judul Paper / Buku</label>
                    <input
                      type="text"
                      required
                      value={refForm.judul}
                      onChange={(e) => setRefForm({ ...refForm, judul: e.target.value })}
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <label className="font-mono text-slate-600 dark:text-slate-400">Penulis</label>
                      <input
                        type="text"
                        value={refForm.penulis}
                        onChange={(e) => setRefForm({ ...refForm, penulis: e.target.value })}
                        className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="font-mono text-slate-600 dark:text-slate-400">Tahun</label>
                      <input
                        type="number"
                        value={refForm.tahun}
                        onChange={(e) => setRefForm({ ...refForm, tahun: e.target.value })}
                        className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-mono text-slate-600 dark:text-slate-400">Jurnal / Penerbit</label>
                      <input
                        type="text"
                        value={refForm.jurnal}
                        onChange={(e) => setRefForm({ ...refForm, jurnal: e.target.value })}
                        className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="font-mono text-slate-600 dark:text-slate-400">DOI</label>
                      <input
                        type="text"
                        value={refForm.doi}
                        onChange={(e) => setRefForm({ ...refForm, doi: e.target.value })}
                        placeholder="10.xxxx/..."
                        className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 font-mono text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Ringkasan</label>
                    <textarea
                      rows={3}
                      value={refForm.ringkasan}
                      onChange={(e) => setRefForm({ ...refForm, ringkasan: e.target.value })}
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 resize-none"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={refForm.dibaca}
                      onChange={(e) => setRefForm({ ...refForm, dibaca: e.target.checked })}
                      className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 accent-blue-600"
                    />
                    <span>Sudah dibaca</span>
                  </label>
                </>
              )}

              {modalType === 'latihan' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-mono text-slate-600 dark:text-slate-400">Koleksi Terkait</label>
                      <select
                        value={latihanForm.koleksi_id}
                        onChange={(e) => setLatihanForm({ ...latihanForm, koleksi_id: e.target.value })}
                        className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                      >
                        <option value="">-- Tanpa koleksi --</option>
                        {koleksi.map((k) => (
                          <option key={k.id} value={String(k.id)}>{k.nama}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-mono text-slate-600 dark:text-slate-400">Tingkat Kesulitan</label>
                      <select
                        value={latihanForm.kesulitan}
                        onChange={(e) => setLatihanForm({ ...latihanForm, kesulitan: e.target.value })}
                        className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                      >
                        {KESULITAN_OPTIONS.map((k) => (
                          <option key={k} value={k}>{k}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Soal</label>
                    <textarea
                      required
                      rows={4}
                      value={latihanForm.soal}
                      onChange={(e) => setLatihanForm({ ...latihanForm, soal: e.target.value })}
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Jawaban</label>
                    <textarea
                      rows={2}
                      value={latihanForm.jawaban}
                      onChange={(e) => setLatihanForm({ ...latihanForm, jawaban: e.target.value })}
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Pembahasan</label>
                    <textarea
                      rows={3}
                      value={latihanForm.pembahasan}
                      onChange={(e) => setLatihanForm({ ...latihanForm, pembahasan: e.target.value })}
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalType(null)}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-medium cursor-pointer"
                >
                  {isSaving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODAL */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-6 space-y-4 text-xs">
            <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Hapus Data</h3>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              Yakin ingin menghapus <span className="text-slate-900 dark:text-slate-200 font-medium">&ldquo;{confirmDelete.label}&rdquo;</span>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmDelete(null)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 font-medium cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={executeDelete}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI EXPLAIN MODAL */}
      {aiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h3 className="font-semibold text-sm text-slate-900 dark:text-white">{aiModal.title}</h3>
              </div>
              <button
                onClick={() => setAiModal(null)}
                className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              {aiModal.loading ? (
                <div className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">Meminta penjelasan dari Gemini AI...</div>
              ) : (
                <MarkdownView content={aiModal.content} />
              )}
            </div>
            <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex justify-end">
              <button
                onClick={() => setAiModal(null)}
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

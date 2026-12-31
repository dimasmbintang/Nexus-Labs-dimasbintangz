import React, { useState } from 'react';
import { Download, Upload, Database, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { api } from '../../services/api';

interface ExportImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRefreshAll: () => void;
}

export const ExportImportModal: React.FC<ExportImportModalProps> = ({
  isOpen,
  onClose,
  onRefreshAll,
}) => {
  const [status, setStatus] = useState<{ success: boolean; message: string } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isExporting, setIsExporting] = useState<'json' | 'sqlite' | null>(null);

  if (!isOpen) return null;

  const handleExportJson = async () => {
    try {
      setIsExporting('json');
      setStatus(null);
      await api.exportWorkspace();
      setStatus({ success: true, message: 'Backup JSON berhasil diunduh.' });
    } catch (err: any) {
      setStatus({ success: false, message: err.message || 'Gagal mengekspor JSON.' });
    } finally {
      setIsExporting(null);
    }
  };

  const handleExportSqlite = async () => {
    try {
      setIsExporting('sqlite');
      setStatus(null);
      await api.exportSqliteDb();
      setStatus({ success: true, message: 'File SQLite nexus.db berhasil diunduh.' });
    } catch (err: any) {
      setStatus({ success: false, message: err.message || 'Gagal mengunduh nexus.db.' });
    } finally {
      setIsExporting(null);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      setStatus(null);
      const text = await file.text();
      const parsed = JSON.parse(text);

      const res = await api.importWorkspace(parsed);
      setStatus({ success: true, message: res.message || 'Workspace restored successfully!' });
      onRefreshAll();
    } catch (err: any) {
      setStatus({ success: false, message: `Import error: ${err.message}` });
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col text-xs">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Workspace Persistence & Backups</h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Overview Info */}
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 space-y-1.5 leading-relaxed text-slate-700 dark:text-slate-300">
            <div className="font-medium text-slate-900 dark:text-white flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400" />
              <span>Server-Side SQLite (better-sqlite3)</span>
            </div>
            <p className="text-slate-600 dark:text-slate-400 text-[11px]">
              All research notes, equations, project roadmaps, AI chats, and career credentials are saved to local SQLite storage with Write-Ahead Logging (WAL) enabled.
            </p>
          </div>

          {/* Export Section */}
          <div className="space-y-2">
            <div className="font-medium text-slate-800 dark:text-slate-200">1. Full Workspace Export</div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Download your complete workspace in structured JSON format or export the raw SQLite database file.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleExportJson}
                disabled={isExporting !== null}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-medium flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{isExporting === 'json' ? 'Mengunduh...' : 'Download Workspace JSON'}</span>
              </button>
              <button
                onClick={handleExportSqlite}
                disabled={isExporting !== null}
                className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white font-medium flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Database className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>{isExporting === 'sqlite' ? 'Menyiapkan...' : 'Download nexus.db (SQLite)'}</span>
              </button>
            </div>
          </div>

          {/* Import Section */}
          <div className="space-y-2 pt-4 border-t border-slate-200 dark:border-slate-800/80">
            <div className="font-medium text-slate-800 dark:text-slate-200">2. Restore Workspace Backup</div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Select a previously exported JSON backup file to overwrite and restore your database records.
            </p>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium cursor-pointer transition-colors">
              <Upload className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{isUploading ? 'Importing database...' : 'Select JSON Backup'}</span>
              <input
                type="file"
                accept=".json"
                onChange={handleFileUpload}
                disabled={isUploading}
                className="hidden"
              />
            </label>
          </div>

          {status && (
            <div
              className={`p-3 rounded-lg flex items-center gap-2 text-xs ${
                status.success
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/50'
              }`}
            >
              {status.success ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
              )}
              <span>{status.message}</span>
            </div>
          )}
        </div>

        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Cpu,
  Send,
  Sparkles,
  BookOpen,
  X,
  Plus,
  Atom,
  Code2,
  Boxes,
  FileSearch,
  FolderGit2,
  RotateCcw,
  Edit2,
  Trash2,
} from 'lucide-react';
import { Note, PromptTemplate, ChatMessage } from '../../types/nexus';
import { MarkdownView } from '../common/MarkdownView';
import { api } from '../../services/api';

interface AIStudioProps {
  notes: Note[];
  prompts: PromptTemplate[];
  initialAttachedNote?: Note | null;
  onClearInitialNote?: () => void;
  onRefreshPrompts: () => void;
}

interface DomainPersona {
  id: string;
  name: string;
  title: string;
  icon: React.ElementType;
  description: string;
}

const PERSONAS: DomainPersona[] = [
  {
    id: 'general',
    name: 'NEXUS General',
    title: 'Cross-Disciplinary STEM Advisor',
    icon: Sparkles,
    description: 'First-principles synthesis across scientific inquiry, computing, and technology design.',
  },
  {
    id: 'physics',
    name: 'Physics & Math',
    title: 'Theoretical & Computational Specialist',
    icon: Atom,
    description: 'Quantum dynamics, Hamiltonians, symplectic integrators, wavepacket simulations, and PDEs.',
  },
  {
    id: 'programming',
    name: 'High-Perf Code',
    title: 'Software Architect & Algorithms',
    icon: Code2,
    description: 'TypeScript, React 19, Python/JAX, C++, SIMD, memory locality, and algorithmic efficiency.',
  },
  {
    id: 'web3',
    name: 'Web3 & Cryptography',
    title: 'Zero-Knowledge & Decentralized Systems',
    icon: Boxes,
    description: 'ZK-SNARKs, Circom circuits, polynomial commitments, EVM contracts, and compute provenance.',
  },
  {
    id: 'research',
    name: 'Academic Research',
    title: 'Literature Review & Peer Critique',
    icon: FileSearch,
    description: 'Academic abstracts, methodology auditing, peer-review feedback, and experimental design.',
  },
  {
    id: 'project',
    name: 'Project Architect',
    title: 'Technical Roadmaps & Milestone Engineering',
    icon: FolderGit2,
    description: 'Decomposing complex scientific ideas into weekly milestones, dependencies, and deliverables.',
  },
];

export const AIStudio: React.FC<AIStudioProps> = ({
  notes,
  prompts,
  initialAttachedNote,
  onClearInitialNote,
  onRefreshPrompts,
}) => {
  const [activeDomain, setActiveDomain] = useState<string>('physics');
  const [inputMessage, setInputMessage] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [attachedNote, setAttachedNote] = useState<Note | null>(null);
  const [showNotePicker, setShowNotePicker] = useState(false);
  const [showPromptPicker, setShowPromptPicker] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Prompt Library create/edit state
  const [isPromptFormOpen, setIsPromptFormOpen] = useState(false);
  const [editingPromptId, setEditingPromptId] = useState<string | null>(null);
  const [promptTitle, setPromptTitle] = useState('');
  const [promptDesc, setPromptDesc] = useState('');
  const [promptBody, setPromptBody] = useState('');
  const [promptDomain, setPromptDomain] = useState('physics');
  const [promptDeleteTarget, setPromptDeleteTarget] = useState<PromptTemplate | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const notify = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    if (type === 'success') {
      setTimeout(() => {
        setFeedback((prev) => (prev?.text === text ? null : prev));
      }, 2800);
    }
  };

  const loadHistory = useCallback(async (domain: string) => {
    try {
      setIsLoadingHistory(true);
      const rows = await api.getChatMessages(domain);
      setMessages(
        rows.map((r) => ({
          id: r.id,
          role: r.role,
          content: r.content,
          domain: r.domain,
          created_at: r.created_at,
          timestamp: new Date(r.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }))
      );
    } catch (err: any) {
      console.error('Failed to load chat history:', err);
      setMessages([]);
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    loadHistory(activeDomain);
  }, [activeDomain, loadHistory]);

  useEffect(() => {
    if (initialAttachedNote) {
      setAttachedNote(initialAttachedNote);
      const cat = initialAttachedNote.category.toLowerCase();
      if (['physics', 'ai', 'programming', 'web3', 'research'].includes(cat)) {
        setActiveDomain(cat === 'ai' ? 'physics' : cat);
      }
      if (onClearInitialNote) onClearInitialNote();
    }
  }, [initialAttachedNote, onClearInitialNote]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const activePersona = PERSONAS.find((p) => p.id === activeDomain) || PERSONAS[0];

  const handleSendMessage = async (customText?: string) => {
    const textToSend = customText || inputMessage;
    if (!textToSend.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content: textToSend.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInputMessage('');
    setIsLoading(true);

    try {
      const response = await api.aiChat({
        domain: activeDomain,
        message: userMsg.content,
        history: newHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        noteId: attachedNote ? attachedNote.id : null,
      });

      const assistantMsg: ChatMessage = {
        id: response.assistantMessageId || `msg-${Date.now()}-ai`,
        role: 'assistant',
        content: response.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      const errorMsg: ChatMessage = {
        id: `msg-err-${Date.now()}`,
        role: 'assistant',
        content: `Error communicating with Gemini: ${err.message}. Please verify your GEMINI_API_KEY is configured in Settings > Secrets.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleApplyPrompt = (promptText: string) => {
    setInputMessage(promptText);
    setShowPromptPicker(false);
  };

  const openCreatePrompt = () => {
    setEditingPromptId(null);
    setPromptTitle('');
    setPromptDesc('');
    setPromptBody('');
    setPromptDomain(activeDomain);
    setIsPromptFormOpen(true);
  };

  const openEditPrompt = (p: PromptTemplate) => {
    setEditingPromptId(p.id);
    setPromptTitle(p.title);
    setPromptDesc(p.description || '');
    setPromptBody(p.prompt);
    setPromptDomain(p.domain);
    setIsPromptFormOpen(true);
  };

  const handleSavePrompt = async () => {
    if (!promptTitle.trim() || !promptBody.trim()) {
      notify('error', 'Judul dan isi prompt wajib diisi.');
      return;
    }
    try {
      if (editingPromptId) {
        await api.updatePrompt(editingPromptId, {
          title: promptTitle.trim(),
          domain: promptDomain,
          description: promptDesc.trim(),
          prompt: promptBody.trim(),
        });
        notify('success', 'Prompt template diperbarui.');
      } else {
        await api.createPrompt({
          title: promptTitle.trim(),
          domain: promptDomain,
          prompt: promptBody.trim(),
          description: promptDesc.trim() || 'Custom research prompt template',
        });
        notify('success', 'Prompt template ditambahkan.');
      }
      setIsPromptFormOpen(false);
      setEditingPromptId(null);
      onRefreshPrompts();
    } catch (err: any) {
      notify('error', err.message || 'Gagal menyimpan prompt.');
    }
  };

  const executeDeletePrompt = async () => {
    if (!promptDeleteTarget) return;
    try {
      await api.deletePrompt(promptDeleteTarget.id);
      setPromptDeleteTarget(null);
      notify('success', 'Prompt dihapus.');
      onRefreshPrompts();
    } catch (err: any) {
      notify('error', err.message || 'Gagal menghapus prompt.');
    }
  };

  const handleConfirmClearChat = async () => {
    try {
      await api.clearChatMessages(activeDomain);
      setMessages([]);
      setShowClearConfirm(false);
      notify('success', 'Riwayat percakapan dihapus.');
    } catch (err: any) {
      notify('error', err.message || 'Gagal menghapus riwayat.');
    }
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col md:flex-row overflow-hidden bg-slate-50 dark:bg-[#090D16]">
      {/* Left Sidebar: 6 Specialized Personas & Attached Context */}
      <div className="w-full md:w-80 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0A0F1D] flex flex-col shrink-0 max-h-60 md:max-h-none">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-xs font-semibold text-slate-900 dark:text-white">AI Studio Personas</h2>
          </div>
          <button
            onClick={() => setShowClearConfirm(true)}
            disabled={messages.length === 0}
            className="p-1 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-40 rounded hover:bg-slate-100 dark:hover:bg-slate-900 cursor-pointer"
            title="Clear Chat History"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Persona Selectors */}
        <div className="flex-1 p-2 space-y-1 overflow-y-auto">
          {PERSONAS.map((persona) => {
            const Icon = persona.icon;
            const isSelected = activeDomain === persona.id;

            return (
              <button
                key={persona.id}
                onClick={() => setActiveDomain(persona.id)}
                className={`w-full text-left p-3 rounded-lg transition-colors cursor-pointer border ${
                  isSelected
                    ? 'bg-blue-50 dark:bg-blue-600/15 border-blue-200 dark:border-blue-500/30'
                    : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-900/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-blue-600/15 dark:bg-blue-600/30 text-blue-600 dark:text-blue-400'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-xs font-semibold truncate ${
                        isSelected ? 'text-blue-900 dark:text-white' : 'text-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {persona.name}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate">
                      {persona.title}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Attached Workspace Note Section */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-950/40 space-y-2 hidden md:block">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <span>Grounding Context</span>
            <button
              onClick={() => setShowNotePicker(true)}
              className="text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Attach Note</span>
            </button>
          </div>

          {attachedNote ? (
            <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 flex items-start justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-blue-700 dark:text-blue-300 font-medium truncate">
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{attachedNote.title}</span>
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                  {attachedNote.category} · Attached to prompt context
                </div>
              </div>
              <button
                onClick={() => setAttachedNote(null)}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white p-0.5 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="p-2 text-center rounded bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800/60 text-[11px] text-slate-500 dark:text-slate-400">
              No note attached. Assistant operates with general domain knowledge.
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Chat Viewport */}
      <div className="flex-1 flex flex-col overflow-hidden bg-slate-50 dark:bg-[#090D16] min-w-0">
        {feedback && (
          <div
            className={`px-6 py-2 border-b text-xs flex items-center justify-between ${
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

        {/* Active Persona Header */}
        <div className="px-4 md:px-6 py-3 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-950/40 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-600/20 border border-blue-200 dark:border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
              <activePersona.icon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <span>{activePersona.name}</span>
                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">· gemini-3.8-flash</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{activePersona.description}</div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setShowNotePicker(true)}
              className="md:hidden px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 flex items-center gap-1 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setShowPromptPicker(true)}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Prompt Library</span>
            </button>
          </div>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 p-4 md:p-6 overflow-y-auto space-y-4">
          {isLoadingHistory ? (
            <div className="p-8 text-center text-xs text-slate-500">Memuat riwayat percakapan...</div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500 dark:text-slate-400 max-w-md mx-auto space-y-4">
              <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-blue-600 dark:text-blue-400">
                <activePersona.icon className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{activePersona.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Ask to derive Lagrangian mechanics, optimize JAX automatic differentiation kernels, design ZK circuits, or critique a research manuscript.
                </p>
              </div>

              <div className="w-full space-y-1.5 pt-2">
                {prompts
                  .filter((p) => p.domain === activeDomain || p.domain === 'general')
                  .slice(0, 3)
                  .map((prompt) => (
                    <button
                      key={prompt.id}
                      onClick={() => handleSendMessage(prompt.prompt)}
                      className="w-full text-left p-2.5 rounded-lg bg-white dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer line-clamp-1"
                    >
                      {prompt.title}
                    </button>
                  ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 max-w-4xl ${msg.role === 'user' ? 'ml-auto justify-end' : 'mr-auto justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-600/20 border border-blue-200 dark:border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0 mt-0.5">
                    <activePersona.icon className="w-3.5 h-3.5" />
                  </div>
                )}

                <div
                  className={`p-4 rounded-xl text-xs md:text-sm leading-relaxed max-w-3xl ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white ml-auto'
                      : 'bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 mb-1 text-[10px] font-mono opacity-70">
                    <span>{msg.role === 'user' ? 'You' : activePersona.name}</span>
                    <span className="tabular-nums">{msg.timestamp}</span>
                  </div>

                  {msg.role === 'user' ? (
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  ) : (
                    <MarkdownView content={msg.content} />
                  )}
                </div>
              </div>
            ))
          )}

          {isLoading && (
            <div className="flex gap-3 max-w-4xl mr-auto justify-start">
              <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-600/20 border border-blue-200 dark:border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0 mt-0.5">
                <activePersona.icon className="w-3.5 h-3.5 animate-spin" />
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-500 dark:bg-blue-400 animate-pulse" />
                <span>Generating theoretical formulation & reasoning...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-950/60">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-end gap-2 max-w-4xl mx-auto"
          >
            <div className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl overflow-hidden focus-within:border-blue-500 transition-colors">
              <textarea
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                rows={2}
                placeholder={`Ask ${activePersona.name} (Shift+Enter for newline)...`}
                className="w-full p-3 bg-transparent text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none resize-none leading-relaxed"
              />
            </div>

            <button
              type="submit"
              disabled={!inputMessage.trim() || isLoading}
              className="p-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white transition-colors cursor-pointer shrink-0"
              title="Send Message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Note Picker Modal */}
      {showNotePicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
              <h3 className="font-semibold text-xs text-slate-900 dark:text-white">Attach Research Note as AI Context</h3>
              <button
                onClick={() => setShowNotePicker(false)}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 overflow-y-auto space-y-2">
              {notes.map((n) => (
                <div
                  key={n.id}
                  onClick={() => {
                    setAttachedNote(n);
                    setShowNotePicker(false);
                  }}
                  className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800/80 cursor-pointer transition-colors"
                >
                  <div className="font-medium text-xs text-slate-900 dark:text-white line-clamp-1">{n.title}</div>
                  <div className="text-[10px] font-mono text-blue-600 dark:text-blue-400 mt-1">{n.category}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Prompt Library Modal */}
      {showPromptPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
              <div>
                <h3 className="font-semibold text-sm text-slate-900 dark:text-white">STEM Prompt Library</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Curated derivation, optimization, and research templates</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (isPromptFormOpen) setIsPromptFormOpen(false);
                    else openCreatePrompt();
                  }}
                  className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium cursor-pointer"
                >
                  {isPromptFormOpen ? 'View Templates' : '+ Custom Prompt'}
                </button>
                <button
                  onClick={() => setShowPromptPicker(false)}
                  className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {isPromptFormOpen ? (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="font-mono text-slate-600 dark:text-slate-400">Template Title</label>
                      <input
                        type="text"
                        value={promptTitle}
                        onChange={(e) => setPromptTitle(e.target.value)}
                        placeholder="e.g. Monte Carlo Error Analysis"
                        className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="font-mono text-slate-600 dark:text-slate-400">Domain</label>
                      <select
                        value={promptDomain}
                        onChange={(e) => setPromptDomain(e.target.value)}
                        className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                      >
                        {PERSONAS.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                        <option value="ai">AI & ML</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Description (optional)</label>
                    <input
                      type="text"
                      value={promptDesc}
                      onChange={(e) => setPromptDesc(e.target.value)}
                      placeholder="Short summary of when to use this prompt"
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="font-mono text-slate-600 dark:text-slate-400">Prompt Body</label>
                    <textarea
                      value={promptBody}
                      onChange={(e) => setPromptBody(e.target.value)}
                      rows={5}
                      placeholder="Enter prompt instructions..."
                      className="w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => setIsPromptFormOpen(false)}
                      className="px-3.5 py-2 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSavePrompt}
                      className="px-4 py-2 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium cursor-pointer"
                    >
                      {editingPromptId ? 'Update Template' : 'Save to Prompt Library'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {prompts.map((p) => (
                    <div
                      key={p.id}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1 gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">{p.title}</span>
                          <span className="font-mono text-blue-600 dark:text-blue-400 text-[10px] uppercase shrink-0">{p.domain}</span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                          {p.description || p.prompt}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          {Boolean(p.is_custom) && (
                            <>
                              <button
                                onClick={() => openEditPrompt(p)}
                                className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                                title="Edit prompt"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setPromptDeleteTarget(p)}
                                className="p-1.5 rounded text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                title="Delete prompt"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                        <button
                          onClick={() => handleApplyPrompt(p.prompt)}
                          className="px-3 py-1 rounded bg-white dark:bg-slate-900 hover:bg-blue-600 border border-slate-300 dark:border-slate-700 hover:border-blue-600 text-slate-700 dark:text-slate-300 hover:text-white text-xs font-medium transition-colors cursor-pointer"
                        >
                          Use Template
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Clear Chat Confirmation Modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-6 space-y-4 text-xs">
            <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Hapus Riwayat Chat</h3>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              Hapus semua pesan tersimpan pada persona{' '}
              <span className="font-medium text-slate-900 dark:text-slate-200">{activePersona.name}</span>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmClearChat}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Prompt Confirmation Modal */}
      {promptDeleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-6 space-y-4 text-xs">
            <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Hapus Prompt Template</h3>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              Yakin ingin menghapus prompt{' '}
              <span className="font-medium text-slate-900 dark:text-slate-200">&ldquo;{promptDeleteTarget.title}&rdquo;</span>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPromptDeleteTarget(null)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={executeDeletePrompt}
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

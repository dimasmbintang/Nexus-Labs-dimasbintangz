import React, { useState, useEffect } from 'react';
import {
  Compass,
  Plus,
  ExternalLink,
  Calendar,
  Trash2,
  Edit2,
  X,
  Award,
  Briefcase,
} from 'lucide-react';
import {
  Skill,
  Opportunity,
  Experience,
  Certificate,
  OpportunityType,
  OpportunityStatus,
} from '../../types/nexus';
import { api } from '../../services/api';

interface CareerLabProps {
  skills: Skill[];
  opportunities: Opportunity[];
  experiences: Experience[];
  certificates: Certificate[];
  initialTab?: 'opportunities' | 'skills' | 'portfolio';
  loading: boolean;
  onRefresh: () => void;
}

type ConfirmTarget =
  | { kind: 'opportunity'; id: string; label: string }
  | { kind: 'skill'; id: string; label: string }
  | { kind: 'experience'; id: string; label: string }
  | { kind: 'certificate'; id: string; label: string };

export const CareerLab: React.FC<CareerLabProps> = ({
  skills,
  opportunities,
  experiences,
  certificates,
  initialTab = 'opportunities',
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<'opportunities' | 'skills' | 'portfolio'>(initialTab);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Opportunity Modal
  const [isOppModalOpen, setIsOppModalOpen] = useState(false);
  const [oppTitle, setOppTitle] = useState('');
  const [oppOrg, setOppOrg] = useState('');
  const [oppType, setOppType] = useState<OpportunityType>('research');
  const [oppDeadline, setOppDeadline] = useState('');
  const [oppStatus, setOppStatus] = useState<OpportunityStatus>('discovering');
  const [oppLink, setOppLink] = useState('');
  const [oppNotes, setOppNotes] = useState('');
  const [editingOppId, setEditingOppId] = useState<string | null>(null);

  // Skill Modal (Add & Edit)
  const [isSkillModalOpen, setIsSkillModalOpen] = useState(false);
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);
  const [skillName, setSkillName] = useState('');
  const [skillCategory, setSkillCategory] = useState('Physics');
  const [skillLevel, setSkillLevel] = useState(3);
  const [skillTarget, setSkillTarget] = useState(5);
  const [skillResources, setSkillResources] = useState('');

  // Experience Modal (Add & Edit)
  const [isExpModalOpen, setIsExpModalOpen] = useState(false);
  const [editingExpId, setEditingExpId] = useState<string | null>(null);
  const [expTitle, setExpTitle] = useState('');
  const [expOrg, setExpOrg] = useState('');
  const [expPeriod, setExpPeriod] = useState('');
  const [expDesc, setExpDesc] = useState('');

  // Certificate Modal (Add & Edit)
  const [isCertModalOpen, setIsCertModalOpen] = useState(false);
  const [editingCertId, setEditingCertId] = useState<string | null>(null);
  const [certTitle, setCertTitle] = useState('');
  const [certIssuer, setCertIssuer] = useState('');
  const [certLabel, setCertLabel] = useState('Verified Credential');
  const [certYear, setCertYear] = useState(String(new Date().getFullYear()));
  const [certLink, setCertLink] = useState('');

  const notify = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    if (type === 'success') {
      setTimeout(() => {
        setFeedback((prev) => (prev?.text === text ? null : prev));
      }, 3000);
    }
  };

  const filteredOpportunities = opportunities.filter((opp) => {
    if (statusFilter !== 'all' && opp.status !== statusFilter) return false;
    if (typeFilter !== 'all' && opp.type !== typeFilter) return false;
    return true;
  });

  const skillsByCategory = skills.reduce((acc, skill) => {
    if (!acc[skill.category]) acc[skill.category] = [];
    acc[skill.category].push(skill);
    return acc;
  }, {} as Record<string, Skill[]>);

  const calculateDaysRemaining = (dueDateStr?: string | null) => {
    if (!dueDateStr) return null;
    const due = new Date(dueDateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    due.setHours(0, 0, 0, 0);
    return Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  };

  // --- Opportunity CRUD ---
  const handleOpenCreateOpp = () => {
    setEditingOppId(null);
    setOppTitle('');
    setOppOrg('');
    setOppType('research');
    setOppDeadline('');
    setOppStatus('discovering');
    setOppLink('');
    setOppNotes('');
    setIsOppModalOpen(true);
  };

  const handleOpenEditOpp = (opp: Opportunity) => {
    setEditingOppId(opp.id);
    setOppTitle(opp.title);
    setOppOrg(opp.organization);
    setOppType(opp.type);
    setOppDeadline(opp.deadline || '');
    setOppStatus(opp.status);
    setOppLink(opp.link || '');
    setOppNotes(opp.notes || '');
    setIsOppModalOpen(true);
  };

  const handleSaveOpp = async () => {
    if (!oppTitle.trim() || !oppOrg.trim()) {
      notify('error', 'Judul dan institusi wajib diisi.');
      return;
    }
    try {
      const payload = {
        title: oppTitle.trim(),
        organization: oppOrg.trim(),
        type: oppType,
        deadline: oppDeadline || null,
        status: oppStatus,
        link: oppLink.trim(),
        notes: oppNotes.trim(),
      };
      if (editingOppId) {
        await api.updateOpportunity(editingOppId, payload);
        notify('success', 'Opportunity diperbarui.');
      } else {
        await api.createOpportunity(payload);
        notify('success', 'Opportunity ditambahkan.');
      }
      setIsOppModalOpen(false);
      onRefresh();
    } catch (err: any) {
      notify('error', err.message || 'Gagal menyimpan opportunity.');
    }
  };

  // --- Skill CRUD ---
  const handleOpenCreateSkill = () => {
    setEditingSkillId(null);
    setSkillName('');
    setSkillCategory('Physics');
    setSkillLevel(3);
    setSkillTarget(5);
    setSkillResources('');
    setIsSkillModalOpen(true);
  };

  const handleOpenEditSkill = (skill: Skill) => {
    setEditingSkillId(skill.id);
    setSkillName(skill.name);
    setSkillCategory(skill.category);
    setSkillLevel(skill.level);
    setSkillTarget(skill.target_level);
    setSkillResources(skill.resources || '');
    setIsSkillModalOpen(true);
  };

  const handleUpdateSkillLevel = async (skill: Skill, newLevel: number) => {
    try {
      await api.updateSkill(skill.id, { level: newLevel });
      onRefresh();
    } catch (err: any) {
      notify('error', err.message || 'Gagal memperbarui level skill.');
    }
  };

  const handleSaveSkill = async () => {
    if (!skillName.trim() || !skillCategory.trim()) {
      notify('error', 'Nama kompetensi dan kategori wajib diisi.');
      return;
    }
    try {
      const payload = {
        name: skillName.trim(),
        category: skillCategory.trim(),
        level: Math.max(1, Math.min(5, skillLevel)),
        target_level: Math.max(1, Math.min(5, skillTarget)),
        resources: skillResources.trim(),
      };
      if (editingSkillId) {
        await api.updateSkill(editingSkillId, payload);
        notify('success', 'Kompetensi diperbarui.');
      } else {
        await api.createSkill(payload);
        notify('success', 'Kompetensi ditambahkan.');
      }
      setIsSkillModalOpen(false);
      onRefresh();
    } catch (err: any) {
      notify('error', err.message || 'Gagal menyimpan kompetensi.');
    }
  };

  // --- Experience CRUD ---
  const handleOpenCreateExp = () => {
    setEditingExpId(null);
    setExpTitle('');
    setExpOrg('');
    setExpPeriod('');
    setExpDesc('');
    setIsExpModalOpen(true);
  };

  const handleOpenEditExp = (exp: Experience) => {
    setEditingExpId(exp.id);
    setExpTitle(exp.title);
    setExpOrg(exp.organization);
    setExpPeriod(exp.period || '');
    setExpDesc(exp.description || '');
    setIsExpModalOpen(true);
  };

  const handleSaveExp = async () => {
    if (!expTitle.trim() || !expOrg.trim()) {
      notify('error', 'Posisi dan organisasi wajib diisi.');
      return;
    }
    try {
      const payload = {
        title: expTitle.trim(),
        organization: expOrg.trim(),
        period: expPeriod.trim(),
        description: expDesc.trim(),
      };
      if (editingExpId) {
        await api.updateExperience(editingExpId, payload);
        notify('success', 'Pengalaman diperbarui.');
      } else {
        await api.createExperience(payload);
        notify('success', 'Pengalaman ditambahkan.');
      }
      setIsExpModalOpen(false);
      onRefresh();
    } catch (err: any) {
      notify('error', err.message || 'Gagal menyimpan pengalaman.');
    }
  };

  // --- Certificate CRUD ---
  const handleOpenCreateCert = () => {
    setEditingCertId(null);
    setCertTitle('');
    setCertIssuer('');
    setCertLabel('Verified Credential');
    setCertYear(String(new Date().getFullYear()));
    setCertLink('');
    setIsCertModalOpen(true);
  };

  const handleOpenEditCert = (cert: Certificate) => {
    setEditingCertId(cert.id);
    setCertTitle(cert.title);
    setCertIssuer(cert.issuer);
    setCertLabel(cert.credential_label || '');
    setCertYear(cert.year || '');
    setCertLink(cert.link || '');
    setIsCertModalOpen(true);
  };

  const handleSaveCert = async () => {
    if (!certTitle.trim() || !certIssuer.trim()) {
      notify('error', 'Judul sertifikat dan penerbit wajib diisi.');
      return;
    }
    try {
      const payload = {
        title: certTitle.trim(),
        issuer: certIssuer.trim(),
        credential_label: certLabel.trim(),
        year: certYear.trim(),
        link: certLink.trim(),
      };
      if (editingCertId) {
        await api.updateCertificate(editingCertId, payload);
        notify('success', 'Sertifikat diperbarui.');
      } else {
        await api.createCertificate(payload);
        notify('success', 'Sertifikat ditambahkan.');
      }
      setIsCertModalOpen(false);
      onRefresh();
    } catch (err: any) {
      notify('error', err.message || 'Gagal menyimpan sertifikat.');
    }
  };

  const executeDelete = async () => {
    if (!confirmTarget) return;
    try {
      if (confirmTarget.kind === 'opportunity') await api.deleteOpportunity(confirmTarget.id);
      else if (confirmTarget.kind === 'skill') await api.deleteSkill(confirmTarget.id);
      else if (confirmTarget.kind === 'experience') await api.deleteExperience(confirmTarget.id);
      else if (confirmTarget.kind === 'certificate') await api.deleteCertificate(confirmTarget.id);
      setConfirmTarget(null);
      notify('success', 'Data berhasil dihapus.');
      onRefresh();
    } catch (err: any) {
      notify('error', err.message || 'Gagal menghapus data.');
    }
  };

  const getStatusColor = (status: OpportunityStatus) => {
    switch (status) {
      case 'accepted':
        return 'text-emerald-600 dark:text-emerald-400';
      case 'interviewing':
        return 'text-cyan-600 dark:text-cyan-400';
      case 'submitted':
        return 'text-blue-600 dark:text-blue-400';
      case 'applying':
        return 'text-amber-600 dark:text-amber-400';
      default:
        return 'text-slate-500 dark:text-slate-400';
    }
  };

  const inputClass =
    'w-full mt-1 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500';

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header & Sub-Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800/80">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Compass className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <span>Career & Opportunity Lab</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tracking research fellowships, internships, academic scholarships, and computational skill milestones.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 text-xs overflow-x-auto">
          <button
            onClick={() => setActiveTab('opportunities')}
            className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'opportunities'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Opportunities ({opportunities.length})
          </button>
          <button
            onClick={() => setActiveTab('skills')}
            className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'skills'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Skill Roadmap ({skills.length})
          </button>
          <button
            onClick={() => setActiveTab('portfolio')}
            className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'portfolio'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Experience & Credentials ({experiences.length + certificates.length})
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

      {/* Tab 1: Opportunity Pipeline */}
      {activeTab === 'opportunities' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs flex-wrap">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded px-2.5 py-1.5 text-slate-700 dark:text-slate-300 focus:outline-none focus:border-blue-500"
              >
                <option value="all">All Types</option>
                <option value="internship">Internships</option>
                <option value="scholarship">Scholarships</option>
                <option value="research">Research Grants</option>
                <option value="fellowship">Fellowships</option>
                <option value="competition">Competitions</option>
                <option value="volunteering">Volunteering</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded px-2.5 py-1.5 text-slate-700 dark:text-slate-300 focus:outline-none focus:border-blue-500"
              >
                <option value="all">All Statuses</option>
                <option value="discovering">Discovering</option>
                <option value="applying">Applying</option>
                <option value="submitted">Submitted</option>
                <option value="interviewing">Interviewing</option>
                <option value="accepted">Accepted</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            <button
              onClick={handleOpenCreateOpp}
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Opportunity</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredOpportunities.length === 0 ? (
              <div className="col-span-full p-12 text-center text-xs text-slate-500 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-transparent">
                No opportunities match criteria. Click &ldquo;Add Opportunity&rdquo; to record CERN, Perimeter Institute, or grant applications.
              </div>
            ) : (
              filteredOpportunities.map((opp) => {
                const daysLeft = calculateDaysRemaining(opp.deadline);
                return (
                  <div
                    key={opp.id}
                    className="p-5 rounded-xl bg-white dark:bg-slate-900/60 hover:bg-slate-50 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-800/80 transition-colors flex flex-col justify-between group"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] mb-2">
                        <span className="font-mono text-blue-600 dark:text-blue-400 capitalize">{opp.type}</span>
                        <span className={`font-mono uppercase tracking-wider ${getStatusColor(opp.status)}`}>
                          {opp.status}
                        </span>
                      </div>

                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-300 transition-colors line-clamp-1">
                        {opp.title}
                      </h3>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{opp.organization}</div>

                      {opp.notes && (
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-3 line-clamp-3 leading-relaxed">
                          {opp.notes}
                        </p>
                      )}
                    </div>

                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 mt-4 flex items-center justify-between text-xs gap-2">
                      <div className="min-w-0">
                        {opp.deadline ? (
                          <div className="font-mono tabular-nums text-slate-700 dark:text-slate-300 flex items-center gap-1.5 flex-wrap">
                            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{opp.deadline}</span>
                            {daysLeft !== null && (
                              <span
                                className={`text-[10px] ${
                                  daysLeft < 7
                                    ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                    : daysLeft < 30
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                ({daysLeft > 0 ? `${daysLeft}d left` : 'Due today'})
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="font-mono text-slate-500">Rolling Admission</span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {opp.link && (
                          <a
                            href={opp.link}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="p-1 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                            title="Open opportunity portal"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          onClick={() => handleOpenEditOpp(opp)}
                          className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setConfirmTarget({ kind: 'opportunity', id: opp.id, label: opp.title })}
                          className="p-1 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Skill Roadmap & Mastery Tree */}
      {activeTab === 'skills' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Competency Matrix & Skill Roadmap</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Calibrate theoretical and computational skill proficiencies (Levels 1–5).
              </p>
            </div>
            <button
              onClick={handleOpenCreateSkill}
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Competency</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {Object.entries(skillsByCategory).map(([category, catSkills]) => (
              <div key={category} className="p-5 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800/80 pb-2">
                  <span className="font-semibold text-xs text-blue-600 dark:text-blue-400 font-mono uppercase tracking-wider">
                    {category}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{catSkills.length} competencies</span>
                </div>

                <div className="space-y-4">
                  {catSkills.map((skill) => (
                    <div key={skill.id} className="space-y-2 group">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-medium text-slate-900 dark:text-slate-200 min-w-0 truncate">{skill.name}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
                            <span className="text-blue-600 dark:text-blue-400">Lvl {skill.level}</span>
                            <span className="text-slate-300 dark:text-slate-600">/</span>
                            <span className="text-slate-500 dark:text-slate-400">Target {skill.target_level}</span>
                          </div>
                          <button
                            onClick={() => handleOpenEditSkill(skill)}
                            className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                            title="Edit skill"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => setConfirmTarget({ kind: 'skill', id: skill.id, label: skill.name })}
                            className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                            title="Delete skill"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((lvl) => (
                          <button
                            key={lvl}
                            onClick={() => handleUpdateSkillLevel(skill, lvl)}
                            className={`h-2 flex-1 rounded-sm transition-all cursor-pointer ${
                              lvl <= skill.level
                                ? 'bg-blue-600 dark:bg-blue-500 hover:bg-blue-500 dark:hover:bg-blue-400'
                                : lvl <= skill.target_level
                                ? 'bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border border-blue-400/40 dark:border-blue-500/30'
                                : 'bg-slate-100 dark:bg-slate-900'
                            }`}
                            title={`Set to level ${lvl}`}
                          />
                        ))}
                      </div>

                      {skill.resources && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                          Reference: {skill.resources}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Experience, Certificates & Portfolio (SQLite backed!) */}
      {activeTab === 'portfolio' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Research & Experience Timeline */}
          <div className="p-5 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800/80 pb-2.5">
              <div className="flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h3 className="font-semibold text-xs text-slate-900 dark:text-white">Research & Academic Experience</h3>
              </div>
              <button
                onClick={handleOpenCreateExp}
                className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-medium flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add</span>
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {experiences.length === 0 ? (
                <div className="p-6 text-center text-slate-500">Belum ada pengalaman tercatat.</div>
              ) : (
                experiences.map((exp) => (
                  <div
                    key={exp.id}
                    className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 space-y-1 group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-200">{exp.title}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {exp.period && <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">{exp.period}</span>}
                        <button
                          onClick={() => handleOpenEditExp(exp)}
                          className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          title="Edit"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => setConfirmTarget({ kind: 'experience', id: exp.id, label: exp.title })}
                          className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{exp.organization}</div>
                    {exp.description && (
                      <p className="text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">{exp.description}</p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Verified Certifications & Honors */}
          <div className="p-5 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800/80 pb-2.5">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h3 className="font-semibold text-xs text-slate-900 dark:text-white">Certifications & Honors</h3>
              </div>
              <button
                onClick={handleOpenCreateCert}
                className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-medium flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add</span>
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {certificates.length === 0 ? (
                <div className="p-6 text-center text-slate-500">Belum ada sertifikat atau penghargaan tercatat.</div>
              ) : (
                certificates.map((cert) => (
                  <div
                    key={cert.id}
                    className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800/80 space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-200">{cert.title}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        {cert.link && (
                          <a
                            href={cert.link}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="p-1 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400"
                            title="Open credential link"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        <button
                          onClick={() => handleOpenEditCert(cert)}
                          className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          title="Edit"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => setConfirmTarget({ kind: 'certificate', id: cert.id, label: cert.title })}
                          className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{cert.issuer}</div>
                    <div className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                      {cert.credential_label || 'Credential'}
                      {cert.year ? ` · ${cert.year}` : ''}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Opportunity Modal */}
      {isOppModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col text-xs">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                {editingOppId ? 'Edit Opportunity' : 'Add New Opportunity'}
              </h3>
              <button onClick={() => setIsOppModalOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3">
              <div>
                <label className="font-mono text-slate-600 dark:text-slate-400">Program / Fellowship Title</label>
                <input type="text" value={oppTitle} onChange={(e) => setOppTitle(e.target.value)} placeholder="e.g. CERN Summer Student Programme 2027" className={inputClass} />
              </div>
              <div>
                <label className="font-mono text-slate-600 dark:text-slate-400">Organization / Institution</label>
                <input type="text" value={oppOrg} onChange={(e) => setOppOrg(e.target.value)} placeholder="e.g. CERN / Perimeter Institute" className={inputClass} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-mono text-slate-600 dark:text-slate-400">Type</label>
                  <select value={oppType} onChange={(e) => setOppType(e.target.value as OpportunityType)} className={inputClass}>
                    <option value="internship">Internship</option>
                    <option value="scholarship">Scholarship</option>
                    <option value="research">Research</option>
                    <option value="fellowship">Fellowship</option>
                    <option value="competition">Competition</option>
                    <option value="volunteering">Volunteering</option>
                  </select>
                </div>
                <div>
                  <label className="font-mono text-slate-600 dark:text-slate-400">Application Status</label>
                  <select value={oppStatus} onChange={(e) => setOppStatus(e.target.value as OpportunityStatus)} className={inputClass}>
                    <option value="discovering">Discovering</option>
                    <option value="applying">Applying</option>
                    <option value="submitted">Submitted</option>
                    <option value="interviewing">Interviewing</option>
                    <option value="accepted">Accepted</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-mono text-slate-600 dark:text-slate-400">Application Deadline</label>
                  <input type="date" value={oppDeadline} onChange={(e) => setOppDeadline(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="font-mono text-slate-600 dark:text-slate-400">Portal / Website Link</label>
                  <input type="url" value={oppLink} onChange={(e) => setOppLink(e.target.value)} placeholder="https://..." className={inputClass} />
                </div>
              </div>
              <div>
                <label className="font-mono text-slate-600 dark:text-slate-400">Application Notes / Requirements</label>
                <textarea value={oppNotes} onChange={(e) => setOppNotes(e.target.value)} rows={3} placeholder="Letters of recommendation, transcript upload, essay prompt..." className={`${inputClass} resize-none`} />
              </div>
            </div>
            <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex justify-end gap-2">
              <button onClick={() => setIsOppModalOpen(false)} className="px-3 py-1.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer">Cancel</button>
              <button onClick={handleSaveOpp} className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium cursor-pointer">Save Opportunity</button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Skill Modal */}
      {isSkillModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col text-xs">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white">{editingSkillId ? 'Edit Competency' : 'Add New Competency'}</h3>
              <button onClick={() => setIsSkillModalOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-6 space-y-3">
              <div>
                <label className="font-mono text-slate-600 dark:text-slate-400">Competency Name</label>
                <input type="text" value={skillName} onChange={(e) => setSkillName(e.target.value)} placeholder="e.g. Statistical Mechanics & Partition Functions" className={inputClass} />
              </div>
              <div>
                <label className="font-mono text-slate-600 dark:text-slate-400">Category</label>
                <input type="text" value={skillCategory} onChange={(e) => setSkillCategory(e.target.value)} placeholder="e.g. Physics, AI & ML, Web Development, Web3" className={inputClass} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-mono text-slate-600 dark:text-slate-400">Current Level (1-5)</label>
                  <input type="number" min={1} max={5} value={skillLevel} onChange={(e) => setSkillLevel(parseInt(e.target.value, 10) || 1)} className={inputClass} />
                </div>
                <div>
                  <label className="font-mono text-slate-600 dark:text-slate-400">Target Level (1-5)</label>
                  <input type="number" min={1} max={5} value={skillTarget} onChange={(e) => setSkillTarget(parseInt(e.target.value, 10) || 5)} className={inputClass} />
                </div>
              </div>
              <div>
                <label className="font-mono text-slate-600 dark:text-slate-400">Key Reference Books or Papers</label>
                <input type="text" value={skillResources} onChange={(e) => setSkillResources(e.target.value)} placeholder="e.g. Pathria Statistical Mechanics" className={inputClass} />
              </div>
            </div>
            <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex justify-end gap-2">
              <button onClick={() => setIsSkillModalOpen(false)} className="px-3 py-1.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer">Cancel</button>
              <button onClick={handleSaveSkill} className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium cursor-pointer">Save Competency</button>
            </div>
          </div>
        </div>
      )}

      {/* Experience Modal */}
      {isExpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col text-xs">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white">{editingExpId ? 'Edit Experience' : 'Add Experience'}</h3>
              <button onClick={() => setIsExpModalOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-6 space-y-3">
              <div>
                <label className="font-mono text-slate-600 dark:text-slate-400">Role / Position</label>
                <input type="text" value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="e.g. Research Assistant" className={inputClass} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-mono text-slate-600 dark:text-slate-400">Organization / Lab</label>
                  <input type="text" value={expOrg} onChange={(e) => setExpOrg(e.target.value)} placeholder="e.g. Dept. of Physics" className={inputClass} />
                </div>
                <div>
                  <label className="font-mono text-slate-600 dark:text-slate-400">Period</label>
                  <input type="text" value={expPeriod} onChange={(e) => setExpPeriod(e.target.value)} placeholder="e.g. 2025 - Present" className={inputClass} />
                </div>
              </div>
              <div>
                <label className="font-mono text-slate-600 dark:text-slate-400">Description</label>
                <textarea rows={3} value={expDesc} onChange={(e) => setExpDesc(e.target.value)} placeholder="Key contributions, tools, and outcomes..." className={`${inputClass} resize-none`} />
              </div>
            </div>
            <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex justify-end gap-2">
              <button onClick={() => setIsExpModalOpen(false)} className="px-3 py-1.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer">Cancel</button>
              <button onClick={handleSaveExp} className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium cursor-pointer">Save Experience</button>
            </div>
          </div>
        </div>
      )}

      {/* Certificate Modal */}
      {isCertModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden flex flex-col text-xs">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white">{editingCertId ? 'Edit Certificate' : 'Add Certificate / Honor'}</h3>
              <button onClick={() => setIsCertModalOpen(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-6 space-y-3">
              <div>
                <label className="font-mono text-slate-600 dark:text-slate-400">Title</label>
                <input type="text" value={certTitle} onChange={(e) => setCertTitle(e.target.value)} placeholder="e.g. IBM Quantum Excellence Certificate" className={inputClass} />
              </div>
              <div>
                <label className="font-mono text-slate-600 dark:text-slate-400">Issuer / Description</label>
                <input type="text" value={certIssuer} onChange={(e) => setCertIssuer(e.target.value)} placeholder="e.g. Qiskit Runtime & VQE" className={inputClass} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-mono text-slate-600 dark:text-slate-400">Badge Label</label>
                  <input type="text" value={certLabel} onChange={(e) => setCertLabel(e.target.value)} placeholder="Verified Credential" className={inputClass} />
                </div>
                <div>
                  <label className="font-mono text-slate-600 dark:text-slate-400">Year</label>
                  <input type="text" value={certYear} onChange={(e) => setCertYear(e.target.value)} placeholder="2026" className={inputClass} />
                </div>
              </div>
              <div>
                <label className="font-mono text-slate-600 dark:text-slate-400">Verification Link (optional)</label>
                <input type="url" value={certLink} onChange={(e) => setCertLink(e.target.value)} placeholder="https://..." className={inputClass} />
              </div>
            </div>
            <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex justify-end gap-2">
              <button onClick={() => setIsCertModalOpen(false)} className="px-3 py-1.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer">Cancel</button>
              <button onClick={handleSaveCert} className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium cursor-pointer">Save Certificate</button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal (no native confirm) */}
      {confirmTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-[#0A0F1D] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-6 space-y-4 text-xs">
            <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Hapus Data</h3>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              Yakin ingin menghapus{' '}
              <span className="text-slate-900 dark:text-slate-200 font-medium">&ldquo;{confirmTarget.label}&rdquo;</span>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmTarget(null)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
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
    </div>
  );
};

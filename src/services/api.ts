import {
  Note,
  Task,
  Project,
  ProjectMilestone,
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
} from '../types/nexus';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!response.ok) {
    let errorMsg = `HTTP Error ${response.status}: ${response.statusText}`;
    try {
      const data = await response.json();
      if (data.error) errorMsg = data.error;
    } catch {
      // ignore json parse error
    }
    throw new Error(errorMsg);
  }

  return response.json();
}

export const api = {
  // Overview
  getOverview: () => request<OverviewData>('/api/overview'),

  // Tasks
  getTasks: (params?: { status?: string; category?: string; priority?: string }) => {
    const query = new URLSearchParams(params as Record<string, string>).toString();
    return request<Task[]>(`/api/tasks${query ? `?${query}` : ''}`);
  },
  createTask: (data: Partial<Task>) => request<Task>('/api/tasks', { method: 'POST', body: JSON.stringify(data) }),
  updateTask: (id: string, data: Partial<Task>) => request<Task>(`/api/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteTask: (id: string) => request<{ success: boolean; id: string }>(`/api/tasks/${id}`, { method: 'DELETE' }),

  // Notes
  getNotes: (params?: { category?: string; search?: string }) => {
    const query = new URLSearchParams(params as Record<string, string>).toString();
    return request<Note[]>(`/api/notes${query ? `?${query}` : ''}`);
  },
  createNote: (data: Partial<Note>) => request<Note>('/api/notes', { method: 'POST', body: JSON.stringify(data) }),
  updateNote: (id: string, data: Partial<Note>) => request<Note>(`/api/notes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteNote: (id: string) => request<{ success: boolean; id: string }>(`/api/notes/${id}`, { method: 'DELETE' }),

  // Projects
  getProjects: () => request<Project[]>('/api/projects'),
  createProject: (data: Partial<Project> & { milestones?: Partial<ProjectMilestone>[] }) =>
    request<Project>('/api/projects', { method: 'POST', body: JSON.stringify(data) }),
  updateProject: (id: string, data: Partial<Project>) =>
    request<Project>(`/api/projects/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteProject: (id: string) => request<{ success: boolean; id: string }>(`/api/projects/${id}`, { method: 'DELETE' }),

  // Milestones
  addMilestone: (projectId: string, data: { title: string; due_date?: string | null }) =>
    request<ProjectMilestone>(`/api/projects/${projectId}/milestones`, { method: 'POST', body: JSON.stringify(data) }),
  updateMilestone: (id: string, data: Partial<ProjectMilestone>) =>
    request<ProjectMilestone>(`/api/milestones/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteMilestone: (id: string) => request<{ success: boolean; id: string }>(`/api/milestones/${id}`, { method: 'DELETE' }),

  // Skills
  getSkills: () => request<Skill[]>('/api/career/skills'),
  updateSkill: (id: string, data: Partial<Skill>) =>
    request<Skill>(`/api/career/skills/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  createSkill: (data: Partial<Skill>) => request<Skill>('/api/career/skills', { method: 'POST', body: JSON.stringify(data) }),
  deleteSkill: (id: string) =>
    request<{ success: boolean; id: string }>(`/api/career/skills/${id}`, { method: 'DELETE' }),

  // Opportunities
  getOpportunities: (params?: { status?: string; type?: string }) => {
    const query = new URLSearchParams(params as Record<string, string>).toString();
    return request<Opportunity[]>(`/api/career/opportunities${query ? `?${query}` : ''}`);
  },
  createOpportunity: (data: Partial<Opportunity>) =>
    request<Opportunity>('/api/career/opportunities', { method: 'POST', body: JSON.stringify(data) }),
  updateOpportunity: (id: string, data: Partial<Opportunity>) =>
    request<Opportunity>(`/api/career/opportunities/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteOpportunity: (id: string) =>
    request<{ success: boolean; id: string }>(`/api/career/opportunities/${id}`, { method: 'DELETE' }),

  // Experiences
  getExperiences: () => request<Experience[]>('/api/career/experiences'),
  createExperience: (data: Partial<Experience>) =>
    request<Experience>('/api/career/experiences', { method: 'POST', body: JSON.stringify(data) }),
  updateExperience: (id: string, data: Partial<Experience>) =>
    request<Experience>(`/api/career/experiences/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteExperience: (id: string) =>
    request<{ success: boolean; id: string }>(`/api/career/experiences/${id}`, { method: 'DELETE' }),

  // Certificates
  getCertificates: () => request<Certificate[]>('/api/career/certificates'),
  createCertificate: (data: Partial<Certificate>) =>
    request<Certificate>('/api/career/certificates', { method: 'POST', body: JSON.stringify(data) }),
  updateCertificate: (id: string, data: Partial<Certificate>) =>
    request<Certificate>(`/api/career/certificates/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteCertificate: (id: string) =>
    request<{ success: boolean; id: string }>(`/api/career/certificates/${id}`, { method: 'DELETE' }),

  // Prompts
  getPrompts: () => request<PromptTemplate[]>('/api/prompts'),
  createPrompt: (data: Partial<PromptTemplate>) =>
    request<PromptTemplate>('/api/prompts', { method: 'POST', body: JSON.stringify(data) }),
  updatePrompt: (id: string, data: Partial<PromptTemplate>) =>
    request<PromptTemplate>(`/api/prompts/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deletePrompt: (id: string) =>
    request<{ success: boolean; id: string }>(`/api/prompts/${id}`, { method: 'DELETE' }),

  // Academic Database (matkul, koleksi, rumus, referensi, latihan)
  getMatkul: (params?: { bidang?: string; status?: string; search?: string }) => {
    const query = params ? new URLSearchParams(params as Record<string, string>).toString() : '';
    return request<Matkul[]>(`/api/akademik/matkul${query ? `?${query}` : ''}`);
  },
  createMatkul: (data: Partial<Matkul>) =>
    request<Matkul>('/api/akademik/matkul', { method: 'POST', body: JSON.stringify(data) }),
  updateMatkul: (id: number, data: Partial<Matkul>) =>
    request<Matkul>(`/api/akademik/matkul/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteMatkul: (id: number) =>
    request<{ success: boolean; id: number }>(`/api/akademik/matkul/${id}`, { method: 'DELETE' }),

  getKoleksi: (params?: { kategori?: string; level?: string; prioritas?: string; search?: string }) => {
    const query = params ? new URLSearchParams(params as Record<string, string>).toString() : '';
    return request<Koleksi[]>(`/api/akademik/koleksi${query ? `?${query}` : ''}`);
  },
  createKoleksi: (data: Partial<Koleksi>) =>
    request<Koleksi>('/api/akademik/koleksi', { method: 'POST', body: JSON.stringify(data) }),
  updateKoleksi: (id: number, data: Partial<Koleksi>) =>
    request<Koleksi>(`/api/akademik/koleksi/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteKoleksi: (id: number) =>
    request<{ success: boolean; id: number }>(`/api/akademik/koleksi/${id}`, { method: 'DELETE' }),

  getRumus: (params?: { koleksi_id?: string; search?: string }) => {
    const query = params ? new URLSearchParams(params as Record<string, string>).toString() : '';
    return request<Rumus[]>(`/api/akademik/rumus${query ? `?${query}` : ''}`);
  },
  createRumus: (data: Partial<Rumus>) =>
    request<Rumus>('/api/akademik/rumus', { method: 'POST', body: JSON.stringify(data) }),
  updateRumus: (id: number, data: Partial<Rumus>) =>
    request<Rumus>(`/api/akademik/rumus/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteRumus: (id: number) =>
    request<{ success: boolean; id: number }>(`/api/akademik/rumus/${id}`, { method: 'DELETE' }),

  getReferensi: (params?: { dibaca?: string; search?: string }) => {
    const query = params ? new URLSearchParams(params as Record<string, string>).toString() : '';
    return request<Referensi[]>(`/api/akademik/referensi${query ? `?${query}` : ''}`);
  },
  createReferensi: (data: Partial<Referensi>) =>
    request<Referensi>('/api/akademik/referensi', { method: 'POST', body: JSON.stringify(data) }),
  updateReferensi: (id: number, data: Partial<Referensi>) =>
    request<Referensi>(`/api/akademik/referensi/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteReferensi: (id: number) =>
    request<{ success: boolean; id: number }>(`/api/akademik/referensi/${id}`, { method: 'DELETE' }),

  getLatihan: (params?: { koleksi_id?: string; kesulitan?: string; search?: string }) => {
    const query = params ? new URLSearchParams(params as Record<string, string>).toString() : '';
    return request<Latihan[]>(`/api/akademik/latihan${query ? `?${query}` : ''}`);
  },
  createLatihan: (data: Partial<Latihan>) =>
    request<Latihan>('/api/akademik/latihan', { method: 'POST', body: JSON.stringify(data) }),
  updateLatihan: (id: number, data: Partial<Latihan>) =>
    request<Latihan>(`/api/akademik/latihan/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteLatihan: (id: number) =>
    request<{ success: boolean; id: number }>(`/api/akademik/latihan/${id}`, { method: 'DELETE' }),

  // AI Studio
  getChatMessages: (domain: string) =>
    request<Array<{ id: string; domain: string; role: 'user' | 'assistant'; content: string; created_at: string }>>(
      `/api/ai/messages?domain=${encodeURIComponent(domain)}`
    ),
  clearChatMessages: (domain: string) =>
    request<{ success: boolean }>(`/api/ai/messages?domain=${encodeURIComponent(domain)}`, { method: 'DELETE' }),
  aiChat: (data: { domain: string; message: string; history?: any[]; noteId?: string | null }) =>
    request<{ reply: string; userMessageId?: string; assistantMessageId?: string }>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  aiAssist: (data: { action: 'summarize' | 'explain' | 'generate_tasks'; noteId?: string; title?: string; category?: string; content?: string }) =>
    request<{ result: string }>('/api/ai/assist', { method: 'POST', body: JSON.stringify(data) }),

  // Workspace backup & restore (Blob downloads avoid breaking iframe session)
  exportWorkspace: async (): Promise<void> => {
    const res = await fetch('/api/export');
    if (!res.ok) throw new Error('Gagal mengunduh backup JSON.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nexus-lab-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
  exportSqliteDb: async (): Promise<void> => {
    const res = await fetch('/api/export/sqlite');
    if (!res.ok) throw new Error('Gagal mengunduh file nexus.db.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'nexus.db';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
  importWorkspace: (backupData: any) =>
    request<{ success: boolean; message: string }>('/api/import', { method: 'POST', body: JSON.stringify(backupData) }),
};

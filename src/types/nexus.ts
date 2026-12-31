export type NoteCategory = 'Physics' | 'Mathematics' | 'AI' | 'Web3' | 'Programming' | 'Research';

export interface Note {
  id: string;
  title: string;
  category: NoteCategory;
  content: string;
  summary?: string;
  tags: string[];
  project_id?: string | null;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
}

export type Priority = 'high' | 'medium' | 'low';
export type TaskStatus = 'pending' | 'in_progress' | 'completed';

export interface Task {
  id: string;
  title: string;
  description?: string;
  priority: Priority;
  status: TaskStatus;
  due_date?: string | null;
  category: string;
  project_id?: string | null;
  created_at: string;
}

export type ProjectStatus = 'idea' | 'in_progress' | 'review' | 'completed';

export interface ProjectMilestone {
  id: string;
  project_id: string;
  title: string;
  due_date?: string | null;
  completed: boolean;
  order_index: number;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  category: string;
  status: ProjectStatus;
  technologies: string[];
  objectives: string[];
  documentation: string;
  repo_url?: string;
  demo_url?: string;
  created_at: string;
  updated_at: string;
  milestones?: ProjectMilestone[];
  total_milestones?: number;
  completed_milestones?: number;
}

export interface Skill {
  id: string;
  name: string;
  category: string;
  level: number;
  target_level: number;
  resources: string;
  updated_at: string;
}

export type OpportunityType = 'internship' | 'scholarship' | 'competition' | 'research' | 'fellowship' | 'volunteering';
export type OpportunityStatus = 'discovering' | 'applying' | 'submitted' | 'interviewing' | 'accepted' | 'rejected';

export interface Opportunity {
  id: string;
  title: string;
  organization: string;
  type: OpportunityType;
  deadline?: string | null;
  status: OpportunityStatus;
  link?: string;
  notes?: string;
  created_at: string;
}

export interface PromptTemplate {
  id: string;
  title: string;
  domain: string;
  prompt: string;
  description: string;
  is_custom: number | boolean;
}

export interface DashboardMetrics {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  totalProjects: number;
  activeProjects: number;
  totalNotes: number;
  activeOpportunities: number;
  totalMatkul?: number;
  totalKoleksi?: number;
  totalRumus?: number;
  totalReferensi?: number;
  totalLatihan?: number;
}

export interface OverviewData {
  metrics: DashboardMetrics;
  todayTasks: Task[];
  activeProjects: Project[];
  upcomingOpportunities: Opportunity[];
}

export interface Experience {
  id: string;
  title: string;
  organization: string;
  period: string;
  description: string;
  created_at: string;
}

export interface Certificate {
  id: string;
  title: string;
  issuer: string;
  credential_label: string;
  year: string;
  link?: string;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  domain?: string;
  created_at?: string;
}

// Academic schema types (from nexus_schema.py)
export type MatkulBidang = 'Fisika' | 'Matematika' | 'Komputasi';
export type AkademikStatus = 'Belum mulai' | 'Berjalan' | 'Selesai';
export type KoleksiKategori = 'Fisika' | 'Matematika' | 'Referensi' | 'Rumus' | 'Latihan';
export type KoleksiLevel = 'Sarjana' | 'Lanjut';
export type KoleksiPrioritas = 'Tinggi' | 'Sedang' | 'Rendah';
export type LatihanKesulitan = 'Mudah' | 'Sedang' | 'Sulit';

export interface Matkul {
  id: number;
  nama: string;
  bidang: string;
  topik_utama: string;
  status: string;
}

export interface Koleksi {
  id: number;
  kategori: string;
  nama: string;
  isi: string;
  level: string;
  sumber: string;
  prioritas: string;
  status: string;
  jumlah_rumus?: number;
  jumlah_latihan?: number;
}

export interface Rumus {
  id: number;
  koleksi_id: number | null;
  koleksi_nama?: string | null;
  koleksi_kategori?: string | null;
  nama: string;
  persamaan: string;
  variabel: string;
  syarat: string;
  catatan: string;
}

export interface Referensi {
  id: number;
  judul: string;
  penulis: string;
  tahun: number | null;
  doi: string;
  jurnal: string;
  ringkasan: string;
  dibaca: boolean;
}

export interface Latihan {
  id: number;
  koleksi_id: number | null;
  koleksi_nama?: string | null;
  koleksi_kategori?: string | null;
  soal: string;
  kesulitan: string;
  jawaban: string;
  pembahasan: string;
}

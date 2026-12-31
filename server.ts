import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { db, initDatabase } from './server/db.ts';
import { generateChatResponse, summarizeOrExplainNote } from './server/services/gemini.ts';

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const isProd = process.env.NODE_ENV === 'production';

// Initialize SQLite schema and starter templates
initDatabase();

// Middleware: JSON parsing with 10MB limit for full workspace imports
app.use(express.json({ limit: '10mb' }));

// In-memory rate limiting map
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
function rateLimiter(limit: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const entry = rateLimitMap.get(ip) || { count: 0, resetTime: now + windowMs };

    if (now > entry.resetTime) {
      entry.count = 1;
      entry.resetTime = now + windowMs;
    } else {
      entry.count += 1;
    }

    rateLimitMap.set(ip, entry);

    if (entry.count > limit) {
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
    }
    next();
  };
}

// Global API rate limit: 200 requests per minute
app.use('/api', rateLimiter(200, 60 * 1000));

// Specific rate limit for AI operations: 30 requests per minute
const aiLimiter = rateLimiter(30, 60 * 1000);

/* ==========================================================================
   REST API ROUTES
   ========================================================================== */

// 1. Overview & Dashboard Aggregates
app.get('/api/overview', (req: Request, res: Response) => {
  try {
    const taskStats = db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending
      FROM tasks
    `).get() as any;

    const projectStats = db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed
      FROM projects
    `).get() as any;

    const notesCount = (db.prepare('SELECT COUNT(*) as count FROM notes').get() as any).count;
    const oppsCount = (db.prepare("SELECT COUNT(*) as count FROM opportunities WHERE status != 'rejected'").get() as any).count;

    const matkulCount = (db.prepare('SELECT COUNT(*) as count FROM matkul').get() as any).count;
    const koleksiCount = (db.prepare('SELECT COUNT(*) as count FROM koleksi').get() as any).count;
    const rumusCount = (db.prepare('SELECT COUNT(*) as count FROM rumus').get() as any).count;
    const referensiCount = (db.prepare('SELECT COUNT(*) as count FROM referensi').get() as any).count;
    const latihanCount = (db.prepare('SELECT COUNT(*) as count FROM latihan').get() as any).count;

    const todayTasks = db.prepare(`
      SELECT * FROM tasks 
      WHERE status != 'completed' 
      ORDER BY 
        CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
        due_date ASC 
      LIMIT 6
    `).all();

    const activeProjects = db.prepare(`
      SELECT 
        p.*,
        (SELECT COUNT(*) FROM project_milestones WHERE project_id = p.id) as total_milestones,
        (SELECT COUNT(*) FROM project_milestones WHERE project_id = p.id AND completed = 1) as completed_milestones
      FROM projects p
      ORDER BY p.updated_at DESC
      LIMIT 4
    `).all().map((p: any) => ({
      ...p,
      technologies: JSON.parse(p.technologies || '[]'),
      objectives: JSON.parse(p.objectives || '[]'),
    }));

    const upcomingOpportunities = db.prepare(`
      SELECT * FROM opportunities 
      WHERE deadline IS NOT NULL AND status IN ('discovering', 'applying', 'submitted', 'interviewing')
      ORDER BY deadline ASC 
      LIMIT 4
    `).all();

    res.json({
      metrics: {
        totalTasks: taskStats.total,
        completedTasks: taskStats.completed,
        pendingTasks: taskStats.pending,
        totalProjects: projectStats.total,
        activeProjects: projectStats.in_progress,
        totalNotes: notesCount,
        activeOpportunities: oppsCount,
        totalMatkul: matkulCount,
        totalKoleksi: koleksiCount,
        totalRumus: rumusCount,
        totalReferensi: referensiCount,
        totalLatihan: latihanCount,
      },
      todayTasks,
      activeProjects,
      upcomingOpportunities,
    });
  } catch (err: any) {
    console.error('Error fetching overview:', err);
    res.status(500).json({ error: 'Failed to fetch dashboard metrics' });
  }
});

// 2. Tasks CRUD
app.get('/api/tasks', (req: Request, res: Response) => {
  try {
    const { status, category, priority } = req.query;
    let query = 'SELECT * FROM tasks WHERE 1=1';
    const params: any[] = [];

    if (status && status !== 'all') {
      query += ' AND status = ?';
      params.push(status);
    }
    if (category && category !== 'all') {
      query += ' AND category = ?';
      params.push(category);
    }
    if (priority && priority !== 'all') {
      query += ' AND priority = ?';
      params.push(priority);
    }

    query += ' ORDER BY CASE priority WHEN \'high\' THEN 1 WHEN \'medium\' THEN 2 ELSE 3 END, created_at DESC';
    const tasks = db.prepare(query).all(...params);
    res.json(tasks);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/tasks', (req: Request, res: Response) => {
  try {
    const { title, description = '', priority = 'medium', due_date = null, category = 'General', project_id = null } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Task title is required' });
    }
    const id = `task-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO tasks (id, title, description, priority, status, due_date, category, project_id, created_at)
      VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, ?)
    `).run(id, title.trim(), description.trim(), priority, due_date, category, project_id, now);

    const newTask = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    res.status(201).json(newTask);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/tasks/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, description, priority, status, due_date, category, project_id } = req.body;

    const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as any;
    if (!existing) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const nextDueDate = due_date !== undefined ? (due_date ? String(due_date).trim() : null) : existing.due_date;
    const nextProjectId = project_id !== undefined ? (project_id ? String(project_id).trim() : null) : existing.project_id;

    db.prepare(`
      UPDATE tasks 
      SET title = ?,
          description = ?,
          priority = ?,
          status = ?,
          due_date = ?,
          category = ?,
          project_id = ?
      WHERE id = ?
    `).run(
      title !== undefined ? String(title).trim() : existing.title,
      description !== undefined ? String(description).trim() : existing.description,
      priority !== undefined ? priority : existing.priority,
      status !== undefined ? status : existing.status,
      nextDueDate,
      category !== undefined ? category : existing.category,
      nextProjectId,
      id
    );

    const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/tasks/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
    res.json({ success: true, id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Notes CRUD (Knowledge Lab)
app.get('/api/notes', (req: Request, res: Response) => {
  try {
    const { category, search } = req.query;
    let query = 'SELECT * FROM notes WHERE 1=1';
    const params: any[] = [];

    if (category && category !== 'all') {
      query += ' AND category = ?';
      params.push(category);
    }
    if (search && typeof search === 'string' && search.trim()) {
      query += ' AND (title LIKE ? OR content LIKE ? OR tags LIKE ?)';
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    query += ' ORDER BY is_pinned DESC, updated_at DESC';
    const notes = db.prepare(query).all(...params).map((n: any) => ({
      ...n,
      tags: JSON.parse(n.tags || '[]'),
      is_pinned: Boolean(n.is_pinned),
    }));
    res.json(notes);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/notes', (req: Request, res: Response) => {
  try {
    const { title, category = 'Physics', content, summary = '', tags = [], project_id = null, is_pinned = false } = req.body;
    if (!title || !title.trim() || !content) {
      return res.status(400).json({ error: 'Note title and content are required' });
    }
    const id = `note-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO notes (id, title, category, content, summary, tags, project_id, is_pinned, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, title.trim(), category, content, summary, JSON.stringify(tags), project_id, is_pinned ? 1 : 0, now, now);

    const created = db.prepare('SELECT * FROM notes WHERE id = ?').get(id) as any;
    res.status(201).json({ ...created, tags: JSON.parse(created.tags || '[]'), is_pinned: Boolean(created.is_pinned) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/notes/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, category, content, summary, tags, project_id, is_pinned } = req.body;
    const existing = db.prepare('SELECT * FROM notes WHERE id = ?').get(id) as any;
    if (!existing) return res.status(404).json({ error: 'Note not found' });

    const now = new Date().toISOString();
    const nextProjectId = project_id !== undefined ? (project_id ? String(project_id).trim() : null) : existing.project_id;

    db.prepare(`
      UPDATE notes 
      SET title = ?,
          category = ?,
          content = ?,
          summary = ?,
          tags = ?,
          project_id = ?,
          is_pinned = ?,
          updated_at = ?
      WHERE id = ?
    `).run(
      title !== undefined ? String(title).trim() : existing.title,
      category !== undefined ? category : existing.category,
      content !== undefined ? content : existing.content,
      summary !== undefined ? summary : existing.summary,
      tags !== undefined ? JSON.stringify(tags) : existing.tags,
      nextProjectId,
      is_pinned !== undefined ? (is_pinned ? 1 : 0) : existing.is_pinned,
      now,
      id
    );

    const updated = db.prepare('SELECT * FROM notes WHERE id = ?').get(id) as any;
    res.json({ ...updated, tags: JSON.parse(updated.tags || '[]'), is_pinned: Boolean(updated.is_pinned) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/notes/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM notes WHERE id = ?').run(id);
    res.json({ success: true, id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Projects CRUD (Project Lab)
app.get('/api/projects', (req: Request, res: Response) => {
  try {
    const projects = db.prepare('SELECT * FROM projects ORDER BY updated_at DESC').all();
    const milestones = db.prepare('SELECT * FROM project_milestones ORDER BY order_index ASC').all();

    const formatted = projects.map((p: any) => ({
      ...p,
      technologies: JSON.parse(p.technologies || '[]'),
      objectives: JSON.parse(p.objectives || '[]'),
      milestones: milestones.filter((m: any) => m.project_id === p.id).map((m: any) => ({
        ...m,
        completed: Boolean(m.completed),
      })),
    }));

    res.json(formatted);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/projects', (req: Request, res: Response) => {
  try {
    const {
      title,
      description = '',
      category = 'Physics',
      status = 'idea',
      technologies = [],
      objectives = [],
      documentation = '',
      repo_url = '',
      demo_url = '',
      milestones = [],
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Project title is required' });
    }

    const id = `proj-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO projects (id, title, description, category, status, technologies, objectives, documentation, repo_url, demo_url, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      title.trim(),
      description.trim(),
      category,
      status,
      JSON.stringify(technologies),
      JSON.stringify(objectives),
      documentation,
      repo_url,
      demo_url,
      now,
      now
    );

    if (Array.isArray(milestones) && milestones.length > 0) {
      const insertMs = db.prepare(`
        INSERT INTO project_milestones (id, project_id, title, due_date, completed, order_index)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      milestones.forEach((m: any, idx: number) => {
        const msId = `ms-${Date.now()}-${idx}`;
        insertMs.run(msId, id, m.title, m.due_date || null, m.completed ? 1 : 0, idx + 1);
      });
    }

    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as any;
    const projectMilestones = db.prepare('SELECT * FROM project_milestones WHERE project_id = ?').all(id);

    res.status(201).json({
      ...project,
      technologies: JSON.parse(project.technologies || '[]'),
      objectives: JSON.parse(project.objectives || '[]'),
      milestones: projectMilestones.map((m: any) => ({ ...m, completed: Boolean(m.completed) })),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/projects/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as any;
    if (!existing) return res.status(404).json({ error: 'Project not found' });

    const { title, description, category, status, technologies, objectives, documentation, repo_url, demo_url } = req.body;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE projects 
      SET title = ?,
          description = ?,
          category = ?,
          status = ?,
          technologies = ?,
          objectives = ?,
          documentation = ?,
          repo_url = ?,
          demo_url = ?,
          updated_at = ?
      WHERE id = ?
    `).run(
      title !== undefined ? String(title).trim() : existing.title,
      description !== undefined ? String(description).trim() : existing.description,
      category !== undefined ? String(category).trim() : existing.category,
      status !== undefined ? status : existing.status,
      technologies !== undefined ? JSON.stringify(technologies) : existing.technologies,
      objectives !== undefined ? JSON.stringify(objectives) : existing.objectives,
      documentation !== undefined ? documentation : existing.documentation,
      repo_url !== undefined ? String(repo_url).trim() : existing.repo_url,
      demo_url !== undefined ? String(demo_url).trim() : existing.demo_url,
      now,
      id
    );

    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as any;
    const milestones = db.prepare('SELECT * FROM project_milestones WHERE project_id = ?').all(id);

    res.json({
      ...project,
      technologies: JSON.parse(project.technologies || '[]'),
      objectives: JSON.parse(project.objectives || '[]'),
      milestones: milestones.map((m: any) => ({ ...m, completed: Boolean(m.completed) })),
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/projects/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM project_milestones WHERE project_id = ?').run(id);
    db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    res.json({ success: true, id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/projects/:id/milestones', (req: Request, res: Response) => {
  try {
    const { id: projectId } = req.params;
    const { title, due_date = null } = req.body;
    if (!title || !title.trim()) return res.status(400).json({ error: 'Title required' });

    const msId = `ms-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const count = (db.prepare('SELECT COUNT(*) as count FROM project_milestones WHERE project_id = ?').get(projectId) as any).count;

    db.prepare(`
      INSERT INTO project_milestones (id, project_id, title, due_date, completed, order_index)
      VALUES (?, ?, ?, ?, 0, ?)
    `).run(msId, projectId, title.trim(), due_date, count + 1);

    const created = db.prepare('SELECT * FROM project_milestones WHERE id = ?').get(msId) as any;
    res.status(201).json({ ...created, completed: Boolean(created.completed) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/milestones/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM project_milestones WHERE id = ?').get(id) as any;
    if (!existing) return res.status(404).json({ error: 'Milestone not found' });

    const { title, completed, due_date } = req.body;
    const nextDueDate = due_date !== undefined ? (due_date ? String(due_date).trim() : null) : existing.due_date;

    db.prepare(`
      UPDATE project_milestones
      SET title = ?,
          completed = ?,
          due_date = ?
      WHERE id = ?
    `).run(
      title !== undefined ? String(title).trim() : existing.title,
      completed !== undefined ? (completed ? 1 : 0) : existing.completed,
      nextDueDate,
      id
    );

    const updated = db.prepare('SELECT * FROM project_milestones WHERE id = ?').get(id) as any;
    res.json({ ...updated, completed: Boolean(updated.completed) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/milestones/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM project_milestones WHERE id = ?').run(id);
    res.json({ success: true, id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Career & Opportunity Lab
app.get('/api/career/skills', (req: Request, res: Response) => {
  try {
    const skills = db.prepare('SELECT * FROM skills ORDER BY category, level DESC').all();
    res.json(skills);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/career/skills/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM skills WHERE id = ?').get(id) as any;
    if (!existing) return res.status(404).json({ error: 'Skill not found' });

    const { name, category, level, target_level, resources } = req.body;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE skills
      SET name = ?,
          category = ?,
          level = ?,
          target_level = ?,
          resources = ?,
          updated_at = ?
      WHERE id = ?
    `).run(
      name !== undefined ? String(name).trim() : existing.name,
      category !== undefined ? String(category).trim() : existing.category,
      level !== undefined ? Math.max(1, Math.min(5, Number(level))) : existing.level,
      target_level !== undefined ? Math.max(1, Math.min(5, Number(target_level))) : existing.target_level,
      resources !== undefined ? String(resources).trim() : existing.resources,
      now,
      id
    );

    const updated = db.prepare('SELECT * FROM skills WHERE id = ?').get(id);
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/career/skills', (req: Request, res: Response) => {
  try {
    const { name, category, level = 1, target_level = 5, resources = '' } = req.body;
    if (!name || !category) return res.status(400).json({ error: 'Name and category are required' });
    const id = `sk-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO skills (id, name, category, level, target_level, resources, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      String(name).trim(),
      String(category).trim(),
      Math.max(1, Math.min(5, Number(level))),
      Math.max(1, Math.min(5, Number(target_level))),
      String(resources).trim(),
      now
    );

    const created = db.prepare('SELECT * FROM skills WHERE id = ?').get(id);
    res.status(201).json(created);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/career/skills/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM skills WHERE id = ?').run(id);
    res.json({ success: true, id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/career/opportunities', (req: Request, res: Response) => {
  try {
    const { status, type } = req.query;
    let query = 'SELECT * FROM opportunities WHERE 1=1';
    const params: any[] = [];

    if (status && status !== 'all') {
      query += ' AND status = ?';
      params.push(status);
    }
    if (type && type !== 'all') {
      query += ' AND type = ?';
      params.push(type);
    }

    query += ' ORDER BY CASE WHEN deadline IS NULL THEN 1 ELSE 0 END, deadline ASC';
    const opps = db.prepare(query).all(...params);
    res.json(opps);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/career/opportunities', (req: Request, res: Response) => {
  try {
    const { title, organization, type = 'research', deadline = null, status = 'discovering', link = '', notes = '' } = req.body;
    if (!title || !organization) return res.status(400).json({ error: 'Title and organization required' });

    const id = `opp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO opportunities (id, title, organization, type, deadline, status, link, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, title.trim(), organization.trim(), type, deadline, status, link.trim(), notes.trim(), now);

    const created = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(id);
    res.status(201).json(created);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/career/opportunities/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(id) as any;
    if (!existing) return res.status(404).json({ error: 'Opportunity not found' });

    const { title, organization, type, deadline, status, link, notes } = req.body;
    const nextDeadline = deadline !== undefined ? (deadline ? String(deadline).trim() : null) : existing.deadline;

    db.prepare(`
      UPDATE opportunities
      SET title = ?,
          organization = ?,
          type = ?,
          deadline = ?,
          status = ?,
          link = ?,
          notes = ?
      WHERE id = ?
    `).run(
      title !== undefined ? String(title).trim() : existing.title,
      organization !== undefined ? String(organization).trim() : existing.organization,
      type !== undefined ? type : existing.type,
      nextDeadline,
      status !== undefined ? status : existing.status,
      link !== undefined ? String(link).trim() : existing.link,
      notes !== undefined ? String(notes).trim() : existing.notes,
      id
    );

    const updated = db.prepare('SELECT * FROM opportunities WHERE id = ?').get(id);
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/career/opportunities/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM opportunities WHERE id = ?').run(id);
    res.json({ success: true, id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// -- Experiences CRUD
app.get('/api/career/experiences', (req: Request, res: Response) => {
  try {
    const rows = db.prepare('SELECT * FROM experiences ORDER BY created_at DESC').all();
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/career/experiences', (req: Request, res: Response) => {
  try {
    const { title, organization, period = '', description = '' } = req.body;
    if (!title || !String(title).trim() || !organization || !String(organization).trim()) {
      return res.status(400).json({ error: 'Title and organization are required' });
    }
    const id = `exp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO experiences (id, title, organization, period, description, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, String(title).trim(), String(organization).trim(), String(period).trim(), String(description).trim(), now);
    res.status(201).json(db.prepare('SELECT * FROM experiences WHERE id = ?').get(id));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/career/experiences/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM experiences WHERE id = ?').get(id) as any;
    if (!existing) return res.status(404).json({ error: 'Experience not found' });
    const { title, organization, period, description } = req.body;
    db.prepare(`
      UPDATE experiences
      SET title = ?, organization = ?, period = ?, description = ?
      WHERE id = ?
    `).run(
      title !== undefined ? String(title).trim() : existing.title,
      organization !== undefined ? String(organization).trim() : existing.organization,
      period !== undefined ? String(period).trim() : existing.period,
      description !== undefined ? String(description).trim() : existing.description,
      id
    );
    res.json(db.prepare('SELECT * FROM experiences WHERE id = ?').get(id));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/career/experiences/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM experiences WHERE id = ?').run(id);
    res.json({ success: true, id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// -- Certificates CRUD
app.get('/api/career/certificates', (req: Request, res: Response) => {
  try {
    const rows = db.prepare('SELECT * FROM certificates ORDER BY year DESC, created_at DESC').all();
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/career/certificates', (req: Request, res: Response) => {
  try {
    const { title, issuer, credential_label = '', year = '', link = '' } = req.body;
    if (!title || !String(title).trim() || !issuer || !String(issuer).trim()) {
      return res.status(400).json({ error: 'Title and issuer are required' });
    }
    const id = `cert-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO certificates (id, title, issuer, credential_label, year, link, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      String(title).trim(),
      String(issuer).trim(),
      String(credential_label).trim(),
      String(year).trim(),
      String(link).trim(),
      now
    );
    res.status(201).json(db.prepare('SELECT * FROM certificates WHERE id = ?').get(id));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/career/certificates/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM certificates WHERE id = ?').get(id) as any;
    if (!existing) return res.status(404).json({ error: 'Certificate not found' });
    const { title, issuer, credential_label, year, link } = req.body;
    db.prepare(`
      UPDATE certificates
      SET title = ?, issuer = ?, credential_label = ?, year = ?, link = ?
      WHERE id = ?
    `).run(
      title !== undefined ? String(title).trim() : existing.title,
      issuer !== undefined ? String(issuer).trim() : existing.issuer,
      credential_label !== undefined ? String(credential_label).trim() : existing.credential_label,
      year !== undefined ? String(year).trim() : existing.year,
      link !== undefined ? String(link).trim() : existing.link,
      id
    );
    res.json(db.prepare('SELECT * FROM certificates WHERE id = ?').get(id));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/career/certificates/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM certificates WHERE id = ?').run(id);
    res.json({ success: true, id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Prompts Library
app.get('/api/prompts', (req: Request, res: Response) => {
  try {
    const prompts = db.prepare('SELECT * FROM prompt_templates ORDER BY domain, title').all();
    res.json(prompts);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/prompts', (req: Request, res: Response) => {
  try {
    const { title, domain, prompt, description = '' } = req.body;
    if (!title || !domain || !prompt) return res.status(400).json({ error: 'Missing required fields' });

    const id = `pt-custom-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    db.prepare(`
      INSERT INTO prompt_templates (id, title, domain, prompt, description, is_custom)
      VALUES (?, ?, ?, ?, ?, 1)
    `).run(id, String(title).trim(), String(domain).trim(), String(prompt).trim(), String(description).trim());

    const created = db.prepare('SELECT * FROM prompt_templates WHERE id = ?').get(id);
    res.status(201).json(created);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/prompts/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM prompt_templates WHERE id = ?').get(id) as any;
    if (!existing) return res.status(404).json({ error: 'Prompt not found' });

    const { title, domain, prompt, description } = req.body;
    db.prepare(`
      UPDATE prompt_templates
      SET title = ?, domain = ?, prompt = ?, description = ?
      WHERE id = ?
    `).run(
      title !== undefined ? String(title).trim() : existing.title,
      domain !== undefined ? String(domain).trim() : existing.domain,
      prompt !== undefined ? String(prompt).trim() : existing.prompt,
      description !== undefined ? String(description).trim() : existing.description,
      id
    );

    res.json(db.prepare('SELECT * FROM prompt_templates WHERE id = ?').get(id));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/prompts/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM prompt_templates WHERE id = ?').run(id);
    res.json({ success: true, id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 6b. Academic Database Routes (from nexus_schema.py)
// -- Matkul (Mata Kuliah)
app.get('/api/akademik/matkul', (req: Request, res: Response) => {
  try {
    const { bidang, status, search } = req.query;
    let query = 'SELECT * FROM matkul WHERE 1=1';
    const params: any[] = [];
    if (bidang && bidang !== 'all') {
      query += ' AND bidang = ?';
      params.push(bidang);
    }
    if (status && status !== 'all') {
      query += ' AND status = ?';
      params.push(status);
    }
    if (search && typeof search === 'string' && search.trim()) {
      query += ' AND (nama LIKE ? OR topik_utama LIKE ?)';
      const term = `%${search.trim()}%`;
      params.push(term, term);
    }
    query += ' ORDER BY id ASC';
    res.json(db.prepare(query).all(...params));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/akademik/matkul', (req: Request, res: Response) => {
  try {
    const { nama, bidang = 'Fisika', topik_utama = '', status = 'Belum mulai' } = req.body;
    if (!nama || !String(nama).trim()) {
      return res.status(400).json({ error: 'Nama mata kuliah wajib diisi' });
    }
    const info = db.prepare(`
      INSERT INTO matkul (nama, bidang, topik_utama, status)
      VALUES (?, ?, ?, ?)
    `).run(String(nama).trim(), String(bidang).trim(), String(topik_utama).trim(), String(status).trim());
    const created = db.prepare('SELECT * FROM matkul WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json(created);
  } catch (err: any) {
    if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'Mata kuliah dengan nama tersebut sudah ada' });
    }
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/akademik/matkul/:id', (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid' });
    const existing = db.prepare('SELECT * FROM matkul WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Mata kuliah tidak ditemukan' });

    const { nama, bidang, topik_utama, status } = req.body;
    db.prepare(`
      UPDATE matkul
      SET nama = COALESCE(?, nama),
          bidang = COALESCE(?, bidang),
          topik_utama = COALESCE(?, topik_utama),
          status = COALESCE(?, status)
      WHERE id = ?
    `).run(
      nama !== undefined ? String(nama).trim() : null,
      bidang !== undefined ? String(bidang).trim() : null,
      topik_utama !== undefined ? String(topik_utama).trim() : null,
      status !== undefined ? String(status).trim() : null,
      id
    );
    res.json(db.prepare('SELECT * FROM matkul WHERE id = ?').get(id));
  } catch (err: any) {
    if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'Mata kuliah dengan nama tersebut sudah ada' });
    }
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/akademik/matkul/:id', (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid' });
    db.prepare('DELETE FROM matkul WHERE id = ?').run(id);
    res.json({ success: true, id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// -- Koleksi (Koleksi Materi)
app.get('/api/akademik/koleksi', (req: Request, res: Response) => {
  try {
    const { kategori, level, prioritas, search } = req.query;
    let query = `
      SELECT k.*,
        (SELECT COUNT(*) FROM rumus WHERE koleksi_id = k.id) as jumlah_rumus,
        (SELECT COUNT(*) FROM latihan WHERE koleksi_id = k.id) as jumlah_latihan
      FROM koleksi k
      WHERE 1=1
    `;
    const params: any[] = [];
    if (kategori && kategori !== 'all') {
      query += ' AND k.kategori = ?';
      params.push(kategori);
    }
    if (level && level !== 'all') {
      query += ' AND k.level = ?';
      params.push(level);
    }
    if (prioritas && prioritas !== 'all') {
      query += ' AND k.prioritas = ?';
      params.push(prioritas);
    }
    if (search && typeof search === 'string' && search.trim()) {
      query += ' AND (k.nama LIKE ? OR k.isi LIKE ? OR k.sumber LIKE ?)';
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }
    query += ' ORDER BY k.id ASC';
    res.json(db.prepare(query).all(...params));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/akademik/koleksi', (req: Request, res: Response) => {
  try {
    const {
      kategori = 'Fisika',
      nama,
      isi = '',
      level = 'Sarjana',
      sumber = '',
      prioritas = 'Sedang',
      status = 'Belum mulai',
    } = req.body;
    if (!nama || !String(nama).trim()) {
      return res.status(400).json({ error: 'Nama koleksi wajib diisi' });
    }
    const info = db.prepare(`
      INSERT INTO koleksi (kategori, nama, isi, level, sumber, prioritas, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      String(kategori).trim(),
      String(nama).trim(),
      String(isi).trim(),
      String(level).trim(),
      String(sumber).trim(),
      String(prioritas).trim(),
      String(status).trim()
    );
    const created = db.prepare(`
      SELECT k.*, 0 as jumlah_rumus, 0 as jumlah_latihan FROM koleksi k WHERE k.id = ?
    `).get(info.lastInsertRowid);
    res.status(201).json(created);
  } catch (err: any) {
    if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'Koleksi dengan nama tersebut sudah ada' });
    }
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/akademik/koleksi/:id', (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid' });
    const existing = db.prepare('SELECT * FROM koleksi WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Koleksi tidak ditemukan' });

    const { kategori, nama, isi, level, sumber, prioritas, status } = req.body;
    db.prepare(`
      UPDATE koleksi
      SET kategori = COALESCE(?, kategori),
          nama = COALESCE(?, nama),
          isi = COALESCE(?, isi),
          level = COALESCE(?, level),
          sumber = COALESCE(?, sumber),
          prioritas = COALESCE(?, prioritas),
          status = COALESCE(?, status)
      WHERE id = ?
    `).run(
      kategori !== undefined ? String(kategori).trim() : null,
      nama !== undefined ? String(nama).trim() : null,
      isi !== undefined ? String(isi).trim() : null,
      level !== undefined ? String(level).trim() : null,
      sumber !== undefined ? String(sumber).trim() : null,
      prioritas !== undefined ? String(prioritas).trim() : null,
      status !== undefined ? String(status).trim() : null,
      id
    );
    const updated = db.prepare(`
      SELECT k.*,
        (SELECT COUNT(*) FROM rumus WHERE koleksi_id = k.id) as jumlah_rumus,
        (SELECT COUNT(*) FROM latihan WHERE koleksi_id = k.id) as jumlah_latihan
      FROM koleksi k WHERE k.id = ?
    `).get(id);
    res.json(updated);
  } catch (err: any) {
    if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'Koleksi dengan nama tersebut sudah ada' });
    }
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/akademik/koleksi/:id', (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid' });
    db.prepare('DELETE FROM koleksi WHERE id = ?').run(id);
    res.json({ success: true, id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// -- Rumus
app.get('/api/akademik/rumus', (req: Request, res: Response) => {
  try {
    const { koleksi_id, search } = req.query;
    let query = `
      SELECT r.*, k.nama as koleksi_nama, k.kategori as koleksi_kategori
      FROM rumus r
      LEFT JOIN koleksi k ON r.koleksi_id = k.id
      WHERE 1=1
    `;
    const params: any[] = [];
    if (koleksi_id && koleksi_id !== 'all') {
      query += ' AND r.koleksi_id = ?';
      params.push(Number(koleksi_id));
    }
    if (search && typeof search === 'string' && search.trim()) {
      query += ' AND (r.nama LIKE ? OR r.persamaan LIKE ? OR r.variabel LIKE ? OR r.syarat LIKE ?)';
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term);
    }
    query += ' ORDER BY r.id DESC';
    res.json(db.prepare(query).all(...params));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/akademik/rumus', (req: Request, res: Response) => {
  try {
    const { koleksi_id = null, nama, persamaan, variabel = '', syarat = '', catatan = '' } = req.body;
    if (!nama || !String(nama).trim() || !persamaan || !String(persamaan).trim()) {
      return res.status(400).json({ error: 'Nama rumus dan persamaan wajib diisi' });
    }
    const parsedKoleksiId = koleksi_id ? Number(koleksi_id) : null;
    const info = db.prepare(`
      INSERT INTO rumus (koleksi_id, nama, persamaan, variabel, syarat, catatan)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      parsedKoleksiId,
      String(nama).trim(),
      String(persamaan).trim(),
      String(variabel).trim(),
      String(syarat).trim(),
      String(catatan).trim()
    );
    const created = db.prepare(`
      SELECT r.*, k.nama as koleksi_nama, k.kategori as koleksi_kategori
      FROM rumus r LEFT JOIN koleksi k ON r.koleksi_id = k.id
      WHERE r.id = ?
    `).get(info.lastInsertRowid);
    res.status(201).json(created);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/akademik/rumus/:id', (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid' });
    const existing = db.prepare('SELECT * FROM rumus WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Rumus tidak ditemukan' });

    const { koleksi_id, nama, persamaan, variabel, syarat, catatan } = req.body;
    db.prepare(`
      UPDATE rumus
      SET koleksi_id = ?,
          nama = COALESCE(?, nama),
          persamaan = COALESCE(?, persamaan),
          variabel = COALESCE(?, variabel),
          syarat = COALESCE(?, syarat),
          catatan = COALESCE(?, catatan)
      WHERE id = ?
    `).run(
      koleksi_id !== undefined ? (koleksi_id ? Number(koleksi_id) : null) : (existing as any).koleksi_id,
      nama !== undefined ? String(nama).trim() : null,
      persamaan !== undefined ? String(persamaan).trim() : null,
      variabel !== undefined ? String(variabel).trim() : null,
      syarat !== undefined ? String(syarat).trim() : null,
      catatan !== undefined ? String(catatan).trim() : null,
      id
    );
    const updated = db.prepare(`
      SELECT r.*, k.nama as koleksi_nama, k.kategori as koleksi_kategori
      FROM rumus r LEFT JOIN koleksi k ON r.koleksi_id = k.id
      WHERE r.id = ?
    `).get(id);
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/akademik/rumus/:id', (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid' });
    db.prepare('DELETE FROM rumus WHERE id = ?').run(id);
    res.json({ success: true, id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// -- Referensi
app.get('/api/akademik/referensi', (req: Request, res: Response) => {
  try {
    const { dibaca, search } = req.query;
    let query = 'SELECT * FROM referensi WHERE 1=1';
    const params: any[] = [];
    if (dibaca === '0' || dibaca === '1') {
      query += ' AND dibaca = ?';
      params.push(Number(dibaca));
    }
    if (search && typeof search === 'string' && search.trim()) {
      query += ' AND (judul LIKE ? OR penulis LIKE ? OR jurnal LIKE ? OR doi LIKE ? OR ringkasan LIKE ?)';
      const term = `%${search.trim()}%`;
      params.push(term, term, term, term, term);
    }
    query += ' ORDER BY tahun DESC, id DESC';
    const rows = db.prepare(query).all(...params).map((r: any) => ({ ...r, dibaca: Boolean(r.dibaca) }));
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/akademik/referensi', (req: Request, res: Response) => {
  try {
    const { judul, penulis = '', tahun = null, doi = '', jurnal = '', ringkasan = '', dibaca = false } = req.body;
    if (!judul || !String(judul).trim()) {
      return res.status(400).json({ error: 'Judul referensi wajib diisi' });
    }
    const parsedTahun = tahun ? Number(tahun) : null;
    const info = db.prepare(`
      INSERT INTO referensi (judul, penulis, tahun, doi, jurnal, ringkasan, dibaca)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      String(judul).trim(),
      String(penulis).trim(),
      Number.isFinite(parsedTahun) ? parsedTahun : null,
      String(doi).trim(),
      String(jurnal).trim(),
      String(ringkasan).trim(),
      dibaca ? 1 : 0
    );
    const created = db.prepare('SELECT * FROM referensi WHERE id = ?').get(info.lastInsertRowid) as any;
    res.status(201).json({ ...created, dibaca: Boolean(created.dibaca) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/akademik/referensi/:id', (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid' });
    const existing = db.prepare('SELECT * FROM referensi WHERE id = ?').get(id) as any;
    if (!existing) return res.status(404).json({ error: 'Referensi tidak ditemukan' });

    const { judul, penulis, tahun, doi, jurnal, ringkasan, dibaca } = req.body;
    const nextTahun = tahun !== undefined ? (tahun ? Number(tahun) : null) : existing.tahun;
    db.prepare(`
      UPDATE referensi
      SET judul = COALESCE(?, judul),
          penulis = COALESCE(?, penulis),
          tahun = ?,
          doi = COALESCE(?, doi),
          jurnal = COALESCE(?, jurnal),
          ringkasan = COALESCE(?, ringkasan),
          dibaca = COALESCE(?, dibaca)
      WHERE id = ?
    `).run(
      judul !== undefined ? String(judul).trim() : null,
      penulis !== undefined ? String(penulis).trim() : null,
      Number.isFinite(nextTahun) ? nextTahun : null,
      doi !== undefined ? String(doi).trim() : null,
      jurnal !== undefined ? String(jurnal).trim() : null,
      ringkasan !== undefined ? String(ringkasan).trim() : null,
      dibaca !== undefined ? (dibaca ? 1 : 0) : null,
      id
    );
    const updated = db.prepare('SELECT * FROM referensi WHERE id = ?').get(id) as any;
    res.json({ ...updated, dibaca: Boolean(updated.dibaca) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/akademik/referensi/:id', (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid' });
    db.prepare('DELETE FROM referensi WHERE id = ?').run(id);
    res.json({ success: true, id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// -- Latihan (Latihan Soal)
app.get('/api/akademik/latihan', (req: Request, res: Response) => {
  try {
    const { koleksi_id, kesulitan, search } = req.query;
    let query = `
      SELECT l.*, k.nama as koleksi_nama, k.kategori as koleksi_kategori
      FROM latihan l
      LEFT JOIN koleksi k ON l.koleksi_id = k.id
      WHERE 1=1
    `;
    const params: any[] = [];
    if (koleksi_id && koleksi_id !== 'all') {
      query += ' AND l.koleksi_id = ?';
      params.push(Number(koleksi_id));
    }
    if (kesulitan && kesulitan !== 'all') {
      query += ' AND l.kesulitan = ?';
      params.push(kesulitan);
    }
    if (search && typeof search === 'string' && search.trim()) {
      query += ' AND (l.soal LIKE ? OR l.jawaban LIKE ? OR l.pembahasan LIKE ?)';
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }
    query += ' ORDER BY l.id DESC';
    res.json(db.prepare(query).all(...params));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/akademik/latihan', (req: Request, res: Response) => {
  try {
    const { koleksi_id = null, soal, kesulitan = 'Sedang', jawaban = '', pembahasan = '' } = req.body;
    if (!soal || !String(soal).trim()) {
      return res.status(400).json({ error: 'Teks soal wajib diisi' });
    }
    const parsedKoleksiId = koleksi_id ? Number(koleksi_id) : null;
    const info = db.prepare(`
      INSERT INTO latihan (koleksi_id, soal, kesulitan, jawaban, pembahasan)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      parsedKoleksiId,
      String(soal).trim(),
      String(kesulitan).trim(),
      String(jawaban).trim(),
      String(pembahasan).trim()
    );
    const created = db.prepare(`
      SELECT l.*, k.nama as koleksi_nama, k.kategori as koleksi_kategori
      FROM latihan l LEFT JOIN koleksi k ON l.koleksi_id = k.id
      WHERE l.id = ?
    `).get(info.lastInsertRowid);
    res.status(201).json(created);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/akademik/latihan/:id', (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid' });
    const existing = db.prepare('SELECT * FROM latihan WHERE id = ?').get(id) as any;
    if (!existing) return res.status(404).json({ error: 'Latihan tidak ditemukan' });

    const { koleksi_id, soal, kesulitan, jawaban, pembahasan } = req.body;
    db.prepare(`
      UPDATE latihan
      SET koleksi_id = ?,
          soal = COALESCE(?, soal),
          kesulitan = COALESCE(?, kesulitan),
          jawaban = COALESCE(?, jawaban),
          pembahasan = COALESCE(?, pembahasan)
      WHERE id = ?
    `).run(
      koleksi_id !== undefined ? (koleksi_id ? Number(koleksi_id) : null) : existing.koleksi_id,
      soal !== undefined ? String(soal).trim() : null,
      kesulitan !== undefined ? String(kesulitan).trim() : null,
      jawaban !== undefined ? String(jawaban).trim() : null,
      pembahasan !== undefined ? String(pembahasan).trim() : null,
      id
    );
    const updated = db.prepare(`
      SELECT l.*, k.nama as koleksi_nama, k.kategori as koleksi_kategori
      FROM latihan l LEFT JOIN koleksi k ON l.koleksi_id = k.id
      WHERE l.id = ?
    `).get(id);
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/akademik/latihan/:id', (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'ID tidak valid' });
    db.prepare('DELETE FROM latihan WHERE id = ?').run(id);
    res.json({ success: true, id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 7. Full Workspace Export / Import (Portability)
app.get('/api/export', (req: Request, res: Response) => {
  try {
    const workspace = {
      version: '1.2',
      exported_at: new Date().toISOString(),
      tasks: db.prepare('SELECT * FROM tasks').all(),
      notes: db.prepare('SELECT * FROM notes').all().map((n: any) => ({ ...n, tags: JSON.parse(n.tags || '[]') })),
      projects: db.prepare('SELECT * FROM projects').all().map((p: any) => ({
        ...p,
        technologies: JSON.parse(p.technologies || '[]'),
        objectives: JSON.parse(p.objectives || '[]'),
      })),
      milestones: db.prepare('SELECT * FROM project_milestones').all(),
      skills: db.prepare('SELECT * FROM skills').all(),
      opportunities: db.prepare('SELECT * FROM opportunities').all(),
      experiences: db.prepare('SELECT * FROM experiences').all(),
      certificates: db.prepare('SELECT * FROM certificates').all(),
      prompts: db.prepare('SELECT * FROM prompt_templates').all(),
      chat_messages: db.prepare('SELECT * FROM chat_messages ORDER BY created_at ASC').all(),
      // Academic tables from nexus_schema.py
      matkul: db.prepare('SELECT * FROM matkul').all(),
      koleksi: db.prepare('SELECT * FROM koleksi').all(),
      rumus: db.prepare('SELECT * FROM rumus').all(),
      referensi: db.prepare('SELECT * FROM referensi').all(),
      latihan: db.prepare('SELECT * FROM latihan').all(),
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="nexus-lab-backup-${new Date().toISOString().slice(0, 10)}.json"`);
    res.json(workspace);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to generate backup' });
  }
});

app.get('/api/export/sqlite', async (req: Request, res: Response) => {
  const backupPath = path.resolve(process.cwd(), 'data', `nexus-export-${Date.now()}.db`);
  try {
    await db.backup(backupPath);
    res.download(backupPath, 'nexus.db', (err) => {
      if (fs.existsSync(backupPath)) {
        fs.unlink(backupPath, () => {});
      }
      if (err && !res.headersSent) {
        res.status(500).json({ error: 'Failed to download SQLite database' });
      }
    });
  } catch (err: any) {
    if (fs.existsSync(backupPath)) {
      fs.unlink(backupPath, () => {});
    }
    res.status(500).json({ error: 'Failed to create SQLite snapshot' });
  }
});

app.post('/api/import', (req: Request, res: Response) => {
  try {
    const data = req.body;
    if (!data || !data.version) {
      return res.status(400).json({ error: 'Invalid workspace backup file format' });
    }

    const transaction = db.transaction(() => {
      // Clear existing records
      db.prepare('DELETE FROM tasks').run();
      db.prepare('DELETE FROM project_milestones').run();
      db.prepare('DELETE FROM projects').run();
      db.prepare('DELETE FROM notes').run();
      db.prepare('DELETE FROM skills').run();
      db.prepare('DELETE FROM opportunities').run();
      db.prepare('DELETE FROM prompt_templates').run();

      // Restore tasks
      if (Array.isArray(data.tasks)) {
        const insert = db.prepare(`
          INSERT INTO tasks (id, title, description, priority, status, due_date, category, project_id, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const t of data.tasks) {
          insert.run(t.id, t.title, t.description, t.priority, t.status, t.due_date, t.category, t.project_id, t.created_at);
        }
      }

      // Restore projects
      if (Array.isArray(data.projects)) {
        const insert = db.prepare(`
          INSERT INTO projects (id, title, description, category, status, technologies, objectives, documentation, repo_url, demo_url, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const p of data.projects) {
          insert.run(
            p.id, p.title, p.description, p.category, p.status,
            JSON.stringify(p.technologies || []), JSON.stringify(p.objectives || []),
            p.documentation || '', p.repo_url || '', p.demo_url || '', p.created_at, p.updated_at
          );
        }
      }

      // Restore milestones
      if (Array.isArray(data.milestones)) {
        const insert = db.prepare(`
          INSERT INTO project_milestones (id, project_id, title, due_date, completed, order_index)
          VALUES (?, ?, ?, ?, ?, ?)
        `);
        for (const m of data.milestones) {
          insert.run(m.id, m.project_id, m.title, m.due_date, m.completed ? 1 : 0, m.order_index);
        }
      }

      // Restore notes
      if (Array.isArray(data.notes)) {
        const insert = db.prepare(`
          INSERT INTO notes (id, title, category, content, summary, tags, project_id, is_pinned, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const n of data.notes) {
          insert.run(
            n.id, n.title, n.category, n.content, n.summary || '',
            JSON.stringify(n.tags || []), n.project_id, n.is_pinned ? 1 : 0, n.created_at, n.updated_at
          );
        }
      }

      // Restore skills
      if (Array.isArray(data.skills)) {
        const insert = db.prepare(`
          INSERT INTO skills (id, name, category, level, target_level, resources, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `);
        for (const s of data.skills) {
          insert.run(s.id, s.name, s.category, s.level, s.target_level, s.resources || '', s.updated_at);
        }
      }

      // Restore opportunities
      if (Array.isArray(data.opportunities)) {
        const insert = db.prepare(`
          INSERT INTO opportunities (id, title, organization, type, deadline, status, link, notes, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const o of data.opportunities) {
          insert.run(o.id, o.title, o.organization, o.type, o.deadline, o.status, o.link || '', o.notes || '', o.created_at);
        }
      }

      // Restore prompts
      if (Array.isArray(data.prompts)) {
        const insert = db.prepare(`
          INSERT INTO prompt_templates (id, title, domain, prompt, description, is_custom)
          VALUES (?, ?, ?, ?, ?, ?)
        `);
        for (const pr of data.prompts) {
          insert.run(pr.id, pr.title, pr.domain, pr.prompt, pr.description || '', pr.is_custom ? 1 : 0);
        }
      }

      // Restore experiences (only if present in backup JSON)
      if (Array.isArray(data.experiences)) {
        db.prepare('DELETE FROM experiences').run();
        const insert = db.prepare(`
          INSERT INTO experiences (id, title, organization, period, description, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `);
        for (const e of data.experiences) {
          insert.run(e.id, e.title, e.organization, e.period || '', e.description || '', e.created_at || new Date().toISOString());
        }
      }

      // Restore certificates (only if present in backup JSON)
      if (Array.isArray(data.certificates)) {
        db.prepare('DELETE FROM certificates').run();
        const insert = db.prepare(`
          INSERT INTO certificates (id, title, issuer, credential_label, year, link, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `);
        for (const c of data.certificates) {
          insert.run(c.id, c.title, c.issuer, c.credential_label || '', c.year || '', c.link || '', c.created_at || new Date().toISOString());
        }
      }

      // Restore chat_messages (only if present in backup JSON)
      if (Array.isArray(data.chat_messages)) {
        db.prepare('DELETE FROM chat_messages').run();
        const insert = db.prepare(`
          INSERT INTO chat_messages (id, session_id, domain, role, content, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `);
        for (const m of data.chat_messages) {
          insert.run(m.id, m.session_id || 'default', m.domain || 'general', m.role, m.content, m.created_at || new Date().toISOString());
        }
      }

      // Restore academic tables (if included in backup)
      if (
        Array.isArray(data.matkul) ||
        Array.isArray(data.koleksi) ||
        Array.isArray(data.rumus) ||
        Array.isArray(data.referensi) ||
        Array.isArray(data.latihan)
      ) {
        db.prepare('DELETE FROM rumus').run();
        db.prepare('DELETE FROM latihan').run();
        db.prepare('DELETE FROM referensi').run();
        db.prepare('DELETE FROM koleksi').run();
        db.prepare('DELETE FROM matkul').run();

        if (Array.isArray(data.matkul)) {
          const insert = db.prepare(`
            INSERT INTO matkul (id, nama, bidang, topik_utama, status)
            VALUES (?, ?, ?, ?, ?)
          `);
          for (const m of data.matkul) {
            insert.run(m.id ?? null, m.nama, m.bidang || '', m.topik_utama || '', m.status || 'Belum mulai');
          }
        }
        if (Array.isArray(data.koleksi)) {
          const insert = db.prepare(`
            INSERT INTO koleksi (id, kategori, nama, isi, level, sumber, prioritas, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `);
          for (const k of data.koleksi) {
            insert.run(
              k.id ?? null,
              k.kategori,
              k.nama,
              k.isi || '',
              k.level || '',
              k.sumber || '',
              k.prioritas || 'Sedang',
              k.status || 'Belum mulai'
            );
          }
        }
        if (Array.isArray(data.rumus)) {
          const insert = db.prepare(`
            INSERT INTO rumus (id, koleksi_id, nama, persamaan, variabel, syarat, catatan)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `);
          for (const r of data.rumus) {
            insert.run(r.id ?? null, r.koleksi_id ?? null, r.nama, r.persamaan, r.variabel || '', r.syarat || '', r.catatan || '');
          }
        }
        if (Array.isArray(data.referensi)) {
          const insert = db.prepare(`
            INSERT INTO referensi (id, judul, penulis, tahun, doi, jurnal, ringkasan, dibaca)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `);
          for (const ref of data.referensi) {
            insert.run(
              ref.id ?? null,
              ref.judul,
              ref.penulis || '',
              ref.tahun ?? null,
              ref.doi || '',
              ref.jurnal || '',
              ref.ringkasan || '',
              ref.dibaca ? 1 : 0
            );
          }
        }
        if (Array.isArray(data.latihan)) {
          const insert = db.prepare(`
            INSERT INTO latihan (id, koleksi_id, soal, kesulitan, jawaban, pembahasan)
            VALUES (?, ?, ?, ?, ?, ?)
          `);
          for (const l of data.latihan) {
            insert.run(l.id ?? null, l.koleksi_id ?? null, l.soal, l.kesulitan || '', l.jawaban || '', l.pembahasan || '');
          }
        }
      }
    });

    transaction();
    res.json({ success: true, message: 'Workspace successfully restored' });
  } catch (err: any) {
    console.error('Import error:', err);
    res.status(500).json({ error: 'Failed to import workspace data' });
  }
});

// 8. Gemini AI Studio Endpoints
app.get('/api/ai/messages', (req: Request, res: Response) => {
  try {
    const { domain } = req.query;
    let rows;
    if (domain && typeof domain === 'string') {
      rows = db.prepare('SELECT * FROM chat_messages WHERE domain = ? ORDER BY created_at ASC').all(domain);
    } else {
      rows = db.prepare('SELECT * FROM chat_messages ORDER BY created_at ASC').all();
    }
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/ai/messages', (req: Request, res: Response) => {
  try {
    const { domain } = req.query;
    if (domain && typeof domain === 'string') {
      db.prepare('DELETE FROM chat_messages WHERE domain = ?').run(domain);
    } else {
      db.prepare('DELETE FROM chat_messages').run();
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ai/chat', aiLimiter, async (req: Request, res: Response) => {
  try {
    const { domain = 'general', message, history = [], noteId } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Message content is required' });
    }

    const trimmedMsg = message.trim();
    const userNow = new Date().toISOString();
    const userId = `chat-${Date.now()}-u-${Math.random().toString(36).substring(2, 6)}`;

    let contextNote = null;
    if (noteId) {
      contextNote = db.prepare('SELECT title, category, content FROM notes WHERE id = ?').get(noteId) as any;
    }

    db.prepare(`
      INSERT INTO chat_messages (id, session_id, domain, role, content, created_at)
      VALUES (?, 'default', ?, 'user', ?, ?)
    `).run(userId, domain, trimmedMsg, userNow);

    const reply = await generateChatResponse({
      domain,
      message: trimmedMsg,
      history,
      contextNote,
    });

    const aiNow = new Date().toISOString();
    const aiId = `chat-${Date.now()}-a-${Math.random().toString(36).substring(2, 6)}`;
    db.prepare(`
      INSERT INTO chat_messages (id, session_id, domain, role, content, created_at)
      VALUES (?, 'default', ?, 'assistant', ?, ?)
    `).run(aiId, domain, reply, aiNow);

    res.json({ reply, userMessageId: userId, assistantMessageId: aiId });
  } catch (err: any) {
    console.error('AI chat endpoint error:', err);
    res.status(500).json({ error: 'Failed to generate assistant response' });
  }
});

app.post('/api/ai/assist', aiLimiter, async (req: Request, res: Response) => {
  try {
    const { action = 'summarize', noteId, title, category, content } = req.body;

    let targetTitle = title;
    let targetCategory = category;
    let targetContent = content;

    if (noteId) {
      const note = db.prepare('SELECT title, category, content FROM notes WHERE id = ?').get(noteId) as any;
      if (note) {
        targetTitle = note.title;
        targetCategory = note.category;
        targetContent = note.content;
      }
    }

    if (!targetContent) {
      return res.status(400).json({ error: 'Content is required for AI assistance' });
    }

    const result = await summarizeOrExplainNote({
      action,
      title: targetTitle || 'Untitled Note',
      category: targetCategory || 'Physics',
      content: targetContent,
    });

    res.json({ result });
  } catch (err: any) {
    console.error('AI assist error:', err);
    res.status(500).json({ error: 'Failed to process AI assist request' });
  }
});

/* ==========================================================================
   Vite Dev Server Integration & Production Static Serving
   ========================================================================== */

async function startServer() {
  if (!isProd) {
    // In development, mount Vite middleware
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve built dist files
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[NEXUS LAB] Server active at http://0.0.0.0:${PORT} (env: ${isProd ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('[NEXUS LAB] Fatal server startup error:', err);
  process.exit(1);
});

import { Router } from '../mini-express.js';
import { requireAuth } from '../auth.js';
import { bad, intInRange, notFound, HttpError } from '../http.js';
import { generateRoadmap, EngineError } from '../roadmap-engine.js';

export function roadmapRoutes(q) {
  const r = Router();
  r.use(requireAuth);

  const loadRoadmap = (id, userId) => {
    const roadmap = q.get(`SELECT r.id, r.title, r.weeks, r.hours_per_week, r.created_at, r.updated_at, ro.slug AS role_slug, ro.title AS role_title,
                                  p.tasks_total, p.tasks_done, p.hours_total, p.hours_done, p.percent
                             FROM roadmaps r JOIN roles ro ON ro.id = r.role_id JOIN v_roadmap_progress p ON p.roadmap_id = r.id
                            WHERE r.id = ? AND r.user_id = ?`, id, userId);
    if (!roadmap) throw notFound('That roadmap');
    return roadmap;
  };

  r.get('/', (req, res) => {
    const roadmaps = q.all(`SELECT r.id, r.title, r.weeks, r.hours_per_week, r.updated_at, ro.slug AS role_slug,
                                   p.tasks_total, p.tasks_done, p.percent
                              FROM roadmaps r JOIN roles ro ON ro.id = r.role_id JOIN v_roadmap_progress p ON p.roadmap_id = r.id
                             WHERE r.user_id = ? ORDER BY r.updated_at DESC, r.id DESC`, req.user.id);
    res.json({ roadmaps });
  });

  r.post('/', (req, res) => {
    const roleSlug = String(req.body?.role ?? '');
    const weeks = intInRange(req.body?.weeks ?? 12, 4, 26, 'Weeks');
    const hoursPerWeek = intInRange(req.body?.hoursPerWeek ?? 8, 2, 40, 'Hours per week');
    if (!roleSlug) throw bad('Choose a role.');
    try {
      const id = generateRoadmap(q, { userId: req.user.id, roleSlug, weeks, hoursPerWeek });
      res.status(201).json({ id });
    } catch (e) {
      if (e instanceof EngineError) throw new HttpError(e.code === 'unknown_role' ? 404 : 422, e.code, e.message);
      throw e;
    }
  });

  r.get('/:id', (req, res) => {
    const roadmap = loadRoadmap(Number(req.params.id), req.user.id);
    const weeks = q.all(`SELECT w.id, w.week_no, w.title, w.goal, wp.tasks_total, wp.tasks_done
                           FROM roadmap_weeks w JOIN v_week_progress wp ON wp.week_id = w.id
                          WHERE w.roadmap_id = ? ORDER BY w.week_no`, roadmap.id);
    const tasks = q.all(`SELECT t.id, t.week_id, t.title, t.kind, t.url, t.est_hours, t.done, t.completed_at, s.slug AS skill_slug, s.name AS skill_name
                           FROM roadmap_tasks t JOIN roadmap_weeks w ON w.id = t.week_id LEFT JOIN skills s ON s.id = t.skill_id
                          WHERE w.roadmap_id = ? ORDER BY w.week_no, t.id`, roadmap.id);
    for (const w of weeks) w.tasks = tasks.filter((t) => t.week_id === w.id).map((t) => ({ ...t, done: !!t.done }));
    res.json({ roadmap, weeks });
  });

  r.delete('/:id', (req, res) => {
    const info = q.run('DELETE FROM roadmaps WHERE id = ? AND user_id = ?', Number(req.params.id), req.user.id);
    if (!info.changes) throw notFound('That roadmap');
    res.json({ ok: true });
  });
  return r;
}

export function taskRoutes(q) {
  const r = Router();
  r.use(requireAuth);
  r.patch('/:id', (req, res) => {
    if (typeof req.body?.done !== 'boolean') throw bad('Send done as true or false.');
    const id = Number(req.params.id);
    const own = q.get(`SELECT t.id, w.roadmap_id, w.id AS week_id FROM roadmap_tasks t
                         JOIN roadmap_weeks w ON w.id = t.week_id JOIN roadmaps r ON r.id = w.roadmap_id
                        WHERE t.id = ? AND r.user_id = ?`, id, req.user.id);
    if (!own) throw notFound('That task');
    q.run('UPDATE roadmap_tasks SET done = ? WHERE id = ?', req.body.done ? 1 : 0, id); // trigger stamps completed_at
    const task = q.get('SELECT id, done, completed_at FROM roadmap_tasks WHERE id = ?', id);
    const roadmap = q.get('SELECT tasks_total, tasks_done, hours_done, hours_total, percent FROM v_roadmap_progress WHERE roadmap_id = ?', own.roadmap_id);
    const week = q.get('SELECT tasks_total, tasks_done FROM v_week_progress WHERE week_id = ?', own.week_id);
    res.json({ task: { ...task, done: !!task.done }, roadmap, week });
  });
  return r;
}

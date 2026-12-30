import { Router } from '../mini-express.js';
import { requireAuth } from '../auth.js';
import { bad, intInRange } from '../http.js';

export function meRoutes(q) {
  const r = Router();
  r.use(requireAuth);

  r.get('/skills', (req, res) => {
    const skills = q.all(`SELECT s.slug, s.name, s.category, s.summary, COALESCE(us.level, 0) AS level
                            FROM skills s LEFT JOIN user_skills us ON us.skill_id = s.id AND us.user_id = ?
                           ORDER BY s.category, s.name`, req.user.id);
    res.json({ skills });
  });

  // Body: { levels: { "react": 2, "css": 3 } }
  r.put('/skills', (req, res) => {
    const levels = req.body?.levels;
    if (!levels || typeof levels !== 'object' || Array.isArray(levels)) throw bad('Send the skill levels as an object.');
    const entries = Object.entries(levels);
    if (entries.length > 100) throw bad('Too many skills in one request.');
    q.tx(() => {
      for (const [slug, level] of entries) {
        const lvl = intInRange(level, 0, 4, `Level for ${slug}`);
        const skill = q.get('SELECT id FROM skills WHERE slug = ?', slug);
        if (!skill) throw bad(`Unknown skill: ${slug}.`);
        q.run(`INSERT INTO user_skills (user_id, skill_id, level) VALUES (?,?,?)
               ON CONFLICT (user_id, skill_id) DO UPDATE SET level = excluded.level`, req.user.id, skill.id, lvl);
      }
    })();
    res.json({ saved: entries.length });
  });

  r.get('/dashboard', (req, res) => {
    const uid = req.user.id;
    const latest = q.get(`SELECT r.id, r.title, r.weeks, r.hours_per_week, ro.slug AS role_slug, p.tasks_total, p.tasks_done, p.hours_done, p.hours_total, p.percent
                            FROM roadmaps r JOIN roles ro ON ro.id = r.role_id JOIN v_roadmap_progress p ON p.roadmap_id = r.id
                           WHERE r.user_id = ? ORDER BY r.updated_at DESC, r.id DESC LIMIT 1`, uid);
    const nextTasks = latest ? q.all(`SELECT t.id, t.title, t.kind, t.est_hours, t.url, w.week_no
                                        FROM roadmap_tasks t JOIN roadmap_weeks w ON w.id = t.week_id
                                       WHERE w.roadmap_id = ? AND t.done = 0 ORDER BY w.week_no, t.id LIMIT 4`, latest.id) : [];

    // Consecutive days with at least one completed task (gaps-and-islands). A streak stays alive until the end of the next day.
    const streak = q.get(`WITH days AS (SELECT DISTINCT date(created_at) AS d FROM activity_log WHERE user_id = ? AND kind = 'task_done'),
                               grp AS (SELECT d, julianday(d) - ROW_NUMBER() OVER (ORDER BY d) AS g FROM days),
                               islands AS (SELECT MAX(d) AS last_day, COUNT(*) AS n FROM grp GROUP BY g)
                          SELECT COALESCE((SELECT n FROM islands WHERE last_day >= date('now','-1 day') ORDER BY last_day DESC LIMIT 1), 0) AS n`, uid).n;

    const week = q.get(`SELECT COUNT(*) AS tasks, COALESCE(SUM(t.est_hours), 0) AS hours
                          FROM roadmap_tasks t JOIN roadmap_weeks w ON w.id = t.week_id JOIN roadmaps r ON r.id = w.roadmap_id
                         WHERE r.user_id = ? AND t.done = 1 AND t.completed_at >= datetime('now','-7 days')`, uid);

    const activityRows = q.all(`SELECT date(created_at) AS day, COUNT(*) AS n FROM activity_log
                                 WHERE user_id = ? AND kind = 'task_done' AND created_at >= date('now','-13 days') GROUP BY day`, uid);
    const byDay = new Map(activityRows.map((a) => [a.day, a.n]));
    const activity = Array.from({ length: 14 }, (_, i) => {
      const day = new Date(Date.now() - (13 - i) * 86400000).toISOString().slice(0, 10);
      return { day, n: byDay.get(day) ?? 0 };
    });

    const readiness = q.all(`SELECT r.slug, r.title,
                                    ROUND(100.0 * SUM(d.demand_pct * MIN(COALESCE(us.level, 0), 3) / 3.0) / SUM(d.demand_pct)) AS pct
                               FROM roles r
                               JOIN v_role_skill_demand d ON d.role_id = r.id
                               LEFT JOIN user_skills us ON us.skill_id = d.skill_id AND us.user_id = ?
                              GROUP BY r.id ORDER BY pct DESC`, uid);
    const rated = q.get('SELECT COUNT(*) AS n FROM user_skills WHERE user_id = ? AND level > 0', uid).n;
    res.json({ latest, nextTasks, streak, week, activity, readiness, ratedSkills: rated });
  });
  return r;
}

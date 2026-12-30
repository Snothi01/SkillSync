import { Router } from '../mini-express.js';
import { notFound } from '../http.js';

export function marketRoutes(q) {
  const r = Router();

  r.get('/market/overview', (_req, res) => {
    const totals = q.get(`SELECT (SELECT COUNT(*) FROM job_postings) AS postings,
                                  (SELECT COUNT(*) FROM skills) AS skills,
                                  (SELECT COUNT(*) FROM roles) AS roles,
                                  (SELECT COUNT(*) FROM job_postings WHERE posted_at >= date('now','-30 days')) AS last30,
                                  (SELECT ROUND(100.0 * SUM(remote) / COUNT(*)) FROM job_postings) AS remote_pct`);
    const topSkills = q.all(`SELECT s.slug, s.name, s.category, COUNT(*) AS postings,
                                    ROUND(100.0 * COUNT(*) / (SELECT COUNT(*) FROM job_postings), 1) AS pct
                               FROM posting_skills ps JOIN skills s ON s.id = ps.skill_id
                              GROUP BY s.id ORDER BY postings DESC LIMIT 10`);
    const monthly = q.all(`SELECT strftime('%Y-%m', posted_at) AS month, COUNT(*) AS postings
                             FROM job_postings WHERE posted_at >= date('now','start of month','-11 months')
                            GROUP BY month ORDER BY month`);
    res.json({ totals, topSkills, monthly });
  });

  r.get('/roles', (_req, res) => {
    const roles = q.all(`SELECT r.slug, r.title, r.summary, COUNT(p.id) AS postings,
                                ROUND(AVG((p.salary_min + p.salary_max) / 2.0), -2) AS avg_salary,
                                ROUND(100.0 * SUM(p.remote) / COUNT(p.id)) AS remote_pct
                           FROM roles r LEFT JOIN job_postings p ON p.role_id = r.id
                          GROUP BY r.id ORDER BY postings DESC`);
    // Top three skills per role using a window function.
    const tops = q.all(`SELECT slug, name, demand_pct FROM (
                          SELECT r.slug, s.name, d.demand_pct,
                                 ROW_NUMBER() OVER (PARTITION BY d.role_id ORDER BY d.demand_pct DESC) AS rn
                            FROM v_role_skill_demand d
                            JOIN roles r ON r.id = d.role_id JOIN skills s ON s.id = d.skill_id)
                         WHERE rn <= 3`);
    for (const role of roles) role.topSkills = tops.filter((t) => t.slug === role.slug).map(({ name, demand_pct }) => ({ name, demand_pct }));
    res.json({ roles });
  });

  r.get('/roles/:slug', (req, res) => {
    const role = q.get('SELECT id, slug, title, summary FROM roles WHERE slug = ?', req.params.slug);
    if (!role) throw notFound('That role');
    const userId = req.user?.id ?? -1;
    const skills = q.all(`SELECT s.slug, s.name, s.category, s.est_hours, d.postings, d.demand_pct,
                                 COALESCE(us.level, 0) AS level,
                                 (SELECT GROUP_CONCAT(p.slug) FROM skill_prereqs sp JOIN skills p ON p.id = sp.prereq_id WHERE sp.skill_id = s.id) AS prereqs
                            FROM v_role_skill_demand d
                            JOIN skills s ON s.id = d.skill_id
                            LEFT JOIN user_skills us ON us.skill_id = s.id AND us.user_id = ?
                           WHERE d.role_id = ? AND d.demand_pct >= 10
                           ORDER BY d.demand_pct DESC`, userId, role.id);
    const salary = q.get(`SELECT COUNT(*) AS n, MIN(salary_min) AS low, MAX(salary_max) AS high,
                                 ROUND(AVG((salary_min + salary_max) / 2.0), -2) AS avg
                            FROM job_postings WHERE role_id = ?`, role.id);
    // Median salary midpoint: SQLite has no percentile function, so order and offset.
    const median = q.get(`SELECT (salary_min + salary_max) / 2 AS mid FROM job_postings WHERE role_id = ?
                           ORDER BY mid LIMIT 1 OFFSET (SELECT COUNT(*) / 2 FROM job_postings WHERE role_id = ?)`, role.id, role.id);
    const locations = q.all(`SELECT location, COUNT(*) AS postings FROM job_postings WHERE role_id = ?
                              GROUP BY location ORDER BY postings DESC`, role.id);
    const monthly = q.all(`SELECT strftime('%Y-%m', posted_at) AS month, COUNT(*) AS postings
                             FROM job_postings WHERE role_id = ? AND posted_at >= date('now','start of month','-11 months')
                            GROUP BY month ORDER BY month`, role.id);
    const recent = q.all(`SELECT title, company, location, remote, salary_min, salary_max, posted_at
                            FROM job_postings WHERE role_id = ? ORDER BY posted_at DESC, id DESC LIMIT 6`, role.id);
    const readiness = req.user ? q.get(`SELECT ROUND(100.0 * SUM(d.demand_pct * MIN(COALESCE(us.level,0), 3) / 3.0) / SUM(d.demand_pct)) AS pct
                                          FROM v_role_skill_demand d LEFT JOIN user_skills us ON us.skill_id = d.skill_id AND us.user_id = ?
                                         WHERE d.role_id = ?`, userId, role.id).pct : null;
    res.json({ role, skills, salary: { ...salary, median: median?.mid ?? null }, locations, monthly, recent, readiness });
  });

  r.get('/skills', (_req, res) => {
    res.json({ skills: q.all('SELECT slug, name, category, est_hours, summary FROM skills ORDER BY category, name') });
  });

  // Schema explorer: reads the live catalogue so the page can never drift from the database.
  r.get('/meta/schema', (_req, res) => {
    const objects = q.all(`SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' AND type IN ('table','view','trigger') ORDER BY type, name`);
    const tables = objects.filter((o) => o.type === 'table').map((t) => ({
      name: t.name,
      rows: q.get(`SELECT COUNT(*) AS n FROM "${t.name.replace(/"/g, '')}"`).n,
      columns: q.all('SELECT name, type, "notnull" AS required, pk FROM pragma_table_info(?)', t.name),
      references: q.all('SELECT "from" AS col, "table" AS ref FROM pragma_foreign_key_list(?)', t.name),
    }));
    res.json({
      tables,
      views: objects.filter((o) => o.type === 'view').map(({ name, sql }) => ({ name, sql })),
      triggers: objects.filter((o) => o.type === 'trigger').map(({ name, sql }) => ({ name, sql })),
      indexes: q.get(`SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%'`).n,
    });
  });
  return r;
}

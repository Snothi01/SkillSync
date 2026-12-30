// Rule-based roadmap generator. Reads market demand and the user's skill levels from SQL,
// orders skills by prerequisites (topological sort), packs them into weeks by hours,
// and writes the plan back in a single transaction.

const TARGET_LEVEL = 3;       // "can build alone"
const MIN_DEMAND_PCT = 25;    // ignore skills that appear in fewer than a quarter of postings
const MAX_CORE_SKILLS = 9;

export class EngineError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

export function generateRoadmap(q, { userId, roleSlug, weeks, hoursPerWeek }) {
  const role = q.get('SELECT id, title FROM roles WHERE slug = ?', roleSlug);
  if (!role) throw new EngineError('unknown_role', 'That role does not exist.');

  // 1. What the market asks for, and where this person stands.
  const demand = q.all(
    `SELECT s.id, s.slug, s.name, s.est_hours, d.demand_pct,
            COALESCE(us.level, 0) AS level
       FROM v_role_skill_demand d
       JOIN skills s ON s.id = d.skill_id
       LEFT JOIN user_skills us ON us.skill_id = s.id AND us.user_id = ?
      WHERE d.role_id = ? AND d.demand_pct >= ?
      ORDER BY d.demand_pct DESC
      LIMIT ?`, userId, role.id, MIN_DEMAND_PCT, MAX_CORE_SKILLS);

  const gaps = new Map();
  for (const s of demand) if (s.level < TARGET_LEVEL) gaps.set(s.id, { ...s, priority: s.demand_pct });
  if (gaps.size === 0) throw new EngineError('no_gap', `You already rate yourself at working level or above for every in-demand ${role.title.toLowerCase()} skill. Raise the bar or pick another role.`);

  // 2. Pull in missing prerequisites (recursively) so the order makes sense.
  const prereqs = q.all('SELECT skill_id, prereq_id FROM skill_prereqs');
  const edges = new Map();
  for (const p of prereqs) (edges.get(p.skill_id) ?? edges.set(p.skill_id, []).get(p.skill_id)).push(p.prereq_id);
  const queue = [...gaps.keys()];
  while (queue.length) {
    const id = queue.pop();
    for (const pid of edges.get(id) ?? []) {
      if (gaps.has(pid)) { gaps.get(pid).priority = Math.max(gaps.get(pid).priority, gaps.get(id).priority); continue; }
      const s = q.get(
        `SELECT s.id, s.slug, s.name, s.est_hours, COALESCE(us.level,0) AS level
           FROM skills s LEFT JOIN user_skills us ON us.skill_id = s.id AND us.user_id = ? WHERE s.id = ?`, userId, pid);
      if (s.level >= 2) continue; // already comfortable following tutorials: skip
      gaps.set(pid, { ...s, demand_pct: 0, priority: gaps.get(id).priority + 1, foundation: true });
      queue.push(pid);
    }
  }

  // 3. Topological order (Kahn), highest priority first among the ready skills.
  const ordered = [];
  const remaining = new Set(gaps.keys());
  while (remaining.size) {
    const ready = [...remaining].filter((id) => (edges.get(id) ?? []).every((p) => !remaining.has(p)));
    if (!ready.length) throw new EngineError('cycle', 'Prerequisite cycle detected in the skill graph.');
    ready.sort((a, b) => gaps.get(b).priority - gaps.get(a).priority);
    ordered.push(gaps.get(ready[0]));
    remaining.delete(ready[0]);
  }

  // 4. Budget hours. Reserve the last week for a capstone when the plan is long enough.
  const capstoneWeeks = weeks >= 6 ? 1 : 0;
  const learnWeeks = weeks - capstoneWeeks;
  const budget = learnWeeks * hoursPerWeek;
  for (const s of ordered) s.needed = s.est_hours * (TARGET_LEVEL - s.level) / TARGET_LEVEL;
  const totalNeeded = ordered.reduce((a, s) => a + s.needed, 0);
  const scale = Math.min(1, budget / totalNeeded);
  for (const s of ordered) s.allot = Math.max(4, s.needed * scale);

  // 5-6. Turn each skill into tasks from its learning resources, split anything longer than a week,
  // and pack tasks into weeks in order. If the packing needs more weeks than we have, trim and retry.
  const resources = new Map(ordered.map((sk) => [sk.id, q.all(
    "SELECT title, url, kind, est_hours FROM learning_resources WHERE skill_id = ? ORDER BY CASE kind WHEN 'read' THEN 1 WHEN 'practice' THEN 2 ELSE 3 END", sk.id)]));
  const verb = { read: 'Read', practice: 'Practise', build: 'Build' };

  const buildTasks = (factor) => {
    const out = [];
    for (const sk of ordered) {
      const res = resources.get(sk.id);
      const base = res.reduce((a, r) => a + r.est_hours, 0) || 1;
      for (const r of res) {
        const hours = Math.max(1, Math.round(r.est_hours * sk.allot * factor / base));
        const parts = Math.ceil(hours / hoursPerWeek);
        for (let i = 0; i < parts; i++) {
          const share = Math.floor(hours / parts) + (i < hours % parts ? 1 : 0);
          out.push({ skill: sk, kind: r.kind, url: r.url, hours: share,
            title: `${verb[r.kind]}: ${r.title}${parts > 1 ? ` (part ${i + 1} of ${parts})` : ''}` });
        }
      }
    }
    return out;
  };
  const pack = (tasks) => {
    const weeksList = [[]]; let load = 0;
    for (const t of tasks) {
      if (load + t.hours > hoursPerWeek && load > 0) { weeksList.push([]); load = 0; }
      weeksList.at(-1).push(t); load += t.hours;
    }
    return weeksList;
  };
  let factor = 1;
  let weeksOut = pack(buildTasks(factor));
  while (weeksOut.length > learnWeeks && factor > 0.2) { factor *= 0.93; weeksOut = pack(buildTasks(factor)); }

  // 7. Write everything in one transaction.
  const actualWeeks = weeksOut.length + capstoneWeeks;
  const title = `${role.title} in ${actualWeeks} weeks`;
  return q.tx(() => {
    const rm = q.run('INSERT INTO roadmaps (user_id, role_id, title, weeks, hours_per_week) VALUES (?,?,?,?,?)', userId, role.id, title, actualWeeks, hoursPerWeek);
    const rid = Number(rm.lastInsertRowid);
    const insWeek = (n, t, g) => Number(q.run('INSERT INTO roadmap_weeks (roadmap_id, week_no, title, goal) VALUES (?,?,?,?)', rid, n, t, g).lastInsertRowid);
    const insTask = (wid, t) => q.run('INSERT INTO roadmap_tasks (week_id, skill_id, title, kind, url, est_hours) VALUES (?,?,?,?,?,?)', wid, t.skill?.id ?? null, t.title, t.kind, t.url ?? null, t.hours);

    const seenLabels = {};
    weeksOut.forEach((bucket, i) => {
      const names = [...new Set(bucket.map((t) => t.skill.name))];
      let label = names.length > 2 ? `${names[0]} + ${names[1]} + more` : names.join(' + ');
      const seen = (seenLabels[label] = (seenLabels[label] || 0) + 1);
      if (seen > 1) label += ` (part ${seen})`;
      const goal = `Move ${names.join(', ')} from where you are now to something you can build with alone.`;
      const wid = insWeek(i + 1, label, goal);
      bucket.forEach((t) => insTask(wid, t));
    });
    if (capstoneWeeks) {
      const topNames = ordered.slice(0, 3).map((s) => s.name).join(', ');
      const wid = insWeek(weeksOut.length + 1, 'Capstone: ship something real', `Combine ${topNames} in one project you can show an employer.`);
      const small = Math.max(1, Math.floor(hoursPerWeek / 4));
      const big = Math.max(1, hoursPerWeek - 2 * small);
      insTask(wid, { skill: null, kind: 'build', title: `Build: a small ${role.title.toLowerCase()} project using ${topNames}`, hours: big });
      insTask(wid, { skill: null, kind: 'build', title: 'Build: write a README with screenshots and a short case study', hours: small });
      insTask(wid, { skill: null, kind: 'build', title: 'Build: publish it and add it to your portfolio', hours: small });
    }
    return rid;
  })();
}

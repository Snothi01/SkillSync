import { SKILLS, ROLES, COMPANIES, LOCATIONS, LEVEL_PREFIX } from './seed-data.js';
import { hashPassword } from './auth.js';
import { generateRoadmap } from './roadmap-engine.js';

// Deterministic PRNG so every install gets the same sample market.
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export async function seedIfEmpty(q) {
  if (q.get('SELECT COUNT(*) AS n FROM roles').n > 0) return false;
  const demoPassword = await hashPassword('demo1234'); // hashing is async in the browser, so do it before the transaction
  const rand = mulberry32(2026);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];

  q.tx(() => {
    const skillId = {};
    for (const [slug, name, category, hours, summary, docs, practice, build] of SKILLS) {
      const id = Number(q.run('INSERT INTO skills (slug,name,category,est_hours,summary) VALUES (?,?,?,?,?)', slug, name, category, hours, summary).lastInsertRowid);
      skillId[slug] = id;
      const read = Math.max(1, Math.round(hours * 0.4));
      const prac = Math.max(1, Math.round(hours * 0.3));
      q.run('INSERT INTO learning_resources (skill_id,title,url,kind,est_hours) VALUES (?,?,?,?,?)', id, `${name} documentation and guides`, docs, 'read', read);
      q.run('INSERT INTO learning_resources (skill_id,title,url,kind,est_hours) VALUES (?,?,?,?,?)', id, practice, docs, 'practice', prac);
      q.run('INSERT INTO learning_resources (skill_id,title,url,kind,est_hours) VALUES (?,?,?,?,?)', id, build.replace(/^Mini project: /, ''), docs, 'build', Math.max(1, hours - read - prac));
    }
    for (const [slug, , , , , , , , prereqs] of SKILLS) for (const p of prereqs) q.run('INSERT INTO skill_prereqs (skill_id, prereq_id) VALUES (?,?)', skillId[slug], skillId[p]);

    const now = Date.now();
    for (const [slug, title, summary, weights, [lo, hi], count] of ROLES) {
      const roleId = Number(q.run('INSERT INTO roles (slug,title,summary) VALUES (?,?,?)', slug, title, summary).lastInsertRowid);
      for (let i = 0; i < count * 3; i++) {
        const [loc, remote] = pick(LOCATIONS);
        const prefix = pick(LEVEL_PREFIX);
        // Yearly salary in rand: a minimum in the lower half of the role's range, and a band of R60k to R200k above it.
        const min = Math.round(lo + rand() * (hi - lo) * 0.5) * 1000;
        const max = min + Math.round(60 + rand() * 140) * 1000;
        const daysAgo = Math.floor(Math.pow(rand(), 1.35) * 330); // more recent postings are more common
        const posted = new Date(now - daysAgo * 86400000).toISOString().slice(0, 10);
        const pid = Number(q.run(
          'INSERT INTO job_postings (role_id,title,company,location,remote,salary_min,salary_max,posted_at) VALUES (?,?,?,?,?,?,?,?)',
          roleId, `${prefix ? prefix + ' ' : ''}${title}`.trim(), pick(COMPANIES), loc, remote, min, max, posted).lastInsertRowid);
        for (const [s, p] of Object.entries(weights)) if (rand() < p) q.run('INSERT INTO posting_skills (posting_id, skill_id) VALUES (?,?)', pid, skillId[s]);
      }
    }

    // Demo account with a half-finished roadmap so a visitor sees a lived-in product.
    const { hash, salt } = demoPassword;
    const uid = Number(q.run('INSERT INTO users (email,name,password_hash,salt) VALUES (?,?,?,?)', 'demo@skillsync.dev', 'Demo Learner', hash, salt).lastInsertRowid);
    for (const [s, l] of Object.entries({ html: 3, css: 2, javascript: 2, git: 2, sql: 1 })) q.run('INSERT INTO user_skills (user_id,skill_id,level) VALUES (?,?,?)', uid, skillId[s], l);
    const rid = generateRoadmap(q, { userId: uid, roleSlug: 'frontend-developer', weeks: 12, hoursPerWeek: 8 });
    const tasks = q.all('SELECT t.id FROM roadmap_tasks t JOIN roadmap_weeks w ON w.id=t.week_id WHERE w.roadmap_id=? ORDER BY w.week_no, t.id LIMIT 7', rid);
    tasks.forEach((t, i) => {
      q.run('UPDATE roadmap_tasks SET done = 1 WHERE id = ?', t.id); // fires trg_task_done_stamp
      const day = Math.max(0, 6 - i); // spread completions over the last week for a visible streak
      q.run(`UPDATE activity_log SET created_at = datetime('now', ?) WHERE ref_id = ? AND kind = 'task_done'`, `-${Math.floor(day / 1.5)} days`, t.id);
      q.run(`UPDATE roadmap_tasks SET completed_at = datetime('now', ?) WHERE id = ?`, `-${Math.floor(day / 1.5)} days`, t.id);
    });
  })();
  return true;
}

import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { openDb, createQuery } from '../src/backend/db.js';
import { seedIfEmpty } from '../src/backend/seed.js';
import { createApp } from '../src/backend/server.js';
import { dispatch } from '../src/backend/mini-express.js';
import { HttpError } from '../src/backend/http.js';

// These are the same tests as the Node edition, pointed at the in-browser backend.
let q, app;
before(async () => {
  q = createQuery(await openDb());
  await seedIfEmpty(q);
  app = createApp(q);
});

const onError = (err, _req, res) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  if (/constraint failed/i.test(err?.message || '')) return res.status(400).json({ error: { code: 'constraint', message: 'rejected' } });
  res.status(500).json({ error: { code: 'server_error', message: String(err) } });
};

// A small client that keeps the session token, like the page does with localStorage.
function client() {
  let tokenValue = null;
  return async (path, { method = 'GET', body, headers = {} } = {}) => {
    const req = { method, path, params: {}, user: null, headers: { ...headers, ...(tokenValue && { authorization: `Bearer ${tokenValue}` }) },
      body: body === undefined ? undefined : JSON.parse(JSON.stringify(body)) };
    const out = await dispatch(app, req, onError);
    if (out.res.sessionToken !== undefined) tokenValue = out.res.sessionToken;
    return { status: out.status, body: out.body };
  };
}
let n = 0;
const signUp = async (c = client()) => {
  const r = await c('/auth/register', { method: 'POST', body: { name: 'Test User', email: `t${++n}@example.com`, password: 'password123' } });
  assert.equal(r.status, 201);
  return c;
};

test('health and public market data', async () => {
  const c = client();
  assert.equal((await c('/health')).body.ok, true);
  const roles = (await c('/roles')).body.roles;
  assert.equal(roles.length, 8);
  assert.ok(roles.every((r) => r.topSkills.length === 3));
  const role = await c('/roles/frontend-developer');
  assert.equal(role.status, 200);
  assert.ok(role.body.skills[0].demand_pct >= role.body.skills.at(-1).demand_pct, 'skills sorted by demand');
  assert.equal((await c('/roles/nope')).status, 404);
});

test('registration validates input and rejects duplicates', async () => {
  const c = client();
  const bad = await c('/auth/register', { method: 'POST', body: { name: 'A', email: 'not-an-email', password: 'x' } });
  assert.equal(bad.status, 400);
  await signUp(c);
  const again = client();
  const dup = await again('/auth/register', { method: 'POST', body: { name: 'B', email: `t${n}@example.com`, password: 'password123' } });
  assert.equal(dup.status, 409);
});

test('login rejects wrong passwords and protects private routes', async () => {
  const c = client();
  assert.equal((await c('/roadmaps')).status, 401);
  const r = await c('/auth/login', { method: 'POST', body: { email: 'demo@skillsync.dev', password: 'wrong-password' } });
  assert.equal(r.status, 401);
  const ok = await c('/auth/login', { method: 'POST', body: { email: 'demo@skillsync.dev', password: 'demo1234' } });
  assert.equal(ok.status, 200);
  assert.equal((await c('/auth/me')).body.user.email, 'demo@skillsync.dev');
});

test('skill levels are validated and saved', async () => {
  const c = await signUp();
  assert.equal((await c('/me/skills', { method: 'PUT', body: { levels: { html: 9 } } })).status, 400);
  assert.equal((await c('/me/skills', { method: 'PUT', body: { levels: { nope: 1 } } })).status, 400);
  assert.equal((await c('/me/skills', { method: 'PUT', body: { levels: { html: 3, css: 2 } } })).status, 200);
  const skills = (await c('/me/skills')).body.skills;
  assert.equal(skills.find((s) => s.slug === 'html').level, 3);
});

test('roadmap engine orders prerequisites first and fits the time budget', async () => {
  const c = await signUp();
  const made = await c('/roadmaps', { method: 'POST', body: { role: 'frontend-developer', weeks: 12, hoursPerWeek: 8 } });
  assert.equal(made.status, 201);
  const { roadmap, weeks } = (await c(`/roadmaps/${made.body.id}`)).body;
  const order = weeks.flatMap((w) => w.tasks).map((t) => t.skill_slug).filter(Boolean);
  const first = (slug) => order.indexOf(slug);
  assert.ok(first('html') < first('css'), 'html before css');
  assert.ok(first('javascript') < first('react'), 'javascript before react');
  assert.ok(first('javascript') < first('typescript'), 'javascript before typescript');
  assert.equal(weeks.at(-1).title.startsWith('Capstone'), true);
  assert.ok(roadmap.hours_total <= 12 * 8, 'plan fits the hours available');
});

test('skills you already have are left out of the plan', async () => {
  const c = await signUp();
  await c('/me/skills', { method: 'PUT', body: { levels: { html: 4, css: 4, javascript: 3 } } });
  const { body } = await c('/roadmaps', { method: 'POST', body: { role: 'frontend-developer', weeks: 12, hoursPerWeek: 8 } });
  const { weeks } = (await c(`/roadmaps/${body.id}`)).body;
  const slugs = new Set(weeks.flatMap((w) => w.tasks).map((t) => t.skill_slug));
  assert.ok(!slugs.has('html') && !slugs.has('css') && !slugs.has('javascript'));
  assert.ok(slugs.has('react'));
});

test('a person who already meets every requirement gets a helpful 422', async () => {
  const c = await signUp();
  const all = (await c('/me/skills')).body.skills;
  await c('/me/skills', { method: 'PUT', body: { levels: Object.fromEntries(all.map((s) => [s.slug, 4])) } });
  const r = await c('/roadmaps', { method: 'POST', body: { role: 'qa-engineer', weeks: 8, hoursPerWeek: 6 } });
  assert.equal(r.status, 422);
  assert.equal(r.body.error.code, 'no_gap');
});

test('roadmap input is validated', async () => {
  const c = await signUp();
  assert.equal((await c('/roadmaps', { method: 'POST', body: { role: 'frontend-developer', weeks: 2 } })).status, 400);
  assert.equal((await c('/roadmaps', { method: 'POST', body: { role: 'frontend-developer', hoursPerWeek: 99 } })).status, 400);
  assert.equal((await c('/roadmaps', { method: 'POST', body: { role: 'ghost' } })).status, 404);
});

test('finishing a task fires the database trigger and updates progress', async () => {
  const c = await signUp();
  const { body } = await c('/roadmaps', { method: 'POST', body: { role: 'backend-developer', weeks: 10, hoursPerWeek: 8 } });
  const { weeks } = (await c(`/roadmaps/${body.id}`)).body;
  const task = weeks[0].tasks[0];
  const done = await c(`/tasks/${task.id}`, { method: 'PATCH', body: { done: true } });
  assert.equal(done.status, 200);
  assert.ok(done.body.task.completed_at, 'trigger stamped completed_at');
  assert.equal(done.body.roadmap.tasks_done, 1);
  assert.equal(q.get(`SELECT COUNT(*) AS n FROM activity_log WHERE kind = 'task_done' AND ref_id = ?`, task.id).n, 1);
  const undone = await c(`/tasks/${task.id}`, { method: 'PATCH', body: { done: false } });
  assert.equal(undone.body.task.completed_at, null);
  assert.equal((await c(`/tasks/${task.id}`, { method: 'PATCH', body: { done: 'yes' } })).status, 400);
});

test('people cannot read or change each other\'s roadmaps', async () => {
  const a = await signUp();
  const { body } = await a('/roadmaps', { method: 'POST', body: { role: 'qa-engineer', weeks: 8, hoursPerWeek: 6 } });
  const { weeks } = (await a(`/roadmaps/${body.id}`)).body;
  const b = await signUp();
  assert.equal((await b(`/roadmaps/${body.id}`)).status, 404);
  assert.equal((await b(`/tasks/${weeks[0].tasks[0].id}`, { method: 'PATCH', body: { done: true } })).status, 404);
  assert.equal((await b(`/roadmaps/${body.id}`, { method: 'DELETE' })).status, 404);
});

test('dashboard reports the streak computed in SQL', async () => {
  const c = client();
  await c('/auth/login', { method: 'POST', body: { email: 'demo@skillsync.dev', password: 'demo1234' } });
  const d = (await c('/me/dashboard')).body;
  assert.ok(d.streak >= 1);
  assert.equal(d.activity.length, 14);
  assert.ok(d.readiness[0].pct >= d.readiness.at(-1).pct);
});

test('database constraints reject bad rows even without the API', () => {
  assert.throws(() => q.run('INSERT INTO user_skills (user_id, skill_id, level) VALUES (1, 1, 9)'), /CHECK/);
  assert.throws(() => q.run('INSERT INTO posting_skills (posting_id, skill_id) VALUES (999999, 1)'), /FOREIGN KEY/);
});

test('debug header is only an API contract: queries are recorded by the page server', async () => {
  const { queryLog } = await import('../src/backend/db.js');
  queryLog.current = [];
  const c = client();
  await c('/market/overview');
  assert.ok(queryLog.current.length >= 3);
  assert.match(queryLog.current[0].sql, /SELECT/);
  queryLog.current = null;
});

test('the database can be saved and reopened with all data', async () => {
  const bytes = q.exportBytes();
  assert.ok(bytes.length > 50_000);
  const again = createQuery(await openDb(bytes));
  assert.equal(again.get('SELECT COUNT(*) AS n FROM roles').n, 8);
  assert.equal(again.get("SELECT COUNT(*) AS n FROM users WHERE email = 'demo@skillsync.dev'").n, 1);
  // The original keeps working after an export (prepared statements are rebuilt).
  assert.equal(q.get('SELECT COUNT(*) AS n FROM roles').n, 8);
});

test('transactions roll back completely', () => {
  const before = q.get('SELECT COUNT(*) AS n FROM skills').n;
  assert.throws(() => q.tx(() => {
    q.run("INSERT INTO skills (slug,name,category,est_hours,summary) VALUES ('tmp','Tmp','language',1,'x')");
    q.tx(() => { throw new Error('boom'); })();
  })(), /boom/);
  assert.equal(q.get('SELECT COUNT(*) AS n FROM skills').n, before);
});

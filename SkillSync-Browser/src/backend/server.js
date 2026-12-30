// The "server" of the browser edition. It is the same design as the Node edition:
// middleware -> routes -> SQL, but it runs inside the page and answers api() calls directly.
import { openDb, createQuery, queryLog } from './db.js';
import { seedIfEmpty } from './seed.js';
import { authenticate } from './auth.js';
import { HttpError } from './http.js';
import { Router, dispatch } from './mini-express.js';
import { authRoutes } from './routes/auth.js';
import { marketRoutes } from './routes/market.js';
import { meRoutes } from './routes/me.js';
import { roadmapRoutes, taskRoutes } from './routes/roadmaps.js';
import { loadDatabaseBytes, saveDatabaseBytes, clearDatabaseBytes, token } from './storage.js';

export function createApp(q) {
  const api = Router();
  api.use(authenticate(q));
  api.get('/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));
  api.use('/auth', authRoutes(q));
  api.use('/me', meRoutes(q));
  api.use('/roadmaps', roadmapRoutes(q));
  api.use('/tasks', taskRoutes(q));
  api.use(marketRoutes(q));
  api.use((_req, _res, next) => next(new HttpError(404, 'not_found', 'There is no such endpoint.')));
  return api;
}

function errorResponse(err, _req, res) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  if (/constraint failed/i.test(err?.message || '')) return res.status(400).json({ error: { code: 'constraint', message: 'The database rejected that change.' } });
  console.error(err);
  res.status(500).json({ error: { code: 'server_error', message: 'Something went wrong. Try again in a moment.' } });
}

let ready = null;
let q = null;
let app = null;
let persist = true;

async function boot() {
  const saved = persist ? await loadDatabaseBytes() : null;
  q = createQuery(await openDb(saved));
  const seeded = await seedIfEmpty(q);
  app = createApp(q);
  if (seeded) await save();
}

async function save() {
  if (!persist) return;
  await saveDatabaseBytes(q.exportBytes());
}

let saveTimer = null;
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => queue.then(save), 250); // run after the current request, never during one
}

// Requests run one at a time, like a single-threaded server, so the SQL log never mixes two requests.
let queue = Promise.resolve();

export function handle(method, path, { body, headers = {} } = {}) {
  const run = async () => {
    await (ready ??= boot());
    const log = [];
    queryLog.current = log;
    const started = performance.now();
    const t = token.get();
    const req = {
      method, path, params: {}, user: null,
      headers: { ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])), ...(t && { authorization: `Bearer ${t}` }) },
      body: body === undefined ? undefined : JSON.parse(JSON.stringify(body)), // like a network hop: a copy, not the same object
    };
    try {
      const out = await dispatch(app, req, errorResponse);
      if (out.res.sessionToken !== undefined) token.set(out.res.sessionToken);
      let data = out.body;
      if (req.headers['x-debug'] === '1' && data && typeof data === 'object') data = { ...data, _debug: { ms: +(performance.now() - started).toFixed(1), sql: log } };
      if (method !== 'GET') scheduleSave();
      return { status: out.status, ok: out.status < 400, body: JSON.parse(JSON.stringify(data)) };
    } finally { queryLog.current = null; }
  };
  const result = queue.then(run);
  queue = result.catch(() => {});
  return result;
}

// Wipe the saved database and start again from the sample data (the page reloads afterwards).
export async function resetEverything() {
  await queue;
  clearTimeout(saveTimer);
  saveTimer = null;
  q = null; // so the tab-closing save cannot write the old data back
  persist = false;
  await clearDatabaseBytes();
  token.set(null);
}

// Make sure a pending save is written when the tab is closed or hidden.
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => { if (q && saveTimer) { clearTimeout(saveTimer); save(); } });
}

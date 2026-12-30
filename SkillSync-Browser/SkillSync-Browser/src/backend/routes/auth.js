import { Router } from '../mini-express.js';
import { hashPassword, verifyPassword, startSession, endSession, rateLimit, requireAuth } from '../auth.js';
import { HttpError, bad } from '../http.js';

export function authRoutes(q) {
  const r = Router();
  const limiter = rateLimit({ max: 15, windowMs: 60_000 });

  r.post('/register', limiter, async (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    if (!name || name.length > 60) throw bad('Enter your name (up to 60 characters).');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw bad('Enter a valid email address.');
    if (password.length < 8) throw bad('Use a password with at least 8 characters.');
    if (q.get('SELECT 1 AS x FROM users WHERE email = ?', email)) throw new HttpError(409, 'email_taken', 'An account with that email already exists. Try signing in.');
    const { hash, salt } = await hashPassword(password);
    const id = Number(q.run('INSERT INTO users (email, name, password_hash, salt) VALUES (?,?,?,?)', email, name, hash, salt).lastInsertRowid);
    await startSession(q, res, id);
    res.status(201).json({ user: { id, name, email } });
  });

  r.post('/login', limiter, async (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const row = q.get('SELECT id, name, email, password_hash, salt FROM users WHERE email = ?', email);
    if (!row || !(await verifyPassword(password, row.salt, row.password_hash))) throw new HttpError(401, 'bad_credentials', 'That email and password do not match.');
    await startSession(q, res, row.id);
    res.json({ user: { id: row.id, name: row.name, email: row.email } });
  });

  r.post('/logout', async (req, res) => { await endSession(q, req, res); res.json({ ok: true }); });
  r.get('/me', (req, res) => res.json({ user: req.user ?? null }));
  r.delete('/account', requireAuth, async (req, res) => { q.run('DELETE FROM users WHERE id = ?', req.user.id); await endSession(q, req, res); res.json({ ok: true }); });
  return r;
}

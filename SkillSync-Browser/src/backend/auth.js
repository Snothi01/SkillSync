// Passwords and sessions for the browser edition. Same design as the Node edition
// (salted hash, random token stored only as a hash) using the browser's built-in WebCrypto.

const SESSION_DAYS = 14;
const ITERATIONS = 120_000;
const enc = new TextEncoder();
const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (hex) => new Uint8Array(hex.match(/../g).map((h) => parseInt(h, 16)));
const randomHex = (n) => toHex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async (s) => toHex(await crypto.subtle.digest('SHA-256', enc.encode(s)));

async function derive(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations: ITERATIONS }, key, 512));
}

export async function hashPassword(password, salt = randomHex(16)) {
  return { hash: toHex(await derive(password, salt)), salt };
}

export async function verifyPassword(password, salt, expectedHex) {
  const actual = await derive(password, salt);
  const expected = fromHex(expectedHex);
  let diff = actual.length ^ expected.length;
  for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ (expected[i] ?? 0); // compare every byte, no early exit
  return diff === 0;
}

const readToken = (req) => (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || null;

export async function startSession(q, res, userId) {
  const token = randomHex(32); // only the hash is stored
  q.run(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?,?, datetime('now', ?))`, await sha(token), userId, `+${SESSION_DAYS} days`);
  res.sessionToken = token; // the page keeps it in localStorage (a real server would send a cookie)
}

export async function endSession(q, req, res) {
  const token = readToken(req);
  if (token) q.run('DELETE FROM sessions WHERE token_hash = ?', await sha(token));
  res.sessionToken = null;
}

export function authenticate(q) {
  return async (req, _res, next) => {
    const token = readToken(req);
    if (token) {
      req.user = q.get(
        `SELECT u.id, u.email, u.name FROM sessions s JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = ? AND s.expires_at > datetime('now')`, await sha(token)) || null;
    }
    next();
  };
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: { code: 'unauthenticated', message: 'Sign in to continue.' } });
  next();
}

// Slows down password guessing: at most `max` attempts per window.
export function rateLimit({ max, windowMs }) {
  let entry = null;
  return (_req, res, next) => {
    const now = Date.now();
    if (!entry || now > entry.reset) { entry = { count: 1, reset: now + windowMs }; return next(); }
    if (++entry.count > max) return res.status(429).json({ error: { code: 'rate_limited', message: 'Too many attempts. Wait a minute and try again.' } });
    next();
  };
}

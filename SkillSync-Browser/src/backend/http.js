export class HttpError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
export const bad = (message, code = 'invalid_input') => new HttpError(400, code, message);
export const notFound = (what = 'That') => new HttpError(404, 'not_found', `${what} was not found.`);

export function intInRange(value, min, max, label) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw bad(`${label} must be a whole number from ${min} to ${max}.`);
  return n;
}

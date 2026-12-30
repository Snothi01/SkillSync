import { store } from './store.js';
import { handle } from '../backend/server.js';

export class ApiError extends Error {
  constructor(message, code, status) { super(message); this.code = code; this.status = status; }
}

// Same contract as the Node edition (path, method, JSON body, errors with codes),
// but the request goes to the in-page server instead of over the network.
export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (store.debug) headers['X-Debug'] = '1';
  let res;
  try {
    res = await handle(method, path, { body, headers });
  } catch (err) {
    console.error(err);
    throw new ApiError('The in-browser database could not start. Try a recent Chrome, Edge or Firefox, and reload the page.', 'boot', 0);
  }
  const data = res.body ?? {};
  if (data?._debug) store.setLastQuery({ method, path, status: res.status, ...data._debug });
  if (!res.ok) {
    const e = data?.error ?? {};
    if (res.status === 401 && store.user) store.setUser(null); // session expired
    throw new ApiError(e.message || 'Something went wrong. Try again.', e.code || 'error', res.status);
  }
  return data;
}

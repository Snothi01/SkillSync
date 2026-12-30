// Minimal shared state with subscriptions. Persists only harmless UI preferences.
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode: ignore */ } };

const listeners = new Set();
export const store = {
  user: null,
  debug: read('ss-debug') === '1',
  lastQuery: null,
  theme: read('ss-theme'), // 'light' | 'dark' | null (follow system)
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  emit(what) { listeners.forEach((fn) => fn(what)); },
  setUser(u) { this.user = u; this.emit('user'); },
  setDebug(on) { this.debug = on; write('ss-debug', on ? '1' : '0'); if (!on) this.lastQuery = null; this.emit('debug'); },
  setLastQuery(q) { this.lastQuery = q; this.emit('query'); },
  toggleTheme() {
    const dark = document.documentElement.dataset.theme === 'dark' || (!this.theme && matchMedia('(prefers-color-scheme: dark)').matches);
    this.theme = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = this.theme;
    write('ss-theme', this.theme);
    this.emit('theme');
  },
};

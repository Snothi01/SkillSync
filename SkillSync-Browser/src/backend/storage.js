// Browser storage helpers. Everything is wrapped in try/catch: private windows or blocked
// site data can make storage throw, and the app should still work (it just forgets on reload).
const DB_NAME = 'skillsync', STORE = 'files', KEY = 'database';

const idb = () => new Promise((resolve, reject) => {
  const req = indexedDB.open(DB_NAME, 1);
  req.onupgradeneeded = () => req.result.createObjectStore(STORE);
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

export async function loadDatabaseBytes() {
  try {
    const db = await idb();
    return await new Promise((resolve) => {
      const r = db.transaction(STORE).objectStore(STORE).get(KEY);
      r.onsuccess = () => resolve(r.result ? new Uint8Array(r.result) : null);
      r.onerror = () => resolve(null);
    });
  } catch { return null; }
}

export async function saveDatabaseBytes(bytes) {
  try {
    const db = await idb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(bytes, KEY);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch { return false; }
}

export async function clearDatabaseBytes() {
  try {
    const db = await idb();
    await new Promise((resolve) => { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).delete(KEY); tx.oncomplete = resolve; tx.onerror = resolve; });
  } catch { /* nothing to clear */ }
}

export const token = {
  get() { try { return localStorage.getItem('ss_session'); } catch { return null; } },
  set(v) { try { v ? localStorage.setItem('ss_session', v) : localStorage.removeItem('ss_session'); } catch { /* ignore */ } },
};

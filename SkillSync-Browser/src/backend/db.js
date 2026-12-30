import initSqlJs from 'sql.js/dist/sql-wasm-inline.js'; // SQLite compiled to WebAssembly and embedded as text, so no download or server is needed
import schema from './schema.js';

// Every request records the SQL it ran, so the "Show SQL" panel can display it.
export const queryLog = { current: null };

export async function openDb(bytes) {
  const SQL = await initSqlJs();
  const db = bytes ? new SQL.Database(bytes) : new SQL.Database();
  db.run('PRAGMA foreign_keys = ON');
  db.exec(schema);
  return db;
}

// Thin wrapper with the same shape the server edition uses: all / get / run / tx.
export function createQuery(db) {
  let cache = new Map();
  let depth = 0;
  const stmt = (sql) => {
    let s = cache.get(sql);
    if (!s) cache.set(sql, (s = db.prepare(sql)));
    return s;
  };
  const record = (sql, started, rows) => {
    if (queryLog.current) queryLog.current.push({ sql: sql.replace(/\s+/g, ' ').trim(), ms: +(performance.now() - started).toFixed(2), rows });
  };
  const rowsOf = (s, params) => {
    const rows = [];
    try {
      s.bind(params);
      while (s.step()) rows.push(s.getAsObject());
    } finally { s.reset(); }
    return rows;
  };
  const lastId = () => db.exec('SELECT last_insert_rowid()')[0].values[0][0];
  return {
    db,
    all(sql, ...params) {
      const t = performance.now();
      const rows = rowsOf(stmt(sql), params);
      record(sql, t, rows.length);
      return rows;
    },
    get(sql, ...params) {
      const t = performance.now();
      const row = rowsOf(stmt(sql), params)[0];
      record(sql, t, row ? 1 : 0);
      return row;
    },
    run(sql, ...params) {
      const t = performance.now();
      const s = stmt(sql);
      try { s.run(params); } finally { s.reset(); }
      const info = { changes: db.getRowsModified(), lastInsertRowid: lastId() };
      record(sql, t, info.changes);
      return info;
    },
    // A transaction: all or nothing. Nested calls become savepoints.
    tx: (fn) => (...args) => {
      const nested = depth > 0;
      const name = `sp${depth}`;
      db.run(nested ? `SAVEPOINT ${name}` : 'BEGIN');
      depth++;
      try {
        const out = fn(...args);
        depth--;
        db.run(nested ? `RELEASE ${name}` : 'COMMIT');
        return out;
      } catch (e) {
        depth--;
        db.run(nested ? `ROLLBACK TO ${name}` : 'ROLLBACK');
        if (nested) db.run(`RELEASE ${name}`);
        throw e;
      }
    },
    // Copy of the whole database file. sql.js frees prepared statements when exporting, so forget them.
    exportBytes() { cache = new Map(); return db.export(); },
  };
}

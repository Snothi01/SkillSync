import { h } from '../dom.js';
import { api } from '../api.js';
import { store } from '../store.js';

const DECISIONS = [
  ['Parameterised queries only', 'Every value reaches SQLite as a bound parameter, never glued into the SQL string, so injection has nowhere to land.'],
  ['Views hold reporting logic', 'Demand percentages and progress totals are defined once in SQL views and read by several endpoints.'],
  ['Triggers keep derived data honest', 'Ticking a task stamps the time, touches the roadmap and writes to the activity log inside the database, whatever client made the change.'],
  ['Window functions and CTEs', 'Top skills per role use ROW_NUMBER over a partition. The learning streak finds runs of consecutive days with a gaps-and-islands CTE.'],
  ['Transactions around multi-step writes', 'Generating a roadmap inserts a roadmap, its weeks and its tasks together, or not at all.'],
  ['Passwords and sessions', 'Passwords are salted and hashed with PBKDF2 (WebCrypto). Session tokens are random and stored only as SHA-256 hashes. In this browser edition the token lives in localStorage; the Node edition sends it in an HttpOnly cookie.'],
  ['Constraints at the edge of the data', 'CHECK constraints, foreign keys and unique indexes reject bad data even if the API validation is bypassed.'],
];

export async function underTheHood() {
  const meta = await api('/meta/schema');
  const rowsTotal = meta.tables.reduce((a, t) => a + t.rows, 0);
  return h('div', { class: 'page' },
    h('div', { class: 'page-head' }, h('h1', {}, 'Under the hood'),
      h('p', {}, 'SkillSync is a small full stack app: a vanilla JavaScript front end, an API layer and a SQLite database designed from scratch. In this edition all three run inside your browser, and the database is saved in this browser only. This page reads the live database catalogue, so it is always accurate.')),
    h('div', { class: 'flow' },
      ...[['Screens', 'Plain JavaScript, no framework. Renders with safe DOM helpers.'], ['API layer', 'Express-style routes and middleware: validates input, checks the session and returns JSON with clear errors.'],
        ['SQL layer', 'Prepared statements through sql.js, with each request\'s queries recorded.'], ['SQLite database (sql.js)', `${meta.tables.length} tables, ${meta.views.length} views, ${meta.triggers.length} triggers, ${meta.indexes} indexes, ${rowsTotal.toLocaleString()} rows.`]]
        .map(([b, t]) => h('div', {}, h('b', {}, b), h('span', {}, t)))),
    h('section', { class: 'block' },
      h('header', {}, h('h2', {}, 'Watch the SQL as you use the app')),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', 'aria-pressed': store.debug, onclick: (e) => { store.setDebug(!store.debug); e.currentTarget.textContent = store.debug ? 'Hide the SQL inspector' : 'Show the SQL inspector'; } }, store.debug ? 'Hide the SQL inspector' : 'Show the SQL inspector'),
        h('span', { class: 'muted' }, 'Then open Explore or tick a task. Each request lists the exact queries it ran and how long they took.'))),
    h('section', { class: 'block' },
      h('header', {}, h('h2', {}, 'Tables'), h('span', { class: 'muted small' }, 'Bold keys are primary keys. Teal names point to another table.')),
      h('div', { class: 'tables' }, ...meta.tables.map((t) => {
        const refs = new Map(t.references.map((r) => [r.col, r.ref]));
        return h('div', { class: 'tbl' },
          h('header', {}, t.name, h('span', {}, `${t.rows.toLocaleString()} rows`)),
          h('ul', {}, ...t.columns.map((c) => h('li', { class: (c.pk ? 'pk ' : '') + (refs.has(c.name) ? 'fk' : '') },
            c.pk ? h('b', {}, c.name) : h('span', {}, c.name),
            refs.has(c.name) ? h('em', {}, `to ${refs.get(c.name)}`) : h('i', {}, (c.type || '').toLowerCase())))));
      }))),
    h('section', { class: 'block' },
      h('header', {}, h('h2', {}, 'Views and triggers')),
      h('div', { class: 'stack' }, ...[...meta.views.map((v) => ['View', v]), ...meta.triggers.map((t) => ['Trigger', t])].map(([kind, o]) =>
        h('details', { class: 'snip' }, h('summary', {}, `${kind}: ${o.name}`), h('pre', { class: 'code' }, h('code', {}, o.sql)))))),
    h('section', { class: 'block' },
      h('header', {}, h('h2', {}, 'Decisions worth noting')),
      h('dl', { class: 'stack', style: { margin: 0 } }, ...DECISIONS.map(([k, v]) => h('div', {}, h('dt', { style: { fontWeight: 600 } }, k), h('dd', { class: 'muted', style: { margin: '.1rem 0 0', maxWidth: '46rem' } }, v))))));
}

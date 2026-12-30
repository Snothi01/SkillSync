import { h, money, plural } from '../dom.js';
import { api } from '../api.js';
import { store } from '../store.js';
import { demandBars, monthColumns } from '../charts.js';
import { openCreateDialog } from './roadmaps.js';

export async function explore() {
  const [{ roles }, overview] = await Promise.all([api('/roles'), api('/market/overview')]);
  const t = overview.totals;
  return h('div', { class: 'page' },
    h('div', { class: 'page-head' }, h('h1', {}, 'Explore roles'),
      h('p', {}, `We analysed ${t.postings.toLocaleString()} sample job postings across ${t.roles} roles. Pick a role to see the skills it asks for, what it pays and where it is hiring.`)),
    h('div', { class: 'grid-2' },
      h('section', { class: 'block' }, h('header', {}, h('h2', {}, 'Skills in most postings')),
        demandBars(overview.topSkills.map((x) => ({ ...x, demand_pct: x.pct })), { limit: 8 })),
      h('section', { class: 'block' }, h('header', {}, h('h2', {}, 'Postings per month'), h('span', { class: 'muted small' }, `${t.last30} in the last 30 days`)),
        monthColumns(overview.monthly))),
    h('section', { class: 'block' },
      h('header', {}, h('h2', {}, 'All roles')),
      h('ul', { class: 'role-list' }, ...roles.map((r) => h('li', {}, h('a', { href: `#/explore/${r.slug}` },
        h('div', {}, h('h3', {}, r.title), h('p', { class: 'muted' }, r.summary)),
        h('div', { class: 'skills' }, ...r.topSkills.map((s) => h('span', { class: 'pill' }, s.name))),
        h('div', { class: 'nums' }, h('b', {}, `${money(r.avg_salary)} a year`), h('span', { class: 'muted small' }, `${plural(r.postings, 'posting')}, ${r.remote_pct}% remote`))))))),
    h('p', { class: 'muted small' }, 'The dataset is generated sample data that behaves like a job market, so numbers are illustrative. Salaries are yearly, in South African rand (ZAR).'));
}

export async function roleDetail({ params, navigate }) {
  const d = await api('/roles/' + params[0]);
  const { role, skills, salary, locations, monthly, recent } = d;
  const maxLoc = Math.max(...locations.map((l) => l.postings));
  const gaps = skills.filter((x) => x.demand_pct >= 25 && x.level < 3).length;

  return h('div', { class: 'page' },
    h('header', { class: 'row between' },
      h('div', { class: 'page-head' },
        h('a', { class: 'small', href: '#/explore' }, 'All roles'),
        h('h1', {}, role.title), h('p', {}, role.summary)),
      h('button', { class: 'btn primary', onclick: () => openCreateDialog({ role: role.slug, navigate }) }, store.user ? 'Build a roadmap for this role' : 'Sign in to build a roadmap')),
    h('div', { class: 'stats' },
      ...[[money(salary.median), 'median yearly salary'], [`${money(salary.low)} to ${money(salary.high)}`, 'full range'], [salary.n.toLocaleString(), 'postings analysed'],
        d.readiness != null ? [`${d.readiness}%`, `your readiness, ${gaps} skills to build`] : ['Sign in', 'to see your readiness']]
        .map(([b, t]) => h('div', { class: 'stat' }, h('b', { style: b.length > 9 ? { fontSize: '1.35rem', paddingBlock: '.35rem' } : null }, b), h('span', {}, t)))),
    h('div', { class: 'grid-2' },
      h('section', { class: 'block' },
        h('header', {}, h('h2', {}, 'Skills employers ask for'), h('span', { class: 'muted small' }, store.user ? 'Squares show your level' : 'Share of postings')),
        demandBars(skills, { showLevel: !!store.user, limit: 12 })),
      h('div', { class: 'stack', style: { gap: '2rem' } },
        h('section', { class: 'block' }, h('header', {}, h('h2', {}, 'Hiring over the last year')), monthColumns(monthly)),
        h('section', { class: 'block' }, h('header', {}, h('h2', {}, 'Where it is hiring')),
          h('ul', { class: 'bars' }, ...locations.map((l) => h('li', { class: 'bar-row' },
            h('div', { class: 'name' }, h('span', {}, l.location)),
            h('div', { class: 'track' }, h('div', { class: 'fill', style: { '--w': `${(l.postings / maxLoc) * 100}%` } })),
            h('div', { class: 'pct num' }, String(l.postings)))))))),
    h('section', { class: 'block' }, h('header', {}, h('h2', {}, 'Recent postings')),
      h('ul', { class: 'postings' }, ...recent.map((p) => h('li', {},
        h('div', {}, h('b', {}, p.title), h('div', { class: 'muted small' }, `${p.company}, ${p.remote ? 'Remote' : p.location}`)),
        h('div', { class: 'sal' }, `${money(p.salary_min)} to ${money(p.salary_max)} a year`, h('div', { class: 'muted small', style: { fontWeight: 400 } }, p.posted_at)))))));
}

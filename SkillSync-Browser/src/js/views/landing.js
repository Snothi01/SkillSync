import { h, money } from '../dom.js';
import { api } from '../api.js';
import { demandBars, learningOrder, stationLine } from '../charts.js';
import { toast } from '../ui.js';
import { loginAsDemo } from './auth.js';

export async function landing({ navigate }) {
  const { roles } = await api('/roles');
  let active = roles.find((r) => r.slug === 'frontend-developer') ?? roles[0];
  const cache = new Map();
  const preview = h('div', { class: 'preview' });
  const route = h('div', { class: 'stack' });

  async function load(slug) {
    if (!cache.has(slug)) cache.set(slug, await api('/roles/' + slug));
    return cache.get(slug);
  }

  async function draw() {
    const data = await load(active.slug);
    const top = data.skills.slice(0, 7);
    preview.replaceChildren(
      h('div', { class: 'stack' },
        h('h2', {}, `What ${active.title.toLowerCase()} postings ask for`),
        demandBars(top)),
      h('div', { class: 'stack' },
        h('p', {}, active.summary),
        h('dl', { class: 'stack small', style: { margin: 0 } },
          ...[['Postings analysed', data.salary.n], ['Median yearly salary', money(data.salary.median)], ['Remote roles', `${active.remote_pct}%`]].map(([k, v]) =>
            h('div', { class: 'row between', style: { borderBottom: '1px solid var(--rule)', paddingBottom: '.4rem' } }, h('dt', { class: 'muted' }, k), h('dd', { style: { margin: 0, fontWeight: 600 } }, String(v))))),
        h('a', { class: 'btn', href: `#/explore/${active.slug}` }, 'See the full breakdown')));
    const order = learningOrder(data.skills.filter((x) => x.demand_pct >= 45)).slice(0, 6);
    route.replaceChildren(
      h('p', { class: 'muted small' }, 'Prerequisites come first, then the skills in highest demand. Every stop is a skill employers ask for.'),
      stationLine(order.map((x) => x.name)));
  }

  const chooser = h('div', { class: 'chooser', role: 'group', 'aria-label': 'Choose a role to preview' },
    ...roles.map((r) => h('button', { class: 'chip-btn', 'aria-pressed': r.slug === active.slug, onclick: async (e) => {
      active = r;
      chooser.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      await draw();
    } }, r.title)));

  await draw();
  return h('div', { class: 'page' },
    h('section', { class: 'hero' },
      h('h1', {}, 'Know what employers ask for, then follow a plan to get there.'),
      h('p', { class: 'lede' }, 'SkillSync reads a market of job postings, shows which skills each role needs, and turns the gap between you and the job into a week-by-week plan you can tick off.'),
      h('div', { class: 'actions' },
        h('button', { class: 'btn primary', onclick: () => loginAsDemo(navigate).catch((e) => toast(e.message, 'err')) }, 'Try the demo account'),
        h('a', { class: 'btn', href: '#/signin' }, 'Create an account'))),
    h('section', { class: 'block' },
      h('header', {}, h('h2', {}, 'Pick a role and see the route')),
      chooser, route, preview));
}

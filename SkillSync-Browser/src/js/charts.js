import { h, monthLabel, LEVELS } from './dom.js';

export function pips(level) {
  return h('span', { class: 'pips', role: 'img', 'aria-label': `Your level: ${LEVELS[level]}` },
    ...[1, 2, 3, 4].map((n) => h('i', { class: n <= level ? 'on' : '' })));
}

// Horizontal bars: how many postings ask for each skill. Optionally shows the viewer's own level.
export function demandBars(skills, { showLevel = false, limit = 10 } = {}) {
  return h('ul', { class: 'bars animate' },
    ...skills.slice(0, limit).map((sk, i) =>
      h('li', { class: 'bar-row', style: { '--i': i } },
        h('div', { class: 'name' }, h('span', { class: `dot cat-${sk.category}` }), h('span', { title: sk.name }, sk.name), showLevel ? pips(sk.level) : null),
        h('div', { class: `track cat-${sk.category}`, role: 'img', 'aria-label': `${sk.name}: asked for in ${sk.demand_pct}% of postings` },
          h('div', { class: 'fill', style: { '--w': `${sk.demand_pct}%` } })),
        h('div', { class: 'pct num' }, `${Math.round(sk.demand_pct)}%`))));
}

// Order skills so prerequisites come first (Kahn's algorithm), strongest demand first among ties.
export function learningOrder(skills) {
  const bySlug = new Map(skills.map((x) => [x.slug, x]));
  const deps = (x) => (x.prereqs ? x.prereqs.split(',').filter((p) => bySlug.has(p)) : []);
  const done = new Set(); const out = [];
  const pool = [...skills].sort((a, b) => b.demand_pct - a.demand_pct);
  while (out.length < skills.length) {
    const next = pool.find((x) => !done.has(x.slug) && deps(x).every((d) => done.has(d)));
    if (!next) break;
    done.add(next.slug); out.push(next);
  }
  return out;
}

// Horizontal line with stations. Used to preview a route before you sign up.
export function stationLine(names, { start = 'You are here', end = 'Job ready' } = {}) {
  const items = [
    h('li', { class: 'start', style: { '--i': 0 } }, start),
    ...names.map((n, i) => h('li', { style: { '--i': i + 1 } }, n)),
    h('li', { class: 'end', style: { '--i': names.length + 1 } }, end),
  ];
  return h('ol', { class: 'hline animate', 'aria-label': 'Suggested learning order' }, ...items);
}

export function monthColumns(monthly) {
  const max = Math.max(1, ...monthly.map((m) => m.postings));
  return h('div', { class: 'cols', role: 'img', 'aria-label': `Postings per month, from ${monthly[0]?.month} to ${monthly.at(-1)?.month}` },
    ...monthly.map((m) => h('div', { class: 'c', title: `${m.month}: ${m.postings} postings` },
      h('i', { style: { '--h': `${(m.postings / max) * 100}%` } }), h('span', {}, monthLabel(m.month)))));
}

export function activitySpark(days) {
  const max = Math.max(1, ...days.map((d) => d.n));
  return h('div', { class: 'spark', role: 'img', 'aria-label': `Tasks finished in the last 14 days: ${days.reduce((a, d) => a + d.n, 0)}` },
    ...days.map((d) => h('i', { class: d.n ? 'on' : '', title: `${d.day}: ${d.n}`, style: { '--h': `${Math.max(8, (d.n / max) * 100)}%` } })));
}

export function progressBar(pct, label) {
  return h('div', { class: 'progress', role: 'progressbar', 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': label }, h('i', { style: { '--p': `${pct}%` } }));
}

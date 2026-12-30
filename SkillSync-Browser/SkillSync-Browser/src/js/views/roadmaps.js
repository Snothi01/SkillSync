import { h, icon, plural } from '../dom.js';
import { api } from '../api.js';
import { store } from '../store.js';
import { progressBar } from '../charts.js';
import { emptyState, toast, rerender } from '../ui.js';
import { taskItem } from './task.js';

// ---------- Create dialog ----------
export async function openCreateDialog({ role, navigate }) {
  if (!store.user) { navigate('/signin?next=' + encodeURIComponent(location.hash.slice(1))); return; }
  const { roles } = await api('/roles');
  const select = h('select', { name: 'role' }, ...roles.map((r) => h('option', { value: r.slug, selected: r.slug === role }, r.title)));
  const weeks = h('input', { type: 'range', name: 'weeks', min: 4, max: 26, value: 12 });
  const hours = h('input', { type: 'range', name: 'hours', min: 2, max: 40, value: 8 });
  const wOut = h('output', { class: 'num' }, '12 weeks');
  const hOut = h('output', { class: 'num' }, '8 hours a week');
  const total = h('p', { class: 'muted small' });
  const error = h('p', { class: 'notice err', role: 'alert', hidden: true });
  const sync = () => {
    wOut.textContent = `${weeks.value} weeks`; hOut.textContent = `${hours.value} hours a week`;
    total.textContent = `Room for about ${weeks.value * hours.value} hours of study in total.`;
  };
  weeks.addEventListener('input', sync); hours.addEventListener('input', sync); sync();

  const submit = h('button', { class: 'btn primary', type: 'submit' }, 'Build my roadmap');
  const dialog = h('dialog', { 'aria-labelledby': 'dlg-title' },
    h('form', { method: 'dialog', onsubmit: async (e) => {
      e.preventDefault();
      error.hidden = true; submit.disabled = true; submit.textContent = 'Building…';
      try {
        const { id } = await api('/roadmaps', { method: 'POST', body: { role: select.value, weeks: +weeks.value, hoursPerWeek: +hours.value } });
        dialog.close();
        toast('Roadmap ready.');
        navigate('/roadmaps/' + id);
      } catch (err) {
        error.textContent = err.message; error.hidden = false;
        submit.disabled = false; submit.textContent = 'Build my roadmap';
      }
    } },
      h('h2', { id: 'dlg-title' }, 'New roadmap'),
      h('label', { class: 'field' }, 'Target role', select),
      h('label', { class: 'field' }, h('span', { class: 'row between' }, 'How long do you have?', wOut), weeks),
      h('label', { class: 'field' }, h('span', { class: 'row between' }, 'How much time each week?', hOut), hours),
      total,
      h('p', { class: 'small muted' }, 'The plan covers the in-demand skills you rate below working level. ', h('a', { href: '#/skills', onclick: () => dialog.close() }, 'Check your skill levels'), ' first for a sharper plan.'),
      error,
      h('div', { class: 'row between' }, h('button', { class: 'btn quiet', type: 'button', onclick: () => dialog.close() }, 'Cancel'), submit)));
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

// ---------- List ----------
export async function roadmapList({ navigate }) {
  const { roadmaps } = await api('/roadmaps');
  const page = h('div', { class: 'page' });
  const remove = async (r) => {
    if (!confirm(`Delete "${r.title}"? Your progress on it will be lost.`)) return;
    try { await api('/roadmaps/' + r.id, { method: 'DELETE' }); toast('Roadmap deleted.'); rerender(); } catch (e) { toast(e.message, 'err'); }
  };
  page.append(
    h('header', { class: 'row between' },
      h('div', { class: 'page-head' }, h('h1', {}, 'Roadmaps'), h('p', {}, 'Each roadmap is a line of weekly stops toward one role.')),
      h('button', { class: 'btn primary', onclick: () => openCreateDialog({ navigate }) }, 'New roadmap')),
    roadmaps.length
      ? h('ul', { class: 'role-list' }, ...roadmaps.map((r) => h('li', {},
        h('a', { href: `#/roadmaps/${r.id}` },
          h('div', {}, h('h3', {}, r.title), h('p', { class: 'muted small' }, `${plural(r.weeks, 'week')}, ${r.hours_per_week} hours a week`)),
          h('div', { class: 'stack', style: { gap: '.35rem' } }, progressBar(r.percent, `${r.title} progress`), h('span', { class: 'small muted num' }, `${r.tasks_done} of ${r.tasks_total} tasks done`)),
          h('span', { class: 'pill' }, `${r.percent}%`)),
        h('div', { style: { padding: '0 .5rem .6rem' } }, h('button', { class: 'btn quiet sm danger', onclick: () => remove(r) }, 'Delete')))))
      : emptyState('No roadmaps yet', 'Choose a role and how much time you have. SkillSync builds the stops from live demand and your skill levels.',
        h('button', { class: 'btn primary', onclick: () => openCreateDialog({ navigate }) }, 'Build your first roadmap')));
  return page;
}

// ---------- Detail: the transit line ----------
export async function roadmapDetail({ params, navigate }) {
  const { roadmap, weeks } = await api('/roadmaps/' + params[0]);
  const summary = h('div', { class: 'stats' });
  const bar = h('div');
  const line = h('ol', { class: 'line' });
  const open = new Set();
  const stops = [];

  const weekDone = (w) => w.tasks.length > 0 && w.tasks.every((t) => t.done);
  const currentWeek = () => weeks.find((w) => !weekDone(w));

  function recompute() {
    const all = weeks.flatMap((w) => w.tasks);
    const done = all.filter((t) => t.done);
    const pct = all.length ? Math.round((100 * done.length) / all.length) : 0;
    const hoursDone = done.reduce((a, t) => a + t.est_hours, 0);
    const hoursAll = all.reduce((a, t) => a + t.est_hours, 0);
    summary.replaceChildren(
      ...[[pct + '%', 'complete'], [`${done.length}/${all.length}`, 'tasks done'], [`${hoursDone}/${hoursAll}`, 'hours done'], [String(weeks.length), 'stops on the line']]
        .map(([b, t]) => h('div', { class: 'stat' }, h('b', {}, b), h('span', {}, t))));
    bar.replaceChildren(progressBar(pct, 'Roadmap progress'));
    const cur = currentWeek();
    stops.forEach(({ li, w, count, fill }) => {
      const d = w.tasks.filter((t) => t.done).length;
      li.classList.toggle('done', weekDone(w));
      li.classList.toggle('current', cur === w);
      count.textContent = `${d}/${w.tasks.length}`;
      fill.style.setProperty('--p', `${weekDone(w) ? 100 : 0}%`);
    });
  }

  weeks.forEach((w) => {
    const panel = h('div', { id: `wk-${w.id}`, hidden: true },
      h('p', { class: 'goal' }, w.goal),
      h('ul', { class: 'tasks' }, ...w.tasks.map((t) => taskItem(t, { onChange: recompute }))));
    const head = h('button', { class: 'stop-head', 'aria-expanded': 'false', 'aria-controls': panel.id, onclick: () => toggle(w.id) },
      h('span', { class: 'wk' }, `Week ${w.week_no}`), h('h3', {}, w.title), h('span', { class: 'count' }), h('span', { class: 'chev' }, icon('chevron', 18)));
    const fill = h('i');
    const li = h('li', { class: 'stop' },
      h('div', { class: 'rail-col' }, h('span', { class: 'seg' }, fill), h('span', { class: 'station' }, icon('check', 12))),
      h('div', { class: 'body' }, head, panel));
    stops.push({ li, w, head, panel, count: head.querySelector('.count'), fill });
    line.append(li);
  });

  function toggle(id, force) {
    const s = stops.find((x) => x.w.id === id);
    const show = force ?? s.panel.hidden;
    s.panel.hidden = !show;
    s.head.setAttribute('aria-expanded', String(show));
  }

  recompute();
  const cur = currentWeek();
  if (cur) toggle(cur.id, true);

  const remove = async () => {
    if (!confirm(`Delete "${roadmap.title}"? Your progress on it will be lost.`)) return;
    try { await api('/roadmaps/' + roadmap.id, { method: 'DELETE' }); toast('Roadmap deleted.'); navigate('/roadmaps'); } catch (e) { toast(e.message, 'err'); }
  };

  return h('div', { class: 'page' },
    h('header', { class: 'row between' },
      h('div', { class: 'page-head' },
        h('a', { href: '#/roadmaps', class: 'small' }, 'All roadmaps'),
        h('h1', {}, roadmap.title),
        h('p', {}, `${roadmap.hours_per_week} hours a week toward ${roadmap.role_title.toLowerCase()} roles. Open a stop to see its tasks.`)),
      h('div', { class: 'row' },
        h('button', { class: 'btn sm', onclick: () => stops.forEach((s) => toggle(s.w.id, true)) }, 'Open all stops'),
        h('button', { class: 'btn sm', onclick: () => stops.forEach((s) => toggle(s.w.id, false)) }, 'Close all'),
        h('button', { class: 'btn sm danger', onclick: remove }, 'Delete'))),
    summary, bar, line);
}

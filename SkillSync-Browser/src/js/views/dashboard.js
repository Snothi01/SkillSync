import { h, money, plural } from '../dom.js';
import { api } from '../api.js';
import { store } from '../store.js';
import { activitySpark, progressBar } from '../charts.js';
import { emptyState, rerender } from '../ui.js';
import { taskItem } from './task.js';
import { openCreateDialog } from './roadmaps.js';

const greeting = () => { const hr = new Date().getHours(); return hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening'; };

export async function dashboard({ navigate }) {
  const d = await api('/me/dashboard');
  const first = store.user.name.split(' ')[0];
  const lead = d.latest
    ? `You are ${d.latest.percent}% of the way along "${d.latest.title}".`
    : 'Rate your skills, then build a roadmap toward the role you want.';

  const nextBlock = d.latest
    ? h('section', { class: 'block' },
      h('header', {}, h('h2', {}, 'Next up'), h('a', { class: 'small', href: `#/roadmaps/${d.latest.id}` }, 'Open the full roadmap')),
      progressBar(d.latest.percent, 'Roadmap progress'),
      d.nextTasks.length
        ? h('ul', { class: 'next-list' }, ...d.nextTasks.map((t) => taskItem(t, { showWeek: true, onChange: () => setTimeout(rerender, 450) })))
        : h('p', { class: 'notice' }, 'Every task is finished. Time to ship that capstone and add it to your portfolio.'))
    : h('section', { class: 'block' }, h('header', {}, h('h2', {}, 'Next up')),
      emptyState('No roadmap yet', 'A roadmap turns the gap between your skills and a role into weekly stops with tasks you can tick off.',
        h('button', { class: 'btn primary', onclick: () => openCreateDialog({ navigate }) }, 'Build a roadmap')));

  return h('div', { class: 'page' },
    h('div', { class: 'page-head' }, h('h1', {}, `${greeting()}, ${first}`), h('p', {}, lead)),
    h('div', { class: 'stats' },
      ...[[String(d.streak), d.streak === 1 ? 'day streak' : 'day streak'], [String(d.week.tasks), 'tasks finished this week'], [`${d.week.hours} h`, 'studied this week'], [String(d.ratedSkills), 'skills rated']]
        .map(([b, t]) => h('div', { class: 'stat' }, h('b', {}, b), h('span', {}, t)))),
    h('div', { class: 'grid-2' },
      nextBlock,
      h('div', { class: 'stack', style: { gap: '2rem' } },
        h('section', { class: 'block' }, h('header', {}, h('h2', {}, 'Last 14 days')), activitySpark(d.activity)),
        h('section', { class: 'block' },
          h('header', {}, h('h2', {}, 'How ready you are'), h('a', { class: 'small', href: '#/skills' }, 'Update your skills')),
          d.ratedSkills
            ? h('ul', { class: 'ready-list' }, ...d.readiness.slice(0, 6).map((r) => h('li', {}, h('a', { href: `#/explore/${r.slug}` },
              h('span', {}, r.title), h('div', { class: 'track' }, h('div', { class: 'fill', style: { '--w': `${r.pct}%` } })), h('span', { class: 'pct' }, `${r.pct}%`)))))
            : emptyState('Rate your skills first', 'Tell SkillSync what you can already do and it will show how close you are to each role.', h('a', { class: 'btn', href: '#/skills' }, 'Rate my skills'))))));
}

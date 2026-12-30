import { h, LEVELS } from '../dom.js';
import { api } from '../api.js';
import { toast } from '../ui.js';

const GROUPS = [['language', 'Languages'], ['frontend', 'Frontend'], ['backend', 'Backend'], ['data', 'Data'], ['devops', 'DevOps and cloud'], ['practice', 'Practices and tools']];

export async function mySkills({ navigate }) {
  const { skills } = await api('/me/skills');
  const saved = new Map(skills.map((x) => [x.slug, x.level]));
  const draft = new Map(saved);
  const rows = new Map();

  const count = h('span');
  const bar = h('div', { class: 'savebar', hidden: true, role: 'region', 'aria-label': 'Unsaved changes' },
    count,
    h('div', { class: 'row' },
      h('button', { class: 'btn sm', type: 'button', onclick: discard }, 'Discard'),
      h('button', { class: 'btn sm primary', type: 'button', onclick: save }, 'Save changes')));

  const dirty = () => [...draft].filter(([k, v]) => v !== saved.get(k));
  function refreshBar() {
    const n = dirty().length;
    bar.hidden = n === 0;
    count.textContent = `${n} unsaved ${n === 1 ? 'change' : 'changes'}`;
  }
  function discard() {
    draft.clear(); saved.forEach((v, k) => draft.set(k, v));
    rows.forEach(({ inputs }, slug) => inputs.forEach((inp, i) => { inp.checked = i === draft.get(slug); }));
    refreshBar();
  }
  async function save() {
    const levels = Object.fromEntries(dirty());
    try {
      await api('/me/skills', { method: 'PUT', body: { levels } });
      Object.entries(levels).forEach(([k, v]) => saved.set(k, v));
      refreshBar();
      toast('Skill levels saved. New roadmaps will use them.');
    } catch (err) { toast(err.message, 'err'); }
  }

  const search = h('input', { type: 'search', placeholder: 'Filter skills', 'aria-label': 'Filter skills', oninput: () => {
    const q = search.value.trim().toLowerCase();
    rows.forEach(({ el, name }) => { el.hidden = q && !name.includes(q); });
  } });

  const sections = GROUPS.map(([cat, label]) => {
    const list = skills.filter((x) => x.category === cat);
    if (!list.length) return null;
    return h('section', { class: 'block' }, h('header', {}, h('h2', {}, label)),
      h('div', { class: 'skill-group' }, ...list.map((sk) => {
        const inputs = LEVELS.map((_, i) => h('input', { type: 'radio', name: `lvl-${sk.slug}`, value: i, checked: draft.get(sk.slug) === i,
          onchange: () => { draft.set(sk.slug, i); refreshBar(); } }));
        const el = h('div', { class: 'skill-row', role: 'group', 'aria-label': `${sk.name} level` },
          h('div', { class: 'name' }, h('span', { class: `dot cat-${sk.category}` }), sk.name),
          h('p', {}, sk.summary),
          h('div', { class: 'seg-ctl' }, ...LEVELS.map((lab, i) => h('label', {}, inputs[i], h('span', {}, lab)))));
        rows.set(sk.slug, { el, inputs, name: sk.name.toLowerCase() });
        return el;
      })));
  });

  return h('div', { class: 'page' },
    h('div', { class: 'page-head' }, h('h1', {}, 'My skills'),
      h('p', {}, 'Rate yourself honestly. Roadmaps skip what you can already do and aim for "On my own": you can build something with it without a tutorial.')),
    h('label', { class: 'field', style: { maxWidth: '22rem' } }, 'Filter', search),
    ...sections, bar);
}

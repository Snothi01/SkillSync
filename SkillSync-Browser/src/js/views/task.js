import { h } from '../dom.js';
import { api } from '../api.js';
import { toast } from '../ui.js';

const KIND = { read: 'Read', practice: 'Practise', build: 'Build', watch: 'Watch' };

// One checkable task. Updates optimistically, then confirms with the server and rolls back on failure.
export function taskItem(task, { onChange, showWeek = false } = {}) {
  const id = `task-${task.id}`;
  const input = h('input', { type: 'checkbox', id, checked: task.done });
  const li = h('li', { class: 'task' },
    input,
    h('div', { class: 't' },
      h('label', { for: id }, (t => t.charAt(0).toUpperCase() + t.slice(1))(task.title.replace(/^(Read|Practise|Build): /, ''))),
      h('div', { class: 'meta' },
        h('span', { class: `kind kind-${task.kind}` }, KIND[task.kind] ?? task.kind),
        task.skill_name && h('span', {}, task.skill_name),
        showWeek && task.week_no && h('span', {}, `Week ${task.week_no}`),
        task.url && h('a', { href: task.url, target: '_blank', rel: 'noopener noreferrer' }, 'Open resource'))),
    h('div', { class: 'hrs' }, `${task.est_hours} h`));

  input.addEventListener('change', async () => {
    const want = input.checked;
    input.disabled = true;
    try {
      const result = await api(`/tasks/${task.id}`, { method: 'PATCH', body: { done: want } });
      task.done = want;
      onChange?.(result, task);
      if (want) toast('Task finished. Nice work.');
    } catch (err) {
      input.checked = !want;
      toast(err.message, 'err');
    } finally {
      input.disabled = false;
    }
  });
  return li;
}

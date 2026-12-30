import { h } from '../dom.js';
import { api } from '../api.js';
import { store } from '../store.js';
import { toast } from '../ui.js';

export async function loginAsDemo(navigate, next = '/') {
  const { user } = await api('/auth/login', { method: 'POST', body: { email: 'demo@skillsync.dev', password: 'demo1234' } });
  store.setUser(user);
  toast('Signed in with the demo account.');
  navigate(next);
}

export function signIn({ query, navigate }) {
  if (store.user) { navigate('/'); return h('div'); }
  const next = query.get('next') || '/';
  let mode = 'signin';
  const wrap = h('div', { class: 'page' });

  const draw = () => {
    const isNew = mode === 'register';
    const error = h('p', { class: 'field-error', role: 'alert', hidden: true });
    const submit = h('button', { class: 'btn primary', type: 'submit' }, isNew ? 'Create account' : 'Sign in');
    const form = h('form', { novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      error.hidden = true; submit.disabled = true;
      const f = new FormData(form);
      try {
        const body = isNew ? { name: f.get('name'), email: f.get('email'), password: f.get('password') } : { email: f.get('email'), password: f.get('password') };
        const { user } = await api(isNew ? '/auth/register' : '/auth/login', { method: 'POST', body });
        store.setUser(user);
        toast(isNew ? `Welcome, ${user.name}.` : `Welcome back, ${user.name}.`);
        navigate(isNew ? '/skills' : next);
      } catch (err) {
        error.textContent = err.message; error.hidden = false; submit.disabled = false;
      }
    } },
      isNew && h('label', { class: 'field' }, 'Your name', h('input', { name: 'name', autocomplete: 'name', required: true, maxlength: 60 })),
      h('label', { class: 'field' }, 'Email', h('input', { name: 'email', type: 'email', autocomplete: 'email', required: true })),
      h('label', { class: 'field' }, 'Password', h('input', { name: 'password', type: 'password', autocomplete: isNew ? 'new-password' : 'current-password', required: true, minlength: 8 }),
        isNew && h('small', {}, 'At least 8 characters.')),
      error, submit);

    wrap.replaceChildren(h('div', { class: 'auth' },
      h('h1', {}, isNew ? 'Create your account' : 'Sign in'),
      h('p', { class: 'muted' }, isNew ? 'Save your skill levels and roadmaps, and pick up where you left off.' : 'Pick up where you left off.'),
      form,
      h('div', { class: 'row' },
        h('button', { class: 'btn quiet', type: 'button', onclick: () => { mode = isNew ? 'signin' : 'register'; draw(); } }, isNew ? 'I already have an account' : 'Create an account'),
        h('button', { class: 'btn quiet', type: 'button', onclick: () => loginAsDemo(navigate, next).catch((e) => toast(e.message, 'err')) }, 'Use the demo account'))));
    wrap.querySelector('input')?.focus();
  };
  draw();
  return wrap;
}

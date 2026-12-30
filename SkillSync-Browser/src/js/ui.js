import { h } from './dom.js';

export function toast(message, kind = 'ok') {
  const el = h('div', { class: 'toast' + (kind === 'err' ? ' err' : '') }, message);
  document.getElementById('toasts').append(el);
  setTimeout(() => el.remove(), kind === 'err' ? 6000 : 3200);
}

export function skeleton(lines = 4) {
  return h('div', { class: 'stack', 'aria-busy': 'true', 'aria-label': 'Loading' },
    h('div', { class: 'skeleton', style: { height: '2.4rem', width: '55%' } }),
    ...Array.from({ length: lines }, (_, i) => h('div', { class: 'skeleton', style: { width: `${95 - i * 9}%` } })));
}

export function errorState(err, retry) {
  return h('div', { class: 'empty' },
    h('h2', {}, 'This page did not load'),
    h('p', {}, err.message),
    retry && h('button', { class: 'btn', onclick: retry }, 'Try again'));
}

export function emptyState(title, text, ...actions) {
  return h('div', { class: 'empty' }, h('h3', {}, title), h('p', {}, text), actions.length ? h('div', { class: 'row' }, ...actions) : null);
}

// Re-run the current route (the router listens for hashchange).
export const rerender = () => window.dispatchEvent(new Event('hashchange'));

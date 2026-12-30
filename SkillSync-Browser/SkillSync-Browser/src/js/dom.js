// Tiny DOM helpers. Text is always inserted as text nodes, never as HTML, so user data cannot inject markup.
const SVG_NS = 'http://www.w3.org/2000/svg';

function apply(el, props = {}) {
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.setAttribute('class', v);
    else if (k === 'style' && typeof v === 'object') Object.entries(v).forEach(([p, val]) => el.style.setProperty(p, val));
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
}
function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  apply(el, props);
  append(el, kids);
  return el;
}
export function s(tag, props, ...kids) {
  const el = document.createElementNS(SVG_NS, tag);
  apply(el, props);
  append(el, kids);
  return el;
}

const ICONS = {
  overview: 'M4 5h7v7H4zM13 5h7v4h-7zM13 11h7v8h-7zM4 14h7v5H4z',
  explore: 'M12 3a9 9 0 100 18 9 9 0 000-18zm3.5 5.5l-2 5-5 2 2-5z',
  skills: 'M5 6h14M5 12h14M5 18h14M9 4v4M15 10v4M8 16v4',
  roadmap: 'M6 20a2 2 0 100-4 2 2 0 000 4zM18 8a2 2 0 100-4 2 2 0 000 4zM8 18h6a4 4 0 004-4v-2a4 4 0 00-4-4h-3a3 3 0 01-3-3V6',
  hood: 'M12 4c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 7v5c0 1.7 3.6 3 8 3s8-1.3 8-3V7M4 12v5c0 1.7 3.6 3 8 3s8-1.3 8-3v-5',
  signin: 'M10 5H6a2 2 0 00-2 2v10a2 2 0 002 2h4M15 8l4 4-4 4M9 12h10',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  chevron: 'M9 6l6 6-6 6',
};
export function icon(name, size = 20) {
  return s('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
    s('path', { d: ICONS[name] }));
}

export function logoMark(size = 30) {
  return s('svg', { viewBox: '0 0 32 32', width: size, height: size, 'aria-hidden': 'true' },
    s('rect', { width: 32, height: 32, rx: 8, fill: '#f2a900' }),
    s('path', { d: 'M8 22 L14 22 L14 10 L24 10', fill: 'none', stroke: '#10222e', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
    s('circle', { cx: 24, cy: 10, r: 3.2, fill: '#10222e' }));
}

// Yearly salaries in South African rand: R450k, R1.05m.
export const money = (n) => {
  if (n == null) return 'n/a';
  if (n >= 1_000_000) return 'R' + (n / 1_000_000).toFixed(2).replace(/\.?0+$/, '') + 'm';
  return 'R' + Math.round(n / 1000) + 'k';
};
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const monthLabel = (ym) => new Date(ym + '-01T00:00:00').toLocaleDateString('en', { month: 'short' });
export const LEVELS = ['Not yet', 'Heard of it', 'With a guide', 'On my own', 'Could teach it'];

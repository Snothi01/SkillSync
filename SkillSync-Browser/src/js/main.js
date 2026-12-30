import { h, icon, logoMark } from './dom.js';
import { api } from './api.js';
import { resetEverything } from '../backend/server.js';
import { store } from './store.js';
import { skeleton, errorState, toast } from './ui.js';
import { landing } from './views/landing.js';
import { signIn } from './views/auth.js';
import { dashboard } from './views/dashboard.js';
import { explore, roleDetail } from './views/explore.js';
import { mySkills } from './views/skills.js';
import { roadmapList, roadmapDetail } from './views/roadmaps.js';
import { underTheHood } from './views/hood.js';

const main = document.getElementById('main');
const rail = document.getElementById('rail');
const drawer = document.getElementById('sql-drawer');

// Each route: pattern, whether it needs an account, the view, and the page title.
const routes = [
  { re: /^\/$/, view: (c) => (store.user ? dashboard(c) : landing(c)), title: () => (store.user ? 'Overview' : 'SkillSync') },
  { re: /^\/signin$/, view: signIn, title: () => 'Sign in' },
  { re: /^\/explore$/, view: explore, title: () => 'Explore roles' },
  { re: /^\/explore\/([\w-]+)$/, view: roleDetail, title: () => 'Role detail' },
  { re: /^\/skills$/, view: mySkills, title: () => 'My skills', auth: true },
  { re: /^\/roadmaps$/, view: roadmapList, title: () => 'Roadmaps', auth: true },
  { re: /^\/roadmaps\/(\d+)$/, view: roadmapDetail, title: () => 'Roadmap', auth: true },
  { re: /^\/under-the-hood$/, view: underTheHood, title: () => 'Under the hood' },
];

export const navigate = (path) => {
  if (location.hash === '#' + path || (path === '/' && !location.hash)) render(); // same address: hashchange will not fire
  else location.hash = '#' + path;
};
const currentPath = () => location.hash.replace(/^#/, '') || '/';
let renderToken = 0;

async function render() {
  const path = currentPath();
  const token = ++renderToken;
  const route = routes.find((r) => r.re.test(path));
  if (!route) { main.replaceChildren(h('div', { class: 'page' }, errorState({ message: 'There is no page at that address.' }, () => navigate('/')))); return; }
  if (route.auth && !store.user) { navigate('/signin?next=' + encodeURIComponent(path)); return; }

  main.replaceChildren(mobileTop(), skeleton());
  drawRail();
  try {
    const params = path.match(route.re).slice(1);
    const content = await route.view({ params, query: new URLSearchParams(location.hash.split('?')[1] || ''), navigate });
    if (token !== renderToken) return; // a newer navigation won the race
    main.replaceChildren(mobileTop(), content);
    document.title = `${route.title()} | SkillSync`;
    const heading = main.querySelector('h1');
    if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
    window.scrollTo(0, 0);
  } catch (err) {
    if (token !== renderToken) return;
    main.replaceChildren(mobileTop(), h('div', { class: 'page' }, errorState(err, render)));
  }
}

function mobileTop() {
  return h('div', { class: 'mobile-top' },
    h('a', { class: 'brand', href: '#/' }, logoMark(28), 'SkillSync'),
    h('button', { class: 'btn sm', onclick: () => store.toggleTheme(), 'aria-label': 'Switch light and dark theme' }, 'Theme'));
}

function drawRail() {
  const path = currentPath();
  const link = (href, name, label) => h('a', { href: '#' + href, 'aria-current': (href === '/' ? path === '/' : path.startsWith(href)) ? 'page' : null }, icon(name), label);
  const nav = h('nav', { 'aria-label': 'Main' },
    link('/', 'overview', store.user ? 'Overview' : 'Home'),
    link('/explore', 'explore', 'Explore roles'),
    store.user && link('/skills', 'skills', 'My skills'),
    store.user && link('/roadmaps', 'roadmap', 'Roadmaps'),
    link('/under-the-hood', 'hood', 'Under the hood'),
    !store.user && link('/signin', 'signin', 'Sign in'));

  const foot = h('div', { class: 'rail-foot' },
    h('div', { class: 'tools' },
      h('button', { class: 'tool-btn', onclick: () => store.toggleTheme() }, 'Theme'),
      h('button', { class: 'tool-btn', 'aria-pressed': store.debug, onclick: () => store.setDebug(!store.debug), title: 'Show the SQL each screen runs' }, 'Show SQL'),
      h('button', { class: 'tool-btn', onclick: resetData, title: 'Delete your accounts and progress and start again with the sample data' }, 'Reset data')),
    store.user && h('div', { class: 'who' },
      h('div', { class: 'avatar', 'aria-hidden': 'true' }, store.user.name.slice(0, 1).toUpperCase()),
      h('div', {}, h('b', {}, store.user.name), h('span', {}, store.user.email))),
    store.user && h('button', { class: 'tool-btn', onclick: signOut }, 'Sign out'));
  rail.replaceChildren(h('a', { class: 'brand', href: '#/' }, logoMark(), 'SkillSync'), nav, foot);
}

async function resetData() {
  if (!confirm('Delete all accounts and progress saved in this browser and start again with the sample data?')) return;
  await resetEverything();
  location.hash = '#/';
  location.reload();
}

async function signOut() {
  try { await api('/auth/logout', { method: 'POST' }); } catch { /* already signed out */ }
  store.setUser(null);
  toast('Signed out.');
  navigate('/');
  render();
}

function drawDrawer() {
  document.body.classList.toggle('has-drawer', store.debug);
  drawer.hidden = !store.debug;
  if (!store.debug) return;
  const q = store.lastQuery;
  drawer.replaceChildren(
    h('header', {},
      h('b', {}, q ? `${q.method} /api${q.path}  (${q.sql.length} ${q.sql.length === 1 ? 'query' : 'queries'}, ${q.ms} ms)` : 'SQL inspector'),
      h('button', { class: 'tool-btn', onclick: () => store.setDebug(false) }, 'Hide')),
    q ? h('ol', {}, ...q.sql.map((x) => h('li', {}, x.sql, h('small', {}, `${x.rows} ${x.rows === 1 ? 'row' : 'rows'}, ${x.ms} ms`))))
      : h('p', { class: 'small' }, 'Use the app and each request will show the SQL it ran here.'));
}

store.subscribe((what) => {
  if (what === 'debug' || what === 'query') drawDrawer();
  if (what === 'debug' || what === 'user') drawRail();
});
window.addEventListener('hashchange', render);

(async function boot() {
  try { store.user = (await api('/auth/me')).user; } catch { store.user = null; }
  drawDrawer();
  await render();
  document.getElementById('boot-help')?.remove();
})();

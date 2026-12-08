// Mini-Router, Event-Delegation, Hinweis-Leiste („Toast“) und Bottom-Sheet.
// Elemente lösen Aktionen über data-act (Klick), data-input, data-change, data-key (Tastatur)
// und data-blur (Fokus verlassen) aus.

import { state, save, rollover } from './store.js';
import { $, esc, today, isEditing } from './util.js';

const routes = [];
const actions = {};
let lastHash = null;

export const defineRoute = (re, view, after) => routes.push({ re, view, after });
export const defineActions = (obj) => Object.assign(actions, obj);

// Solange wir selbst neu zeichnen, sollen Blur-Handler nichts löschen.
export let rendering = false;

export function render() {
  const hash = location.hash || '#/aufgaben';
  const route = routes.find((r) => r.re.test(hash));
  if (!route) return location.replace('#/aufgaben');
  const args = hash.match(route.re).slice(1).map(decodeURIComponent);
  rendering = true;
  try {
    $('#view').innerHTML = route.view(...args);
    route.after?.(...args);
  } finally {
    rendering = false;
  }
  if (hash !== lastHash) {
    window.scrollTo(0, 0);
    lastHash = hash;
  }
  onScroll();
}

export function update() {
  save();
  render();
  refreshSheet();
}

// Wechselt die Seite sofort (synchron), damit z. B. ein focus() danach noch die Tastatur öffnet.
export function go(hash) {
  if (location.hash !== hash) history.pushState(null, '', hash);
  closeSheet();
  render();
}

// ---- Toast ----

let toastTimer;
let toastUndo = null;
export function toast(msg, onUndo = null) {
  const el = $('#toast');
  toastUndo = onUndo;
  el.innerHTML = `<span>${esc(msg)}</span>${onUndo ? '<button data-act="toastUndo">Rückgängig</button>' : ''}`;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, onUndo ? 5000 : 2500);
}
function hideToast() {
  $('#toast').classList.remove('show');
  toastUndo = null;
}

// ---- Bottom-Sheet ----

let sheetFn = null;
export function openSheet(fn) {
  sheetFn = fn;
  const el = $('#sheet');
  el.innerHTML = `<div class="backdrop" data-act="closeSheet"></div><div class="panel">${fn()}</div>`;
  el.classList.add('open');
  document.body.classList.add('sheet-open');
}
export function refreshSheet() {
  if (!sheetFn) return;
  const html = sheetFn();
  if (html === null) return closeSheet();
  $('#sheet .panel').innerHTML = html;
}
export function closeSheet() {
  if (!sheetFn) return;
  sheetFn = null;
  const el = $('#sheet');
  el.classList.remove('open');
  document.body.classList.remove('sheet-open');
  setTimeout(() => !sheetFn && (el.innerHTML = ''), 300);
}

defineActions({
  closeSheet: () => closeSheet(),
  toastUndo: () => {
    const fn = toastUndo;
    hideToast();
    fn?.();
  },
  blurAll: () => document.activeElement?.blur(),
});

// ---- Start ----

function dispatch(attr, e) {
  // Echte Links (z. B. in Notizen) sollen sich normal öffnen.
  if (attr === 'act' && e.target.closest('a[target="_blank"]')) return;
  const el = e.target.closest(`[data-${attr}]`);
  if (!el) return;
  const fn = actions[el.dataset[attr]];
  if (!fn) return console.warn('Unbekannte Aktion', el.dataset[attr]);
  if (attr === 'act' && !el.matches('a[href]')) e.preventDefault();
  fn(el, e);
}

function onScroll() {
  document.body.classList.toggle('scrolled', window.scrollY > 36);
}

export function start() {
  document.addEventListener('click', (e) => dispatch('act', e));
  document.addEventListener('input', (e) => dispatch('input', e));
  document.addEventListener('change', (e) => dispatch('change', e));
  document.addEventListener('keydown', (e) => dispatch('key', e));
  document.addEventListener('focusout', (e) => dispatch('blur', e));
  document.addEventListener('focusin', () => document.body.classList.toggle('editing', isEditing(document.activeElement)));
  document.addEventListener('focusout', () =>
    setTimeout(() => document.body.classList.toggle('editing', isEditing(document.activeElement)), 0),
  );
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('popstate', () => {
    closeSheet();
    render();
  });
  window.addEventListener('hashchange', () => {
    if ((location.hash || '#/aufgaben') !== lastHash) {
      closeSheet();
      render();
    }
  });

  // Neuer Tag, während die App offen war: offene Aufgaben nach „Heute“ holen.
  let day = today();
  const refreshDay = () => {
    if (today() === day || isEditing(document.activeElement)) return;
    day = today();
    rollover();
    render();
  };
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && refreshDay());
  setInterval(refreshDay, 30000);

  rollover();
  if (!location.hash) history.replaceState(null, '', '#/aufgaben');
  render();
}

export { state };

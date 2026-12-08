// Datenhaltung in localStorage (Key zettel-v1), dazu alle Regeln für Aufgaben:
// Reihenfolge, Übertrag auf heute, Wiederholung, Abhaken und Zurückholen.

import { uid, today, addDays, parse, iso } from './util.js';

const KEY = 'zettel-v1';

// Farben, aus denen Bereiche wählen können (iOS-Systemfarben).
export const PALETTE = [
  '#FF3B30', '#FF9500', '#FFCC00', '#34C759', '#00C7BE', '#32ADE6', '#007AFF',
  '#5856D6', '#AF52DE', '#FF2D55', '#A2845E', '#8E8E93',
];

// Frühere feste Bereiche; nur noch für Voreinstellung und Umzug alter Daten.
const OLD = [
  { id: 'blau', hex: '#007AFF', name: 'Arbeit' },
  { id: 'gruen', hex: '#34C759', name: 'Privat' },
  { id: 'orange', hex: '#FF9500', name: 'Haushalt' },
  { id: 'rot', hex: '#FF3B30', name: 'Wichtig' },
  { id: 'lila', hex: '#AF52DE', name: 'Ideen' },
  { id: 'grau', hex: '#8E8E93', name: '' },
];

export const REPEATS = {
  '': 'Nie',
  taeglich: 'Täglich',
  werktags: 'Werktags',
  woechentlich: 'Wöchentlich',
  monatlich: 'Monatlich',
};

// Aufgabe: { id, text, note, color, day ('JJJJ-MM-TT' oder null = Irgendwann), order,
//            done, doneAt, carried (ursprünglicher Tag nach Übertrag), repeat, spawned }
// Notiz:   { id, text, pinned, created, updated }
const fresh = () => ({
  v: 1,
  tasks: [],
  notes: [],
  cats: OLD.filter((c) => c.name).map((c) => ({ ...c })),
  collapsed: { done: true },
  filter: null,
});

// Alte Sicherungen hatten feste Farben mit Namen in `areas`.
function migrate(s) {
  if (!s.cats && s.areas) {
    s.cats = OLD.filter((c) => s.areas[c.id] || s.tasks.some((t) => t.color === c.id)).map((c) => ({
      id: c.id,
      hex: c.hex,
      name: s.areas[c.id] || 'Sonstiges',
    }));
  }
  if (!s.cats) s.cats = fresh().cats;
  delete s.areas;
  return s;
}

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.v === 1) return migrate({ ...fresh(), ...s, cats: s.cats });
  } catch (e) {
    console.error(e);
  }
  return fresh();
}

export const state = load();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.error(e);
  }
}

export function replaceAll(obj) {
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, migrate({ ...fresh(), ...obj, cats: obj.cats }));
  save();
}

// Ein Schritt Rückgängig: Stand vor der letzten Aktion.
let snap = null;
export const snapshot = () => {
  snap = JSON.stringify(state);
};
export function undo() {
  if (!snap) return false;
  replaceAll(JSON.parse(snap));
  snap = null;
  return true;
}

export const cat = (id) => state.cats.find((c) => c.id === id);

export function addCat(name, hex) {
  const c = { id: uid(), name, hex };
  state.cats.push(c);
  return c;
}

export function removeCat(id) {
  state.cats = state.cats.filter((c) => c.id !== id);
  state.tasks.forEach((t) => {
    if (t.color === id) t.color = null;
  });
  if (state.filter === id) state.filter = null;
}
export const task = (id) => state.tasks.find((t) => t.id === id);
export const note = (id) => state.notes.find((n) => n.id === id);
const byOrder = (a, b) => a.order - b.order;
export const openTasks = (day) => state.tasks.filter((t) => !t.done && (t.day ?? null) === day).sort(byOrder);

export function removeTask(id) {
  const i = state.tasks.findIndex((t) => t.id === id);
  if (i >= 0) state.tasks.splice(i, 1);
}

function normalize(day, except = null) {
  openTasks(day)
    .filter((t) => t !== except)
    .forEach((t, i) => {
      t.order = i;
    });
}

export function newTask(day, { after = null, before = null, text = '' } = {}) {
  const t = { id: uid(), text, note: '', color: state.filter || null, day, order: 0, done: false, created: Date.now() };
  state.tasks.push(t);
  const list = openTasks(day).filter((x) => x !== t);
  const a = after && task(after);
  const b = before && task(before);
  if (a) placeTask(t, day, a.id, list[list.indexOf(a) + 1]?.id);
  else if (b) placeTask(t, day, list[list.indexOf(b) - 1]?.id, b.id);
  else placeTask(t, day, list.at(-1)?.id, null);
  return t;
}

// Legt t in den Tag day zwischen prevId und nextId (beide dürfen fehlen).
export function placeTask(t, day, prevId, nextId) {
  if ((t.day ?? null) !== day) t.carried = null;
  t.day = day;
  normalize(day, t);
  const p = prevId && task(prevId);
  const n = nextId && task(nextId);
  if (p && n) t.order = (p.order + n.order) / 2;
  else if (p) t.order = p.order + 0.5;
  else if (n) t.order = n.order - 0.5;
  else t.order = openTasks(day).length;
}

// Offene Aufgaben vergangener Tage wandern nach oben in „Heute“.
export function rollover() {
  const t0 = today();
  const old = state.tasks
    .filter((t) => !t.done && t.day && t.day < t0)
    .sort((a, b) => (a.day === b.day ? a.order - b.order : a.day < b.day ? -1 : 1));
  // Leere Aufgaben ohne Notiz räumen wir dabei weg.
  state.tasks = state.tasks.filter((t) => t.done || t.text.trim() || t.note.trim());
  if (!old.length) return false;
  normalize(t0);
  old.forEach((t, i) => {
    if (!t.carried) t.carried = t.day;
    t.day = t0;
    t.order = i - old.length;
  });
  save();
  return true;
}

function nextDate(rule, from) {
  const t0 = today();
  const base = from > t0 ? from : t0;
  if (rule === 'taeglich') return addDays(base, 1);
  if (rule === 'werktags') {
    let d = addDays(base, 1);
    while ([0, 6].includes(parse(d).getDay())) d = addDays(d, 1);
    return d;
  }
  if (rule === 'woechentlich') {
    let d = from;
    do d = addDays(d, 7);
    while (d <= t0);
    return d;
  }
  // monatlich: gleicher Tag im Folgemonat, bei kurzen Monaten der letzte Tag
  const start = parse(from);
  for (let k = 1; ; k++) {
    const last = new Date(start.getFullYear(), start.getMonth() + k + 1, 0).getDate();
    const d = iso(new Date(start.getFullYear(), start.getMonth() + k, Math.min(start.getDate(), last)));
    if (d > t0) return d;
  }
}

export const nextRepeatDay = (t) => nextDate(t.repeat, t.day || today());

export function complete(t) {
  t.done = true;
  t.doneAt = Date.now();
  if (t.repeat) {
    const n = newTask(nextRepeatDay(t));
    Object.assign(n, { text: t.text, note: t.note, color: t.color, repeat: t.repeat });
    t.spawned = n.id;
  }
}

// Holt eine erledigte Aufgabe an ihren alten Platz zurück.
export function restore(t) {
  const t0 = today();
  if (t.spawned) {
    const s = task(t.spawned);
    if (s && !s.done && s.text === t.text) removeTask(s.id);
    t.spawned = null;
  }
  if (t.day && t.day < t0) {
    const first = openTasks(t0)[0];
    t.carried = t.carried || t.day;
    t.day = t0;
    t.order = first ? first.order - 1 : 0;
  }
  t.done = false;
  delete t.doneAt;
}

export function newNote() {
  const n = { id: uid(), text: '', pinned: false, created: Date.now(), updated: Date.now() };
  state.notes.unshift(n);
  return n;
}

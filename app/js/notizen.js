// Freie Notizen: Liste (nach Datum gruppiert, Angeheftete oben) und Editor.
// Die erste Zeile einer Notiz ist ihr Titel.

import { defineRoute, defineActions, render, update, go, toast, rendering } from './core.js';
import { state, save, note, newNote, snapshot, undo } from './store.js';
import { $, $$, esc, linkify, firstLine, iso, today, addDays, daysBetween, timeLabel, longStamp, MONTHS_LONG, offsetAtPoint, beginEdit } from './util.js';
import { handlers } from './gestures.js';
import { I } from './icons.js';

let query = '';

function group(ts) {
  const d = new Date(ts);
  const k = iso(d);
  const diff = daysBetween(k, today());
  if (diff <= 0) return 'Heute';
  if (diff === 1) return 'Gestern';
  if (diff <= 7) return 'Vorherige 7 Tage';
  if (diff <= 30) return 'Vorherige 30 Tage';
  return MONTHS_LONG[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '');
}

function preview(n) {
  const lines = n.text.trim().split('\n').map((l) => l.trim()).filter(Boolean);
  return lines[1] || 'Kein weiterer Text';
}

const noteRow = (n) => `<a class="note-row" href="#/notiz/${n.id}" data-kind="note" data-id="${n.id}" data-swipe="left">
  <div class="swipe-bg"><span class="sb-left">${I.trash}Löschen</span></div>
  <div class="swipe-inner">
    <b>${esc(firstLine(n.text) || 'Neue Notiz')}</b>
    <span class="nr-sub"><span class="nr-time">${timeLabel(n.updated)}</span> ${esc(preview(n))}</span>
  </div>
</a>`;

function listView() {
  state.notes = state.notes.filter((n) => n.text.trim());
  save();
  const sorted = [...state.notes].sort((a, b) => b.updated - a.updated);
  const groups = [];
  const pinned = sorted.filter((n) => n.pinned);
  if (pinned.length) groups.push(['Angeheftet', pinned]);
  for (const n of sorted.filter((x) => !x.pinned)) {
    const g = group(n.updated);
    if (groups.at(-1)?.[0] !== g) groups.push([g, []]);
    groups.at(-1)[1].push(n);
  }
  return `
    <header class="nav">
      <a class="back" href="#/ordner">${I.back}Ordner</a>
      <span class="nav-title">Notizen</span>
      <span></span>
    </header>
    <h1 class="large">Notizen</h1>
    <label class="searchbar">${I.search}<input type="search" placeholder="Suchen" data-input="noteSearch" value="${esc(query)}" enterkeyhint="search"></label>
    <div id="notelist">
      ${groups.map(([g, list]) => `<section class="ngroup"><h3>${g}</h3><div class="card">${list.map(noteRow).join('')}</div></section>`).join('')}
      ${state.notes.length ? '' : '<p class="empty-hint">Keine Notizen</p>'}
    </div>
    <p class="no-hits" hidden>Keine Treffer</p>
    <footer class="toolbar">
      <span></span>
      <span class="tb-count">${state.notes.length === 1 ? '1 Notiz' : `${state.notes.length} Notizen`}</span>
      <button class="tb-btn" data-act="newNote" aria-label="Neue Notiz">${I.compose}</button>
    </footer>`;
}

function applySearch() {
  const q = query.trim().toLowerCase();
  let hits = 0;
  $$('#notelist .note-row').forEach((row) => {
    const hit = !q || note(row.dataset.id)?.text.toLowerCase().includes(q);
    row.hidden = !hit;
    if (hit) hits++;
  });
  $$('#notelist .ngroup').forEach((g) => {
    g.hidden = !g.querySelector('.note-row:not([hidden])');
  });
  $('.no-hits')?.toggleAttribute('hidden', !q || hits > 0);
}

function editorView(id) {
  const n = note(id);
  if (!n) return listView();
  return `
    <header class="nav">
      <a class="back" href="#/notizen">${I.back}Notizen</a>
      <span></span>
      <span class="nav-actions">
        <button class="icon-btn${n.pinned ? ' on' : ''}" data-act="pinNote" data-id="${n.id}" aria-label="Anheften">${I.pin}</button>
        <button class="icon-btn" data-act="deleteNote" data-id="${n.id}" aria-label="Löschen">${I.trash}</button>
        <button class="fertig" data-act="blurAll">Fertig</button>
      </span>
    </header>
    <div class="note-date">${longStamp(n.updated)}</div>
    <div class="note-area" data-act="editNoteBody" data-input="noteBody" data-blur="noteBodyBlur" data-id="${n.id}">${n.text ? linkify(n.text) : ''}</div>`;
}

defineRoute(/^#\/notizen$/, listView, applySearch);
defineRoute(/^#\/notiz\/(.+)$/, editorView);

defineActions({
  noteSearch(el) {
    query = el.value;
    applySearch();
  },
  newNote() {
    const n = newNote();
    save();
    go(`#/notiz/${n.id}`);
    beginEdit($('.note-area'), '');
  },
  editNoteBody(el, e) {
    if (el.isContentEditable) return;
    const n = note(el.dataset.id);
    beginEdit(el, n.text, offsetAtPoint(el, e.clientX, e.clientY));
  },
  noteBody(el) {
    const n = note(el.dataset.id);
    n.text = el.innerText.replace(/\n$/, '');
    n.updated = Date.now();
    save();
  },
  noteBodyBlur(el) {
    if (rendering) return;
    el.contentEditable = 'false';
    const n = note(el.dataset.id);
    if (n) el.innerHTML = linkify(n.text);
  },
  pinNote(el) {
    const n = note(el.dataset.id);
    n.pinned = !n.pinned;
    update();
  },
  deleteNote(el) {
    snapshot();
    state.notes = state.notes.filter((n) => n.id !== el.dataset.id);
    save();
    go('#/notizen');
    toast('Notiz gelöscht', () => {
      undo();
      update();
    });
  },
});

handlers.swipe.note = (id) => {
  snapshot();
  state.notes = state.notes.filter((n) => n.id !== id);
  update();
  toast('Notiz gelöscht', () => {
    undo();
    update();
  });
};

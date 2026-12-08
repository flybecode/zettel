// Aufgabenliste: Tage als einklappbare Abschnitte, „Irgendwann“, „Erledigt“.

import { defineRoute, defineActions, render, update, toast, openSheet, closeSheet, refreshSheet, rendering } from './core.js';
import {
  state, save, REPEATS, cat, task, openTasks, newTask, placeTask, removeTask,
  complete, restore, snapshot, undo, nextRepeatDay,
} from './store.js';
import {
  $, $$, esc, linkify, firstLine, today, addDays, dayTitle, dayRef, dateWithDay, dateShort,
  offsetAtPoint, caretOffset, beginEdit, autogrow,
} from './util.js';
import { handlers, closeOpenRow } from './gestures.js';
import { I } from './icons.js';

const openNotes = new Set();
let query = '';

const visible = (t) => !state.filter || t.color === state.filter;
const keyOf = (day) => day ?? 'irgendwann';
const rowEl = (id) => $(`.task[data-id="${id}"]`);
const textEl = (id) => $(`.task[data-id="${id}"] .text`);

function dayKeys() {
  const t0 = today();
  const week = Array.from({ length: 7 }, (_, i) => addDays(t0, i));
  const later = [...new Set(state.tasks.filter((t) => !t.done && t.day && t.day > week[6]).map((t) => t.day))].sort();
  return [...week, ...later, null];
}

function laterLabel(t) {
  if (!t.day) return 'Heute';
  if (t.day === today()) return 'Morgen';
  return '+1 Tag';
}

function laterDay(t) {
  if (!t.day) return today();
  return addDays(t.day > today() ? t.day : today(), 1);
}

const checkStyle = (t) => {
  const c = cat(t.color);
  return c ? ` style="--c:${c.hex}"` : '';
};

function noteBlock(t) {
  if (!t.note.trim() && !openNotes.has(t.id)) return '';
  if (!openNotes.has(t.id)) {
    return `<button class="note-prev" data-act="toggleNote" data-id="${t.id}">${I.note}<span>${esc(firstLine(t.note))}</span></button>`;
  }
  return `<div class="note-open">
    <button class="note-prev open" data-act="toggleNote" data-id="${t.id}">${I.note}<span>Notiz</span>${I.chevUp}</button>
    <div class="note-view" data-act="editNote" data-id="${t.id}">${t.note.trim() ? linkify(t.note) : '<span class="ph">Notiz hinzufügen …</span>'}</div>
  </div>`;
}

function taskRow(t) {
  const meta = [];
  if (t.carried) {
    meta.push(`<button class="pill carried" data-act="dismissCarry" data-id="${t.id}">von ${esc(dayRef(t.carried))}${I.x}</button>`);
  }
  if (t.repeat) meta.push(`<span class="pill">${I.repeat}${REPEATS[t.repeat]}</span>`);
  return `<div class="task" data-kind="task" data-id="${t.id}" data-drag data-swipe="both">
    <div class="swipe-bg"><span class="sb-right">${I.arrow}${laterLabel(t)}</span></div>
    <div class="swipe-actions" data-w="150">
      <button class="sa-details" data-act="details" data-id="${t.id}">${I.info}Details</button>
      <button class="sa-delete" data-act="swipeDelete" data-id="${t.id}">${I.trash}Löschen</button>
    </div>
    <div class="swipe-inner">
      <button class="check"${checkStyle(t)} data-act="check" data-id="${t.id}" aria-label="Abhaken"></button>
      <div class="body">
        <div class="text" data-act="edit" data-input="taskText" data-key="taskKey" data-blur="taskBlur" data-id="${t.id}">${esc(t.text)}</div>
        ${meta.length ? `<div class="meta">${meta.join('')}</div>` : ''}
        ${noteBlock(t)}
      </div>
      <button class="info" data-act="details" data-id="${t.id}" aria-label="Details">${I.info}</button>
    </div>
  </div>`;
}

function doneRow(t) {
  return `<div class="task done" data-kind="done" data-id="${t.id}" data-swipe="left">
    <div class="swipe-bg"><span class="sb-left">${I.trash}Löschen</span></div>
    <div class="swipe-inner">
      <button class="check checked"${checkStyle(t)} data-act="uncheck" data-id="${t.id}" aria-label="Zurückholen"></button>
      <div class="body">
        <div class="text">${esc(t.text)}</div>
        <div class="meta"><span class="from">${t.day ? dayTitle(t.day) : 'Irgendwann'}${t.day && !['Heute', 'Morgen', 'Gestern'].includes(dayTitle(t.day)) ? ', ' + dateShort(t.day) : ''}</span></div>
      </div>
    </div>
  </div>`;
}

function section(day) {
  const k = keyOf(day);
  const list = openTasks(day).filter(visible);
  const collapsed = !!state.collapsed[k];
  const t0 = today();
  const sub = !day ? 'ohne Tag' : day === t0 || day === addDays(t0, 1) ? dateWithDay(day) : dateShort(day);
  return `<section class="day${collapsed ? ' collapsed' : ''}${list.length ? '' : ' empty'}${day === t0 ? ' today' : ''}" data-day="${day ?? ''}">
    <div class="day-head" data-act="toggleDay" data-key="${k}">
      <span class="chev">${I.chev}</span><h2>${dayTitle(day)}</h2><span class="sub">${sub}</span>
      <span class="count">${list.length || ''}</span>
      <button class="head-add" data-act="addTask" data-day="${day ?? ''}" aria-label="Neue Aufgabe">${I.plus}</button>
    </div>
    <div class="rows">${list.map(taskRow).join('')}<button class="add-row" data-act="addTask" data-day="${day ?? ''}">${I.plus}Neue Aufgabe</button></div>
  </section>`;
}

function doneSection() {
  const done = state.tasks.filter((t) => t.done && visible(t)).sort((a, b) => b.doneAt - a.doneAt);
  if (!done.length) return '';
  const collapsed = !!state.collapsed.done;
  return `<section class="day done-sec${collapsed ? ' collapsed' : ''}">
    <div class="day-head" data-act="toggleDay" data-key="done">
      <span class="chev">${I.chev}</span><h2>Erledigt</h2><span class="count">${done.length}</span>
    </div>
    <div class="rows">${done.map(doneRow).join('')}</div>
  </section>`;
}

const openCount = () => state.tasks.filter((t) => !t.done && visible(t)).length;

function view() {
  const chips = state.cats.length
    ? `<div class="chips">
        <button class="chip${state.filter ? '' : ' on'}" data-act="filter" data-c="">Alle</button>
        ${state.cats.map((c) => `<button class="chip${state.filter === c.id ? ' on' : ''}" data-act="filter" data-c="${c.id}" style="--c:${c.hex}"><i></i>${esc(c.name)}</button>`).join('')}
      </div>`
    : '';
  return `
    <header class="nav">
      <a class="back" href="#/ordner">${I.back}Ordner</a>
      <span class="nav-title">Aufgaben</span>
      <button class="fertig" data-act="blurAll">Fertig</button>
    </header>
    <h1 class="large">Aufgaben</h1>
    <label class="searchbar">${I.search}<input type="search" placeholder="Suchen" data-input="taskSearch" value="${esc(query)}" enterkeyhint="search"></label>
    ${chips}
    <div id="tasklist">${dayKeys().map(section).join('')}${doneSection()}</div>
    <p class="no-hits">Keine Treffer</p>
    <footer class="toolbar">
      <span></span>
      <span class="tb-count">${countLabel()}</span>
      <button class="tb-btn" data-act="composeTask" aria-label="Neue Aufgabe">${I.compose}</button>
    </footer>`;
}

const countLabel = () => {
  const n = openCount();
  return n ? `${n} offen` : 'Alles erledigt';
};

function applySearch() {
  const q = query.trim().toLowerCase();
  document.body.classList.toggle('searching', !!q);
  let hits = 0;
  $$('#tasklist .task').forEach((row) => {
    const t = task(row.dataset.id);
    const hit = !q || (t && (t.text + '\n' + t.note).toLowerCase().includes(q));
    row.hidden = !hit;
    if (hit) hits++;
  });
  $$('#tasklist section').forEach((s) => {
    s.hidden = !!q && !s.querySelector('.task:not([hidden])');
  });
  $('.no-hits')?.toggleAttribute('hidden', !q || hits > 0);
}

// Zähler aktualisieren, ohne neu zu zeichnen (z. B. wenn beim Verlassen eine leere Aufgabe verschwindet).
function refreshCounts() {
  $$('#tasklist section.day:not(.done-sec)').forEach((s) => {
    const n = s.querySelectorAll('.task').length;
    s.querySelector('.count').textContent = n || '';
    if (!s.classList.contains('today')) s.classList.toggle('empty', !n);
  });
  const c = $('.tb-count');
  if (c) c.textContent = countLabel();
}

function after() {
  applySearch();
  $$('.note-edit').forEach(autogrow);
}

defineRoute(/^#\/aufgaben$/, view, after);

// ---- Bearbeiten direkt in der Liste ----

function editTask(id, off = null) {
  const t = task(id);
  const el = textEl(id);
  if (!t || !el) return;
  rowEl(id).classList.add('editing');
  beginEdit(el, t.text, off);
  el.scrollIntoView({ block: 'nearest' });
}

function renderAndEdit(id, off = null) {
  render();
  editTask(id, off);
}

function addAndEdit(day) {
  if (state.collapsed[keyOf(day)]) state.collapsed[keyOf(day)] = false;
  const t = newTask(day);
  save();
  renderAndEdit(t.id);
}

defineActions({
  edit(el, e) {
    if (el.isContentEditable) return;
    const t = task(el.dataset.id);
    editTask(t.id, offsetAtPoint(el, e.clientX, e.clientY));
  },
  taskText(el) {
    const t = task(el.dataset.id);
    if (t) {
      t.text = el.textContent;
      save();
    }
  },
  taskKey(el, e) {
    const t = task(el.dataset.id);
    if (!t || e.isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const text = el.textContent;
      if (!text.trim()) return el.blur();
      // Wie in Notizen: Return teilt die Zeile, der Rest wandert in eine neue Aufgabe.
      const off = caretOffset(el);
      t.text = text.slice(0, off).trimEnd();
      const n = newTask(t.day ?? null, { after: t.id, text: text.slice(off).trimStart() });
      n.color = t.color;
      save();
      if (!t.text) {
        // Return am Zeilenanfang: leere Zeile darüber, weiter in der aktuellen Aufgabe.
        t.text = n.text;
        n.text = '';
        placeTask(n, t.day ?? null, null, t.id);
        placeTask(t, t.day ?? null, n.id, null);
        save();
        return renderAndEdit(t.id, 0);
      }
      renderAndEdit(n.id, 0);
    } else if (e.key === 'Backspace' && !el.textContent && !t.note.trim()) {
      e.preventDefault();
      let prev = rowEl(t.id).previousElementSibling;
      while (prev && (prev.hidden || !prev.matches('.task'))) prev = prev.previousElementSibling;
      removeTask(t.id);
      save();
      if (prev) renderAndEdit(prev.dataset.id);
      else render();
    }
  },
  taskBlur(el) {
    if (rendering) return;
    el.contentEditable = 'false';
    el.closest('.task')?.classList.remove('editing');
    const t = task(el.dataset.id);
    if (!t) return;
    t.text = el.textContent.trim();
    el.textContent = t.text;
    if (!t.text && !t.note.trim()) {
      removeTask(t.id);
      el.closest('.task').remove();
      refreshCounts();
    }
    save();
  },
  addTask: (el) => addAndEdit(el.dataset.day || null),
  composeTask() {
    query = '';
    addAndEdit(today());
  },
  check(el) {
    const t = task(el.dataset.id);
    if (!t) return;
    snapshot();
    el.classList.add('checked');
    complete(t);
    save();
    const msg = t.repeat ? `Erledigt · wieder ${dayRef(nextRepeatDay({ ...t, day: t.day }))}` : 'Erledigt';
    setTimeout(() => {
      update();
      toast(msg, () => {
        undo();
        update();
      });
    }, 220);
  },
  uncheck(el) {
    const t = task(el.dataset.id);
    if (!t) return;
    restore(t);
    update();
    const row = rowEl(t.id);
    row?.classList.add('flash');
    toast(`Zurück in ${t.day ? dayTitle(t.day) : 'Irgendwann'}`);
  },
  toggleDay(el) {
    const k = el.dataset.key;
    state.collapsed[k] = !state.collapsed[k];
    update();
  },
  dismissCarry(el) {
    const t = task(el.dataset.id);
    t.carried = null;
    update();
  },
  toggleNote(el) {
    const id = el.dataset.id;
    openNotes.has(id) ? openNotes.delete(id) : openNotes.add(id);
    render();
  },
  editNote(el, e) {
    const t = task(el.dataset.id);
    const ta = document.createElement('textarea');
    ta.className = 'note-edit';
    ta.dataset.input = 'noteInput';
    ta.dataset.blur = 'noteBlur';
    ta.dataset.id = t.id;
    ta.rows = 1;
    ta.placeholder = 'Notiz';
    ta.value = t.note;
    const off = offsetAtPoint(el, e.clientX, e.clientY);
    el.replaceWith(ta);
    autogrow(ta);
    ta.focus();
    const pos = off ?? t.note.length;
    ta.setSelectionRange(pos, pos);
  },
  noteInput(el) {
    const t = task(el.dataset.id);
    t.note = el.value;
    save();
    autogrow(el);
  },
  noteBlur(el) {
    if (rendering) return;
    const t = task(el.dataset.id);
    if (!t) return;
    t.note = t.note.trim();
    save();
    // Erst nach dem Tippen neu zeichnen, damit ein Tipp auf eine andere Zeile nicht verloren geht.
    setTimeout(() => !document.body.classList.contains('editing') && render(), 250);
  },
  filter(el) {
    const c = el.dataset.c || null;
    state.filter = state.filter === c ? null : c;
    update();
  },
  taskSearch(el) {
    query = el.value;
    applySearch();
  },
  details: (el) => openDetails(el.dataset.id),
  swipeDelete: (el) => handlers.swipe.task(el.dataset.id, 'left'),
});

// ---- Gesten ----

handlers.drop.task = (id, day, prevId, nextId) => {
  const t = task(id);
  if (!t) return;
  if ((t.day ?? null) !== day && state.collapsed[keyOf(day)]) toast(`Verschoben nach ${dayTitle(day)}`);
  placeTask(t, day, prevId, nextId);
  update();
};

handlers.swipe.task = (id, dir) => {
  const t = task(id);
  if (!t) return;
  snapshot();
  const undoFn = () => {
    undo();
    update();
  };
  if (dir === 'right') {
    const d = laterDay(t);
    placeTask(t, d, openTasks(d).at(-1)?.id, null);
    update();
    toast(`Verschoben nach ${dayTitle(d)}`, undoFn);
  } else {
    removeTask(id);
    update();
    toast('Aufgabe gelöscht', undoFn);
  }
};

handlers.swipe.done = (id) => {
  snapshot();
  removeTask(id);
  update();
  toast('Aufgabe gelöscht', () => {
    undo();
    update();
  });
};


// ---- Details (Bottom-Sheet) ----

let sheetId = null;

function detailsHtml() {
  const t = task(sheetId);
  if (!t) return null;
  const t0 = today();
  const days = [['Heute', t0], ['Morgen', addDays(t0, 1)], ['Irgendwann', '']];
  const other = t.day && t.day !== t0 && t.day !== addDays(t0, 1);
  return `
    <div class="grabber"></div>
    <div class="sheet-head"><span></span><b>Details</b><button class="link" data-act="closeSheet">Fertig</button></div>
    <div class="group">
      <textarea class="sheet-text" rows="1" data-input="sheetText" placeholder="Aufgabe">${esc(t.text)}</textarea>
    </div>
    <h3 class="with-link">Bereich<a href="#/einstellungen">Bearbeiten</a></h3>
    <div class="swatches">
      <button class="swatch none${t.color ? '' : ' on'}" data-act="sheetColor" data-c="" aria-label="Keiner"></button>
      ${state.cats.map((c) => `<button class="swatch${t.color === c.id ? ' on' : ''}" data-act="sheetColor" data-c="${c.id}" style="--c:${c.hex}"><i></i><span>${esc(c.name)}</span></button>`).join('')}
    </div>
    <h3>Tag</h3>
    <div class="seg">
      ${days.map(([l, d]) => `<button class="${(t.day ?? '') === d ? 'on' : ''}" data-act="sheetDay" data-day="${d}">${l}</button>`).join('')}
      <label class="${other ? 'on' : ''}">${other ? dateWithDay(t.day) : 'Datum …'}<input type="date" data-change="sheetDate" value="${t.day ?? ''}"></label>
    </div>
    <h3>Wiederholen</h3>
    <div class="group">
      <select data-change="sheetRepeat">${Object.entries(REPEATS).map(([k, l]) => `<option value="${k}"${(t.repeat || '') === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
    </div>
    <h3>Notiz</h3>
    <div class="group">
      <textarea class="sheet-note" rows="3" data-input="sheetNote" placeholder="Details, Links, Gedanken …">${esc(t.note)}</textarea>
    </div>
    <button class="danger" data-act="sheetDelete">Aufgabe löschen</button>`;
}

function openDetails(id) {
  closeOpenRow();
  document.activeElement?.blur();
  sheetId = id;
  openSheet(detailsHtml);
  $$('#sheet textarea').forEach(autogrow);
}

function moveTo(day) {
  const t = task(sheetId);
  if ((t.day ?? null) === day) return;
  placeTask(t, day, openTasks(day).at(-1)?.id, null);
  update();
  $$('#sheet textarea').forEach(autogrow);
}

defineActions({
  sheetText(el) {
    task(sheetId).text = el.value.replace(/\n/g, ' ');
    autogrow(el);
    save();
    render();
  },
  sheetNote(el) {
    task(sheetId).note = el.value;
    autogrow(el);
    save();
    render();
  },
  sheetColor(el) {
    task(sheetId).color = el.dataset.c || null;
    update();
    $$('#sheet textarea').forEach(autogrow);
  },
  sheetDay: (el) => moveTo(el.dataset.day || null),
  sheetDate(el) {
    if (el.value) moveTo(el.value < today() ? today() : el.value);
  },
  sheetRepeat(el) {
    const t = task(sheetId);
    t.repeat = el.value || null;
    if (t.repeat && !t.day) placeTask(t, today(), openTasks(today()).at(-1)?.id, null);
    update();
    $$('#sheet textarea').forEach(autogrow);
  },
  sheetDelete() {
    snapshot();
    removeTask(sheetId);
    closeSheet();
    update();
    toast('Aufgabe gelöscht', () => {
      undo();
      update();
    });
  },
});

export { refreshSheet };

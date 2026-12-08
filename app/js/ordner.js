// Startübersicht („Ordner“) und Einstellungen (Bereiche, Sicherung).

import { defineRoute, defineActions, update, toast, openSheet, closeSheet } from './core.js';
import { state, PALETTE, cat, addCat, removeCat, replaceAll } from './store.js';
import { $, $$, esc, today } from './util.js';
import { I } from './icons.js';

function ordner() {
  const open = state.tasks.filter((t) => !t.done).length;
  const todayOpen = state.tasks.filter((t) => !t.done && t.day === today()).length;
  return `
    <header class="nav"><span></span><span class="nav-title">Ordner</span><span></span></header>
    <h1 class="large">Ordner</h1>
    <div class="card list">
      <a class="cell" href="#/aufgaben"><span class="ic">${I.checklist}</span><span class="lbl">Aufgaben<small>${todayOpen ? `${todayOpen} für heute` : 'Heute nichts offen'}</small></span><span class="val">${open}</span>${I.chev}</a>
      <a class="cell" href="#/notizen"><span class="ic">${I.folder}</span><span class="lbl">Notizen</span><span class="val">${state.notes.filter((n) => n.text.trim()).length}</span>${I.chev}</a>
    </div>
    <div class="card list">
      <a class="cell" href="#/einstellungen"><span class="ic">${I.gear}</span><span class="lbl">Einstellungen</span>${I.chev}</a>
    </div>`;
}

function einstellungen() {
  const done = state.tasks.filter((t) => t.done).length;
  return `
    <header class="nav"><a class="back" href="#/ordner">${I.back}Ordner</a><span class="nav-title">Einstellungen</span><button class="fertig" data-act="blurAll">Fertig</button></header>
    <h1 class="large">Einstellungen</h1>
    <h3 class="group-title">Bereiche</h3>
    <div class="card list">
      ${state.cats.map((c) => `<button class="cell" data-act="editCat" data-id="${c.id}"><i class="dot" style="--c:${c.hex}"></i><span class="lbl">${esc(c.name)}</span><span class="val">${state.tasks.filter((t) => !t.done && t.color === c.id).length || ''}</span>${I.chev}</button>`).join('')}
      <button class="cell link" data-act="editCat" data-id=""><span class="ic">${I.plus}</span><span class="lbl">Neuer Bereich</span></button>
    </div>
    <p class="group-foot">Bereiche färben den Kreis einer Aufgabe und erscheinen oben in der Aufgabenliste als Filter.</p>
    <h3 class="group-title">Daten</h3>
    <div class="card list">
      <button class="cell link" data-act="exportData">Sicherung exportieren</button>
      <label class="cell link">Sicherung importieren<input type="file" accept="application/json,.json" data-change="importData" hidden></label>
      <button class="cell danger-text" data-act="clearDone"${done ? '' : ' disabled'}>Erledigte löschen (${done})</button>
    </div>
    <p class="group-foot">Alles liegt nur auf diesem iPhone. Exportiere ab und zu eine Sicherung, z. B. in die Dateien-App.</p>`;
}

// Bearbeitungsblatt für einen Bereich. Änderungen gelten erst mit „Fertig“.
let draft = null;

function catSheet() {
  const i = state.cats.findIndex((c) => c.id === draft.id);
  return `
    <div class="grabber"></div>
    <div class="sheet-head"><button class="link plain" data-act="closeSheet">Abbrechen</button><b>${draft.id ? 'Bereich' : 'Neuer Bereich'}</b><button class="link" data-act="catSave">Fertig</button></div>
    <div class="group cat-row">
      <i class="cat-preview" style="--c:${draft.hex}"></i>
      <input class="cat-name" value="${esc(draft.name)}" placeholder="Name, z. B. Sport" data-input="catName" enterkeyhint="done" maxlength="30">
    </div>
    <h3>Farbe</h3>
    <div class="palette">
      ${PALETTE.map((h) => `<button class="pal${h === draft.hex ? ' on' : ''}" data-act="catColor" data-hex="${h}" style="--c:${h}" aria-label="Farbe"></button>`).join('')}
    </div>
    ${draft.id ? `
      <h3>Reihenfolge</h3>
      <div class="seg">
        <button data-act="catMove" data-d="-1"${i === 0 ? ' disabled' : ''}>Nach oben</button>
        <button data-act="catMove" data-d="1"${i === state.cats.length - 1 ? ' disabled' : ''}>Nach unten</button>
      </div>
      <button class="danger" data-act="catDelete">Bereich löschen</button>` : ''}`;
}

defineRoute(/^#\/ordner$/, ordner);
defineRoute(/^#\/einstellungen$/, einstellungen);

defineActions({
  editCat(el) {
    const c = el.dataset.id && cat(el.dataset.id);
    draft = c ? { ...c } : { id: null, name: '', hex: PALETTE.find((h) => !state.cats.some((x) => x.hex === h)) || PALETTE[0] };
    openSheet(catSheet);
    if (!c) $('#sheet .cat-name').focus();
  },
  catName(el) {
    draft.name = el.value;
  },
  catColor(el) {
    draft.hex = el.dataset.hex;
    $$('#sheet .pal').forEach((b) => b.classList.toggle('on', b === el));
    $('#sheet .cat-preview').style.setProperty('--c', draft.hex);
  },
  catSave() {
    const name = draft.name.trim();
    if (!name) return toast('Gib dem Bereich einen Namen');
    if (draft.id) Object.assign(cat(draft.id), { name, hex: draft.hex });
    else addCat(name, draft.hex);
    closeSheet();
    update();
  },
  catDelete() {
    const n = state.tasks.filter((t) => t.color === draft.id).length;
    if (!confirm(`Bereich „${cat(draft.id).name}“ löschen?${n ? ` ${n} Aufgaben verlieren ihre Farbe, bleiben aber erhalten.` : ''}`)) return;
    removeCat(draft.id);
    closeSheet();
    update();
  },
  catMove(el) {
    const i = state.cats.findIndex((c) => c.id === draft.id);
    const j = i + Number(el.dataset.d);
    if (j < 0 || j >= state.cats.length) return;
    [state.cats[i], state.cats[j]] = [state.cats[j], state.cats[i]];
    update();
  },
  async exportData() {
    const name = `zettel-${today()}.json`;
    const file = new File([JSON.stringify(state, null, 1)], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
      } catch {
        /* abgebrochen */
      }
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  async importData(el) {
    const f = el.files?.[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data?.v !== 1 || !Array.isArray(data.tasks) || !Array.isArray(data.notes)) throw new Error('Format');
      if (!confirm(`Sicherung laden? ${data.tasks.length} Aufgaben und ${data.notes.length} Notizen ersetzen alles, was jetzt in der App ist.`)) return;
      replaceAll(data);
      update();
      toast('Sicherung geladen');
    } catch {
      toast('Diese Datei ist keine Zettel-Sicherung');
    } finally {
      el.value = '';
    }
  },
  clearDone() {
    const n = state.tasks.filter((t) => t.done).length;
    if (!n || !confirm(`${n} erledigte Aufgaben endgültig löschen?`)) return;
    state.tasks = state.tasks.filter((t) => !t.done);
    update();
    toast('Erledigte gelöscht');
  },
});

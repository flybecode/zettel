// Startübersicht („Ordner“) und Einstellungen (Bereiche, Sicherung).

import { defineRoute, defineActions, update, toast } from './core.js';
import { state, save, COLORS, replaceAll } from './store.js';
import { esc, today } from './util.js';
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
      ${COLORS.map((c) => `<label class="cell"><i class="dot" style="--c:${c.hex}"></i><input value="${esc(state.areas[c.id])}" placeholder="Ohne Namen" data-change="areaName" data-c="${c.id}" enterkeyhint="done"></label>`).join('')}
    </div>
    <p class="group-foot">Bereiche ohne Namen erscheinen nicht im Filter, die Farbe kannst du trotzdem vergeben.</p>
    <h3 class="group-title">Daten</h3>
    <div class="card list">
      <button class="cell link" data-act="exportData">Sicherung exportieren</button>
      <label class="cell link">Sicherung importieren<input type="file" accept="application/json,.json" data-change="importData" hidden></label>
      <button class="cell danger-text" data-act="clearDone"${done ? '' : ' disabled'}>Erledigte löschen (${done})</button>
    </div>
    <p class="group-foot">Alles liegt nur auf diesem iPhone. Exportiere ab und zu eine Sicherung, z. B. in die Dateien-App.</p>`;
}

defineRoute(/^#\/ordner$/, ordner);
defineRoute(/^#\/einstellungen$/, einstellungen);

defineActions({
  areaName(el) {
    state.areas[el.dataset.c] = el.value.trim();
    if (!state.areas[el.dataset.c] && state.filter === el.dataset.c) state.filter = null;
    save();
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

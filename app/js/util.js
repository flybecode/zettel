// Kleine Helfer: DOM, Text, Datum, Cursor in editierbaren Feldern.

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// Macht Links in (bereits escaptem) Text antippbar.
export const linkify = (s) =>
  esc(s).replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)"'\]]/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);

export const firstLine = (s) => String(s ?? '').trim().split('\n')[0];

// ---- Datum (immer als 'JJJJ-MM-TT' in Ortszeit) ----

const z = (n) => String(n).padStart(2, '0');
export const iso = (d = new Date()) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
export const today = () => iso();
export const parse = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (k, n) => {
  const d = parse(k);
  d.setDate(d.getDate() + n);
  return iso(d);
};
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);

export const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const WD_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MONTHS = ['Jan', 'Feb', 'März', 'Apr', 'Mai', 'Juni', 'Juli', 'Aug', 'Sept', 'Okt', 'Nov', 'Dez'];
export const MONTHS_LONG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

export const dateShort = (k) => {
  const d = parse(k);
  return `${d.getDate()}. ${MONTHS[d.getMonth()]}`;
};
export const dateWithDay = (k) => `${WD_SHORT[parse(k).getDay()]}, ${dateShort(k)}`;

// Überschrift eines Tages: Heute, Morgen, sonst Wochentag.
export function dayTitle(k) {
  if (!k) return 'Irgendwann';
  const diff = daysBetween(today(), k);
  if (diff === 0) return 'Heute';
  if (diff === 1) return 'Morgen';
  if (diff === -1) return 'Gestern';
  return WEEKDAYS[parse(k).getDay()];
}

// Kurzer Name eines Tages im Fließtext, z. B. „gestern“ oder „Mo, 7. Dez“.
export function dayRef(k) {
  if (!k) return 'Irgendwann';
  const diff = daysBetween(today(), k);
  if (diff === 0) return 'heute';
  if (diff === 1) return 'morgen';
  if (diff === -1) return 'gestern';
  return dateWithDay(k);
}

export function timeLabel(ts) {
  const d = new Date(ts);
  if (iso(d) === today()) return `${z(d.getHours())}:${z(d.getMinutes())}`;
  if (iso(d) === addDays(today(), -1)) return 'Gestern';
  return `${z(d.getDate())}.${z(d.getMonth() + 1)}.${String(d.getFullYear()).slice(2)}`;
}

export const longStamp = (ts) => {
  const d = new Date(ts);
  return `${d.getDate()}. ${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()} um ${z(d.getHours())}:${z(d.getMinutes())}`;
};

// ---- Editierbarer Text ----

const probe = document.createElement('div');
probe.contentEditable = 'plaintext-only';
const EDITABLE = probe.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true';

// Position des Cursors (als Zeichenanzahl) an einem Bildschirmpunkt innerhalb von el.
export function offsetAtPoint(el, x, y) {
  let node, off;
  if (document.caretRangeFromPoint) {
    const r = document.caretRangeFromPoint(x, y);
    if (r) [node, off] = [r.startContainer, r.startOffset];
  } else if (document.caretPositionFromPoint) {
    const p = document.caretPositionFromPoint(x, y);
    if (p) [node, off] = [p.offsetNode, p.offset];
  }
  if (!node || !el.contains(node)) return null;
  const pre = document.createRange();
  pre.selectNodeContents(el);
  pre.setEnd(node, off);
  return pre.toString().length;
}

export function caretOffset(el) {
  const sel = getSelection();
  if (!sel.rangeCount) return el.textContent.length;
  const r = sel.getRangeAt(0);
  const pre = document.createRange();
  pre.selectNodeContents(el);
  pre.setEnd(r.startContainer, r.startOffset);
  return pre.toString().length;
}

export function setCaret(el, off) {
  const sel = getSelection();
  const range = document.createRange();
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let n = 0;
  let node;
  while ((node = walk.nextNode())) {
    if (n + node.length >= off) {
      range.setStart(node, off - n);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
      return;
    }
    n += node.length;
  }
  range.selectNodeContents(el);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
}

// Schaltet ein Element in den Bearbeiten-Modus (reiner Text) und setzt den Cursor.
export function beginEdit(el, plain, off = null) {
  el.textContent = plain;
  el.contentEditable = EDITABLE;
  el.focus({ preventScroll: true });
  setCaret(el, off ?? plain.length);
}

export const isEditing = (el) => !!el?.closest?.('[contenteditable="true"],[contenteditable="plaintext-only"],textarea,input,select');

export function autogrow(ta) {
  ta.style.height = 'auto';
  ta.style.height = ta.scrollHeight + 'px';
}

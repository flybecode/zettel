// Gesten auf Zeilen mit data-kind:
//  - lange drücken und ziehen (nur mit data-drag): Reihenfolge und Tag ändern
//  - lange drücken und loslassen: handlers.longTap
//  - waagerecht wischen (data-swipe="both" | "left"): handlers.swipe
//  - Zeilen mit .swipe-actions: kurz nach links wischen lässt die Knöpfe offen stehen
// Die Module tragen ihre Handler pro data-kind in `handlers` ein.

import { isEditing } from './util.js';

export const handlers = { drop: {}, swipe: {}, longTap: {} };

const LONG = 380; // ms bis zum Anheben
const SLOP = 8; // px Bewegung, ab der es kein Tippen mehr ist
let p = null;
let lastTouch = 0;
let suppressUntil = 0;

const swipeLimit = (row) => Math.min(140, row.offsetWidth * 0.35);
// Zeilen mit .swipe-actions bleiben beim kurzen Wischen offen; erst weites Wischen löst direkt aus.
const actionsOf = (row) => row.querySelector('.swipe-actions');
const actionsWidth = (row) => Number(actionsOf(row)?.dataset.w || 0);
const fullLimit = (row) => (actionsOf(row) ? Math.max(row.offsetWidth * 0.62, actionsWidth(row) + 70) : swipeLimit(row));
let openRow = null;

function resetRow(row, animate = true) {
  const inner = row.querySelector('.swipe-inner');
  const acts = actionsOf(row);
  const clear = () => {
    inner.style.transition = '';
    row.classList.remove('swiping', 'sw-left', 'sw-right', 'sw-armed', 'open');
    if (acts) acts.style.width = '';
  };
  inner.style.transition = animate ? 'transform .2s ease' : '';
  inner.style.transform = '';
  if (acts) {
    acts.style.transition = animate ? 'width .2s ease' : '';
    acts.style.width = '0px';
  }
  animate ? setTimeout(clear, 200) : clear();
}

export function closeOpenRow() {
  if (!openRow) return;
  const row = openRow;
  openRow = null;
  if (document.body.contains(row)) resetRow(row);
}

function down(x, y, target, touch) {
  cancel();
  const row = target.closest('[data-kind]');
  if (openRow) {
    if (!document.body.contains(openRow)) openRow = null;
    else if (target.closest('.swipe-actions')) return; // Knopf darf normal angetippt werden
    else if (row !== openRow) {
      // Wie in iOS: Tippen woanders schließt nur die offene Zeile.
      closeOpenRow();
      suppressUntil = Date.now() + 350;
      return;
    }
  }
  if (!row || isEditing(target) || document.body.classList.contains('searching')) return;
  p = { row, kind: row.dataset.kind, x0: x, y0: y, x, y, touch, mode: null, base: row === openRow ? -actionsWidth(row) : 0 };
  if (row !== openRow) p.timer = setTimeout(() => (row.hasAttribute('data-drag') ? startDrag() : longTapOnly()), LONG);
}

function longTapOnly() {
  if (!p || p.mode) return;
  p.mode = 'held';
}

function move(x, y) {
  if (!p) return false;
  p.x = x;
  p.y = y;
  const dx = x - p.x0;
  const dy = y - p.y0;
  if (!p.mode || p.mode === 'held') {
    if (Math.hypot(dx, dy) < SLOP) return false;
    clearTimeout(p.timer);
    if (p.mode !== 'held' && p.row.dataset.swipe && Math.abs(dx) > Math.abs(dy) * 1.3) {
      p.mode = 'swipe';
      p.inner = p.row.querySelector('.swipe-inner');
      p.row.classList.add('swiping');
    } else {
      p = null;
      return false;
    }
  }
  if (p.mode === 'swipe') {
    let ox = p.base + dx;
    if ((p.row.dataset.swipe === 'left' || p.base) && ox > 0) ox = 0;
    p.ox = ox;
    p.inner.style.transition = '';
    p.inner.style.transform = `translateX(${ox}px)`;
    const acts = actionsOf(p.row);
    if (acts) {
      acts.style.transition = '';
      acts.style.width = `${Math.max(0, -ox)}px`;
    }
    p.row.classList.toggle('sw-right', ox > 0);
    p.row.classList.toggle('sw-left', ox < 0);
    p.row.classList.toggle('sw-armed', ox > 0 ? ox > swipeLimit(p.row) : -ox > fullLimit(p.row));
    return true;
  }
  if (p.mode === 'drag') {
    if (Math.hypot(dx, dy) > 4) p.moved = true;
    p.ghost.style.transform = `translateY(${y - p.y0}px) scale(1.02)`;
    place();
    return true;
  }
  return false;
}

function up() {
  if (!p) return;
  clearTimeout(p.timer);
  const cur = p;
  p = null;
  if (cur.mode === 'swipe') endSwipe(cur);
  else if (cur.mode === 'drag') endDrag(cur);
  else if (cur.row === openRow) {
    // Tippen auf die offene Zeile schließt sie wieder.
    suppressUntil = Date.now() + 350;
    closeOpenRow();
  } else if (cur.mode === 'held') {
    suppressUntil = Date.now() + 400;
    handlers.longTap[cur.kind]?.(cur.row.dataset.id);
  }
}

function cancel() {
  if (!p) return;
  clearTimeout(p.timer);
  if (p.mode === 'swipe' || p.mode === 'drag') up();
  p = null;
}

// ---- Wischen ----

function endSwipe(cur) {
  suppressUntil = Date.now() + 400;
  const { row, inner } = cur;
  const ox = cur.ox || 0;
  const acts = actionsOf(row);
  const W = actionsWidth(row);
  inner.style.transition = 'transform .2s ease';
  if (acts) acts.style.transition = 'width .2s ease';
  if (ox > 0 ? ox > swipeLimit(row) : -ox > fullLimit(row)) {
    // Ganz durchgewischt: Aktion sofort ausführen.
    if (openRow === row) openRow = null;
    const dir = ox > 0 ? 'right' : 'left';
    inner.style.transform = `translateX(${ox > 0 ? '' : '-'}100%)`;
    if (acts) acts.style.width = '100%';
    setTimeout(() => handlers.swipe[cur.kind]?.(row.dataset.id, dir), 180);
  } else if (acts && -ox > W / 2) {
    // Halb gewischt: Knöpfe stehen lassen.
    if (openRow && openRow !== row) closeOpenRow();
    openRow = row;
    row.classList.add('open');
    row.classList.remove('sw-armed');
    inner.style.transform = `translateX(${-W}px)`;
    acts.style.width = `${W}px`;
  } else {
    if (openRow === row) openRow = null;
    resetRow(row);
  }
}

// ---- Ziehen ----

function startDrag() {
  if (!p || p.mode || !document.body.contains(p.row)) return;
  getSelection()?.removeAllRanges();
  const { row } = p;
  const r = row.getBoundingClientRect();
  const ghost = row.cloneNode(true);
  ghost.classList.add('ghost');
  ghost.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  document.body.appendChild(ghost);
  requestAnimationFrame(() => ghost.classList.add('lifted'));
  row.classList.add('placeholder');
  document.body.classList.add('dragging');
  Object.assign(p, { mode: 'drag', ghost, top0: r.top, moved: false, scroll0: window.scrollY });
  p.raf = requestAnimationFrame(autoScroll);
}

function clearHighlight() {
  document.querySelectorAll('.drop-hi').forEach((el) => el.classList.remove('drop-hi'));
}

// Schiebt die Platzhalter-Zeile an die Stelle unter dem Finger.
function place() {
  const { row } = p;
  const el = document.elementFromPoint(window.innerWidth / 2, p.y);
  clearHighlight();
  if (!el) return;
  const head = el.closest('.day-head');
  if (head) {
    const sec = head.parentNode;
    if (sec.classList.contains('done-sec')) return;
    const rows = sec.querySelector('.rows');
    if (sec.classList.contains('collapsed')) {
      head.classList.add('drop-hi');
      rows.insertBefore(row, rows.querySelector('.add-row'));
    } else if (rows.firstElementChild !== row) {
      rows.insertBefore(row, rows.firstElementChild);
    }
    return;
  }
  const over = el.closest('[data-kind="task"]');
  if (over && over !== row && !over.classList.contains('ghost')) {
    const r = over.getBoundingClientRect();
    over.parentNode.insertBefore(row, p.y < r.top + r.height / 2 ? over : over.nextSibling);
    return;
  }
  const add = el.closest('.add-row');
  if (add && add.previousElementSibling !== row) add.parentNode.insertBefore(row, add);
}

function autoScroll() {
  if (!p || p.mode !== 'drag') return;
  const edge = 90;
  const bottom = window.innerHeight - 60;
  let v = 0;
  if (p.y < edge) v = -(edge - p.y) / 4;
  else if (p.y > bottom - edge) v = (p.y - (bottom - edge)) / 4;
  if (v) {
    window.scrollBy(0, Math.max(-18, Math.min(18, v)));
    place();
  }
  p.raf = requestAnimationFrame(autoScroll);
}

function endDrag(cur) {
  cancelAnimationFrame(cur.raf);
  suppressUntil = Date.now() + 400;
  clearHighlight();
  const { row, ghost } = cur;
  const hidden = !!row.closest('.collapsed');
  const r = row.getBoundingClientRect();
  ghost.classList.remove('lifted');
  ghost.style.transition = 'transform .16s ease, opacity .16s ease';
  ghost.style.transform = `translateY(${r.top - cur.top0}px)`;
  if (hidden) ghost.style.opacity = '0';
  setTimeout(() => {
    ghost.remove();
    row.classList.remove('placeholder');
    document.body.classList.remove('dragging');
    if (!cur.moved) return handlers.longTap[cur.kind]?.(row.dataset.id);
    const sec = row.closest('section.day');
    const sib = (dir) => {
      let el = row[dir];
      while (el && !el.matches('[data-kind="task"]')) el = el[dir];
      return el?.dataset.id;
    };
    handlers.drop[cur.kind]?.(row.dataset.id, sec.dataset.day || null, sib('previousElementSibling'), sib('nextElementSibling'));
  }, 170);
}

export function initGestures() {
  document.addEventListener(
    'touchstart',
    (e) => {
      lastTouch = Date.now();
      if (e.touches.length === 1) down(e.touches[0].clientX, e.touches[0].clientY, e.target, true);
      else cancel();
    },
    { passive: true },
  );
  document.addEventListener(
    'touchmove',
    (e) => {
      if (p && move(e.touches[0].clientX, e.touches[0].clientY)) e.preventDefault();
    },
    { passive: false },
  );
  document.addEventListener('touchend', up);
  document.addEventListener('touchcancel', cancel);

  // Maus (zum Testen am Mac)
  document.addEventListener('mousedown', (e) => {
    if (e.button === 0 && Date.now() - lastTouch > 800) down(e.clientX, e.clientY, e.target, false);
  });
  document.addEventListener('mousemove', (e) => {
    if (p && !p.touch && move(e.clientX, e.clientY)) e.preventDefault();
  });
  document.addEventListener('mouseup', () => p && !p.touch && up());

  // Nach einer Geste kein zusätzliches Tippen auslösen.
  document.addEventListener(
    'click',
    (e) => {
      if (Date.now() < suppressUntil) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );
  document.addEventListener('contextmenu', (e) => {
    if (e.target.closest('[data-kind]') && !isEditing(e.target)) e.preventDefault();
  });
}

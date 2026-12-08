// Einstieg: Module laden (sie registrieren Routen und Aktionen), Gesten und Router starten.

import { start } from './core.js';
import { initGestures } from './gestures.js';
import './aufgaben.js';
import './notizen.js';
import './ordner.js';

initGestures();
start();

navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.hostname !== 'localhost') {
  navigator.serviceWorker.register('sw.js');
}

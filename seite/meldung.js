// @ts-check
// Kurze Meldung über dem Dock, etwa worauf ein Teil im Entwurf wartet (Variante B des Prototyps). Sie verschwindet nach
// kurzer Zeit von selbst; Bildschirmleser lesen sie vor, weil sie in einem Statusbereich steht.
import { h } from './element.js';

/** So lange bleibt eine Meldung stehen. */
const DAUER_MS = 2400;

/** Der Statusbereich entsteht beim Laden, damit Bildschirmleser schon die erste Meldung bemerken. */
const bereich = h('div', { class: 'meldung', role: 'status' });
document.body.append(bereich);
let ausblenden = 0;

/** Zeigt eine Meldung; eine neue ersetzt die alte. @param {string} text */
export function melden(text) {
  bereich.textContent = text;
  bereich.toggleAttribute('data-sichtbar', true);
  clearTimeout(ausblenden);
  ausblenden = window.setTimeout(() => bereich.removeAttribute('data-sichtbar'), DAUER_MS);
}

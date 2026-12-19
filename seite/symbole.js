// @ts-check
// Die Symbole des Zeichen-Baukastens: Linienzeichnungen auf 24 × 24, ein Pfad je Symbol, aus der mitgelieferten
// Bibliothek in seite/symbole/ (eine Auswahl von Lucide unter deutschen Namen, `npm run symbole`). Bausteine nennen sie
// im Feld `symbol` beim Namen; das Schema kennt genau die Namen aus symbole/namen.js.

import { svg } from './svg.js';
import { SYMBOLDATEN } from './symbole/daten.js';

/** @type {Record<string, string>} */
const DATEN = SYMBOLDATEN;

/** Der Pfad eines Symbols; ein unbekannter Name ergibt einen leeren. @param {string} name */
export const symbolpfad = (name) => (Object.hasOwn(DATEN, name) ? (DATEN[name] ?? '') : '');

/** Das Symbol als kleine Zeichnung; ein unbekannter Name ergibt eine leere. @param {string} name @param {string} [klasse] */
export function symbol(name, klasse = '') {
  const zeichnung = svg('svg', { viewBox: '0 0 24 24', class: `ic ${klasse}`.trim(), 'aria-hidden': 'true' });
  zeichnung.append(svg('path', { d: symbolpfad(name) }));
  return zeichnung;
}

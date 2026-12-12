// @ts-check
// Die Illustrationen des Zeichen-Baukastens: Figuren aus der mitgelieferten Bibliothek in seite/illustrationen/ (eine
// Auswahl der „Open Doodles“ unter deutschen Namen, `npm run illustrationen`). Bausteine nennen sie im Feld `figur` beim
// Namen. Jede besteht aus Flächen in zwei Rollen, Tinte und Akzent, ohne eigene Farben: skizze.css färbt sie nach der
// Darstellung (Bleistift, Tusche, …), gestaltung.css mit den Gestaltungswerten.

import { ILLUSTRATIONSDATEN } from './illustrationen/daten.js';
import { svg } from './svg.js';

/** @type {Record<string, [ausschnitt: string, flaechen: [rolle: string, pfad: string][]]>} */
const DATEN = /** @type {any} */ (ILLUSTRATIONSDATEN);

/**
 * Die Illustration als Zeichnung, die sich in ihre Fläche einpasst; ein unbekannter Name ergibt eine leere.
 * @param {string} name @param {string} titel wofür sie steht, für Vorleseprogramme
 */
export function figurZeichnung(name, titel) {
  const [ausschnitt, flaechen] = Object.hasOwn(DATEN, name) ? (DATEN[name] ?? ['0 0 4 3', []]) : ['0 0 4 3', []];
  const zeichnung = svg('svg', { viewBox: ausschnitt, class: 'k-figurbild', role: 'img', 'aria-label': titel });
  for (const [rolle, pfad] of flaechen) zeichnung.append(svg('path', { d: pfad, class: rolle === 'a' ? 'fig-a' : 'fig-i', 'fill-rule': 'evenodd' }));
  return zeichnung;
}

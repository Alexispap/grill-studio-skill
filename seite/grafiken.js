// @ts-check
// Die gezeichneten Teile der Bausteine `diagramm`, `kennwert`, `landkarte` und `foto`: kleine SVG-Zeichnungen aus den
// Feldern des Bausteins, ohne Farben. skizze.css und gestaltung.css färben sie über ihre Klassen, je nach Darstellung
// (Bleistift, Tusche, …) oder mit den Gestaltungswerten.

import { svg } from './svg.js';

const z = (/** @type {number} */ zahl) => String(Math.round(zahl * 100) / 100);

/**
 * Zahlen als Linienzug auf 100 × `hoehe`, von links nach rechts, die größte oben.
 * @param {number[]} zahlen @param {number} hoehe @param {number} [rand] Luft oben und unten
 * @returns {[number, number][]}
 */
function verlauf(zahlen, hoehe, rand = 3) {
  const [tief, hoch] = [Math.min(0, ...zahlen), Math.max(...zahlen, 0)];
  const spanne = hoch - tief || 1;
  return zahlen.map((zahl, i) => [(i / Math.max(1, zahlen.length - 1)) * 100, rand + (1 - (zahl - tief) / spanne) * (hoehe - 2 * rand)]);
}

const linie = (/** @type {[number, number][]} */ punkte) => 'M' + punkte.map(([x, y]) => `${z(x)} ${z(y)}`).join('L');

/**
 * Linie mit getönter Fläche darunter; sie streckt sich auf die Breite ihres Kastens, der Strich bleibt gleich dünn.
 * @param {number[]} zahlen @param {number} [hoehe]
 */
export function linienbild(zahlen, hoehe = 40) {
  const punkte = verlauf(zahlen, hoehe);
  const bild = svg('svg', { viewBox: `0 0 100 ${hoehe}`, preserveAspectRatio: 'none', class: 'k-linienbild', 'aria-hidden': 'true' });
  bild.append(svg('path', { d: `${linie(punkte)}L100 ${hoehe}L0 ${hoehe}Z`, class: 'gr-flaeche' }), svg('path', { d: linie(punkte), class: 'gr-linie' }));
  return bild;
}

/** Wo der letzte Wert der Linie steht, in Prozent von links und von oben. @param {number[]} zahlen @param {number} [hoehe] */
export function endpunkt(zahlen, hoehe = 40) {
  const [x, y] = verlauf(zahlen, hoehe).at(-1) ?? [100, hoehe / 2];
  return { links: x, oben: (y / hoehe) * 100 };
}

/** Die Anteile als Ring, im Uhrzeigersinn ab oben; je Anteil ein Bogen mit der Klasse `gr-teil t<Nummer>`. @param {number[]} zahlen */
export function ringbild(zahlen) {
  const summe = zahlen.reduce((s, zahl) => s + zahl, 0) || 1;
  const bild = svg('svg', { viewBox: '0 0 42 42', class: 'k-ringbild', 'aria-hidden': 'true' });
  let bisher = 0;
  zahlen.forEach((zahl, i) => {
    const anteil = (zahl / summe) * 100;
    // Umfang 100: Länge und Versatz des Bogens sind seine Prozente. Eine schmale Fuge trennt die Teile.
    const laenge = Math.max(0, anteil - (zahlen.length > 1 ? 1.2 : 0));
    bild.append(svg('circle', { cx: 21, cy: 21, r: 15.9155, class: `gr-teil t${i}`, 'stroke-dasharray': `${z(laenge)} ${z(100 - laenge)}`, 'stroke-dashoffset': z(25 - bisher) }));
    bisher += anteil;
  });
  return bild;
}

/** Die Anteile in ganzen Prozent, die zusammen 100 ergeben. @param {number[]} zahlen */
export function prozente(zahlen) {
  const summe = zahlen.reduce((s, zahl) => s + zahl, 0) || 1;
  const genau = zahlen.map((zahl) => (zahl / summe) * 100);
  const ganz = genau.map(Math.floor);
  const nachRest = genau.map((wert, i) => ({ i, rest: wert - Math.floor(wert) })).sort((a, b) => b.rest - a.rest);
  for (let n = 0, fehlt = 100 - ganz.reduce((s, wert) => s + wert, 0); n < fehlt; n++) {
    const i = nachRest[n % nachRest.length]?.i ?? 0;
    ganz[i] = (ganz[i] ?? 0) + 1;
  }
  return ganz;
}

/** Wo die Markierungen einer Landkarte stehen, in Prozent; an Straßen und Plätzen der gezeichneten Karte. */
export const KARTENORTE = /** @type {const} */ ([[27, 37], [63, 56], [78, 27], [41, 74], [88, 70], [12, 66]]);

/** Ein Stück Stadtplan auf 320 × 180: Fluss, Park, Hauptstraßen und Nebenstraßen. Es füllt seinen Kasten und wird beschnitten. */
export function kartenbild() {
  const bild = svg('svg', { viewBox: '0 0 320 180', preserveAspectRatio: 'xMidYMid slice', class: 'k-kartengrund', 'aria-hidden': 'true' });
  bild.append(
    svg('path', { d: 'M-10 150C40 132 62 160 104 142S168 96 214 104 280 150 330 128V190H-10Z', class: 'gr-wasser' }),
    svg('path', { d: 'M176 12h62a6 6 0 0 1 6 6v36a6 6 0 0 1-6 6h-46a22 22 0 0 1-22-22V18a6 6 0 0 1 6-6Z', class: 'gr-park' }),
    svg('path', { d: 'M20 96h44v26H20zM78 20h34v30H78zM262 78h40v30h-40z', class: 'gr-block' }),
    svg('path', { d: 'M-10 68H330M86-10V132M250-10V118M-10 20H330M150 68V-10M-10 108H96M196 68V104M250 60H330M40 20V68M300 20V68', class: 'gr-strasse nebenstrasse' }),
    svg('path', { d: 'M-10 68C60 66 120 70 200 66S290 60 330 62M86-10C88 40 84 90 90 134M250-10C252 30 246 80 252 120', class: 'gr-strasse' }),
  );
  return bild;
}

/** @typedef {[tag: string, attribute: Record<string, string | number>, klasse: string]} Fotoform */

/** Je Aufnahme eine kleine Szene auf 120 × 80 in vier Tönen: Grund, fern, nah, Licht. @type {Record<string, Fotoform[]>} */
const AUFNAHMEN = {
  landschaft: [
    ['circle', { cx: 86, cy: 24, r: 9 }, 'fo-licht'],
    ['path', { d: 'M-4 62L28 30l16 14 12-10 34 30 34-22v42H-4Z' }, 'fo-fern'],
    ['path', { d: 'M-4 66C18 54 40 60 60 66s44 8 64-4v22H-4Z' }, 'fo-nah'],
  ],
  portraet: [
    ['path', { d: 'M-4 46H124V84H-4Z' }, 'fo-fern'],
    ['path', { d: 'M24 84c0-22 14-34 36-34s36 12 36 34Z' }, 'fo-nah'],
    ['circle', { cx: 60, cy: 32, r: 14 }, 'fo-licht'],
  ],
  produkt: [
    ['path', { d: 'M-4 54H124V84H-4Z' }, 'fo-fern'],
    ['ellipse', { cx: 62, cy: 62, rx: 26, ry: 5 }, 'fo-schatten'],
    ['path', { d: 'M48 60V30a6 6 0 0 1 6-6h1v-8h10v8h1a6 6 0 0 1 6 6v30Z' }, 'fo-nah'],
    ['path', { d: 'M48 36h24v12H48Z' }, 'fo-licht'],
  ],
  stadt: [
    ['circle', { cx: 28, cy: 22, r: 8 }, 'fo-licht'],
    ['path', { d: 'M-4 84V44h14V32h16v20h10V24h18v28h12V38h16v14h10V28h14v24h18v32Z' }, 'fo-fern'],
    ['path', { d: 'M-4 84V60h20V50h14v14h16V46h20v18h12V56h18v10h14V52h14v32Z' }, 'fo-nah'],
  ],
  essen: [
    ['path', { d: 'M-4 -4H124V84H-4Z' }, 'fo-fern'],
    ['circle', { cx: 60, cy: 40, r: 27 }, 'fo-licht'],
    ['circle', { cx: 60, cy: 40, r: 18 }, 'fo-rand'],
    ['path', { d: 'M52 44a9 9 0 1 1 13-9 7 7 0 1 1 3 12Z' }, 'fo-nah'],
    ['path', { d: 'M17 18V62M13 18v12a4 4 0 0 0 8 0V18M103 62V18c-5 4-7 12-7 22h7' }, 'fo-strich'],
  ],
  raum: [
    ['path', { d: 'M-4 58H124V84H-4Z' }, 'fo-fern'],
    ['path', { d: 'M14 12h30v28H14Z' }, 'fo-licht'],
    ['path', { d: 'M29 12v28M14 26h30' }, 'fo-strich'],
    ['path', { d: 'M52 66V50a6 6 0 0 1 6-6h34a6 6 0 0 1 6 6v16h6V52a5 5 0 0 0-10 0v6H56v-6a5 5 0 0 0-10 0v14Z' }, 'fo-nah'],
    ['path', { d: 'M104 30l5-14h-10ZM104 30V66' }, 'fo-strich'],
  ],
};

/**
 * Der Platzhalter eines Fotos: eine Szene je `aufnahme`, die ihren Rahmen füllt und beschnitten wird wie ein echtes Bild.
 * @param {string} aufnahme
 */
export function fotobild(aufnahme) {
  const bild = svg('svg', { viewBox: '0 0 120 80', preserveAspectRatio: 'xMidYMid slice', class: 'k-fotoszene', 'aria-hidden': 'true' });
  for (const [tag, attribute, klasse] of AUFNAHMEN[aufnahme] ?? AUFNAHMEN.landschaft ?? []) bild.append(svg(tag, { ...attribute, class: klasse }));
  return bild;
}

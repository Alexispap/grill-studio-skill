// @ts-check
// Vorschau in Rotstift: vergleicht den Entwurf, wie er gerade aussieht, mit dem Entwurf unter der Option, über der die
// Maus steht (oder die den Fokus hat). Neue und geänderte Teile zeigt die Seite in Rotstift, wegfallende verblassen.

import { alle, blattVon, textteile } from './bausteine.js';

/** @typedef {import('../src/rundendaten.js').Entwurf} Entwurf */
/** @typedef {import('../src/rundendaten.js').Baustein} Baustein */
/** @typedef {import('../src/rundendaten.js').Blatt} Blatt */
/** @typedef {import('../src/rundendaten.js').SteckbriefZeile} SteckbriefZeile */
/** @typedef {'vorschau' | 'faellt-weg'} Vorschauart */
/** @typedef {SteckbriefZeile & { vorschau?: Vorschauart }} VorschauZeile */
/**
 * @typedef {{
 *   bausteine: Baustein[],
 *   art: Map<string, Vorschauart>,
 *   blaetter: Set<Blatt>,
 *   steckbrief: VorschauZeile[],
 * }} Vergleich Was die Seite während der Vorschau zeichnet: der Baum nach der Option, dazu an ihrem alten Platz die
 *   Bausteine, die mit ihr wegfallen; die Art der veränderten (nach ID), die Blätter mit Veränderungen und die
 *   Steckbrief-Zeilen, veränderte mit ihrer Art.
 */

/**
 * @param {Entwurf} vorher der Entwurf, wie er gerade aussieht (mit den gewählten Optionen)
 * @param {Entwurf} nachher derselbe mit der Option der Vorschau
 * @returns {Vergleich}
 */
export function vergleichen(vorher, nachher) {
  /** @type {Map<string, Vorschauart>} */
  const art = new Map();
  const vor = new Map([...alle(vorher.bausteine)].map((stelle) => [stelle.baustein.id, stelle]));
  const nach = new Map([...alle(nachher.bausteine)].map((stelle) => [stelle.baustein.id, stelle]));
  /** @type {Set<Blatt>} */
  const blaetter = new Set();
  /** @param {string} id @param {Vorschauart} wie @param {Baustein} wurzel */
  const merken = (id, wie, wurzel) => {
    art.set(id, wie);
    const blatt = blattVon(wurzel);
    if (blatt) blaetter.add(blatt);
  };
  // Neu oder selbst verändert: Rotstift. Kinder zählen nicht mit, sie stehen für sich.
  for (const [id, { baustein, wurzel }] of nach) {
    const alt = vor.get(id)?.baustein;
    if (alt && gleich({ ...alt, kinder: undefined }, { ...baustein, kinder: undefined })) continue;
    merken(id, 'vorschau', wurzel);
    // Auch ein Satzteil, den es so vorher nicht gab, steht in Rotstift, statt nach seiner Entscheidung.
    const vorher = textteile(alt?.text);
    for (const teil of textteile(baustein.text)) {
      if (typeof teil !== 'string' && teil.id && !vorher.some((v) => gleich(v, teil))) merken(teil.id, 'vorschau', wurzel);
    }
  }
  for (const [id, { wurzel }] of vor) if (!nach.has(id)) merken(id, 'faellt-weg', wurzel);

  /**
   * Die Kinder nach der Option; was es danach nirgends mehr gibt, bleibt hinter seinem bisherigen Vorgänger stehen.
   * @param {Baustein[]} alt @param {Baustein[]} neu @returns {Baustein[]}
   */
  const verschmolzen = (alt, neu) => {
    const ergebnis = neu.map((b) => {
      const vorherige = vor.get(b.id)?.baustein.kinder;
      return b.kinder || vorherige ? { ...b, kinder: verschmolzen(vorherige ?? [], b.kinder ?? []) } : b;
    });
    let platz = 0;
    for (const b of alt) {
      const da = ergebnis.findIndex((x) => x.id === b.id);
      if (da >= 0) platz = da + 1;
      else if (!nach.has(b.id)) ergebnis.splice(platz++, 0, b);
    }
    return ergebnis;
  };
  return { bausteine: verschmolzen(vorher.bausteine, nachher.bausteine), art, blaetter, steckbrief: steckbriefVergleichen(vorher.steckbrief, nachher.steckbrief) };
}

/**
 * Die Zeilen nach der Option in ihrer Reihenfolge, neue in Rotstift. Eine Zeile, die es danach nicht mehr gibt,
 * verblasst an ihrer Stelle, außer eine neue Zeile ihrer Entscheidung im selben Abschnitt steht für sie: Dann ist sie
 * nur anders formuliert. Jede neue Zeile steht für höchstens eine wegfallende.
 * @param {SteckbriefZeile[]} vorher @param {SteckbriefZeile[]} nachher
 * @returns {VorschauZeile[]}
 */
function steckbriefVergleichen(vorher, nachher) {
  /** @param {SteckbriefZeile} z */
  const stelle = (z) => `${z.entscheidung ?? ''}\u0000${z.abschnitt}`;
  /** @param {SteckbriefZeile} z */
  const schluessel = (z) => `${stelle(z)}\u0000${z.text}`;
  /** @type {Map<string, number>} */
  const platzVorher = new Map();
  vorher.forEach((z, i) => platzVorher.has(schluessel(z)) || platzVorher.set(schluessel(z), i));
  const bleibt = new Set(nachher.map(schluessel));
  /** Je Entscheidung und Abschnitt: wie viele neue Zeilen noch für eine wegfallende stehen können. */
  const ersatz = new Map();
  for (const z of nachher) if (!platzVorher.has(schluessel(z))) ersatz.set(stelle(z), (ersatz.get(stelle(z)) ?? 0) + 1);
  /** @param {SteckbriefZeile} z */
  const faelltWeg = (z) => {
    if (bleibt.has(schluessel(z))) return false;
    const frei = ersatz.get(stelle(z)) ?? 0;
    if (frei > 0) ersatz.set(stelle(z), frei - 1);
    return frei === 0;
  };

  /** @type {VorschauZeile[]} */
  const ergebnis = [];
  let i = 0;
  /** @param {number} bis */
  const wegfallendeBis = (bis) => {
    for (; i < bis; i++) {
      const z = /** @type {SteckbriefZeile} */ (vorher[i]);
      if (faelltWeg(z)) ergebnis.push({ ...z, vorschau: 'faellt-weg' });
    }
  };
  for (const z of nachher) {
    const platz = platzVorher.get(schluessel(z));
    if (platz === undefined) {
      ergebnis.push({ ...z, vorschau: 'vorschau' });
      continue;
    }
    if (platz >= i) {
      wegfallendeBis(platz);
      i = platz + 1;
    }
    ergebnis.push(z);
  }
  wegfallendeBis(vorher.length);
  return ergebnis;
}

/** Gleiche Daten, unabhängig von der Reihenfolge der Felder. @param {unknown} a @param {unknown} b @returns {boolean} */
function gleich(a, b) {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  const felderA = Object.entries(a).filter(([, wert]) => wert !== undefined);
  const felderB = Object.entries(b).filter(([, wert]) => wert !== undefined);
  return felderA.length === felderB.length && felderA.every(([name, wert]) => gleich(wert, /** @type {Record<string, unknown>} */ (b)[name]));
}

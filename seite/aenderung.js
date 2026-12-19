// @ts-check
// Die Änderung einer Option gegenüber dem Entwurf (Feld `aenderung` der Rundendaten). Seite und Studio-Server wenden
// sie gleich an: die Seite für Gewählt und die Vorschau in Rotstift, der Server nach dem Abschicken, damit jede gewählte
// Option sofort in Tusche steht, ohne dass Claude gefragt wird.

import { eingefuegt, ersetzt, finden, ohne, ohnePlatz } from './bausteine.js';
import { gestaltungMit } from './gestaltungswerte.js';

/** @typedef {import('../src/rundendaten.js').Entwurf} Entwurf */
/** @typedef {import('../src/rundendaten.js').Entscheidung} Entscheidung */
/** @typedef {import('../src/rundendaten.js').Aenderung} Aenderung */
/** @typedef {import('../src/rundendaten.js').Baustein} Baustein */
/** @typedef {import('../src/rundendaten.js').SteckbriefZeile} SteckbriefZeile */
/** @typedef {{ entscheidung: Entscheidung, option: string }} GewaehlteOption Eine Option mit ihrer ganzen Entscheidung */

/**
 * Die Option, mit der der Entwurf aufgelöst ist: die Empfehlung, bei Zu prüfen die vormarkierte alte Antwort. Sie
 * allein hat keine Änderung. @param {Entscheidung} e
 */
export const imEntwurf = (e) => e.vormarkiert ?? e.empfehlung;

/**
 * Ob der Entwurf eine Option zeigen kann: die, mit der er aufgelöst ist, oder eine Option mit Änderung. Eine andere
 * Option ohne Änderung (etwa aus einem älteren Stand) zeichnet erst die nächste Runde ein.
 * @param {Entscheidung} e @param {string} option
 */
export function zeigbar(e, option) {
  return option === imEntwurf(e) || e.optionen.some((o) => o.key === option && o.aenderung);
}

/**
 * Der Entwurf, wie er mit den gewählten Optionen aussieht: Ihre Änderungen kommen nacheinander dazu, eine Option ohne
 * Änderung lässt ihn, wie er ist. Was zu einer Entscheidung gehört, die mit einer Option gegenstandslos wird, fällt weg.
 * Gestaltungswerte, die eine Option nennt, ersetzen die bisherigen.
 * @param {Entwurf} entwurf
 * @param {GewaehlteOption[]} gewaehlt
 * @returns {Entwurf}
 */
export function entwurfMit(entwurf, gewaehlt) {
  let { bausteine, steckbrief, gestaltung, testlauf } = entwurf;
  for (const { entscheidung, option } of gewaehlt) {
    const auswahl = entscheidung.optionen.find((o) => o.key === option);
    const aenderung = auswahl?.aenderung;
    const probe = auswahl?.probe;
    if (probe && testlauf) testlauf = testlauf.map(step => step.entscheidung === entscheidung.id ? {...probe, entscheidung:entscheidung.id} : step);
    if (!aenderung) continue;
    const gegenstandslos = new Set(aenderung.gegenstandslos ?? []);
    if (gegenstandslos.size) testlauf = testlauf?.filter(s => !s.entscheidung || !gegenstandslos.has(s.entscheidung));
    const faelltWeg = geformtVon(gegenstandslos);
    bausteine = bausteineMit(ohneEntscheidungen(bausteine, gegenstandslos), entscheidung.id, aenderung);
    steckbrief = steckbriefMit(steckbrief.filter((zeile) => !faelltWeg(zeile)), entscheidung.id, aenderung.steckbrief);
    if (gestaltung && aenderung.gestaltung) gestaltung = gestaltungMit(gestaltung, aenderung.gestaltung);
  }
  return { ...entwurf, bausteine, steckbrief, ...(testlauf && {testlauf}), ...(gestaltung && { gestaltung }) };
}

/**
 * Ob ein Teil des Blueprints (Baustein, Satzteil, Steckbrief-Zeile) von einer dieser Entscheidungen geformt ist.
 * @param {ReadonlySet<string>} entscheidungen @returns {(teil: { entscheidung?: string }) => boolean}
 */
export const geformtVon = (entscheidungen) => (teil) => teil.entscheidung !== undefined && entscheidungen.has(teil.entscheidung);

/**
 * Der Baum ohne alles, was eine dieser Entscheidungen geformt hat: ihre Bausteine samt allem darunter und ihre Satzteile.
 * @param {Baustein[]} bausteine @param {ReadonlySet<string>} entscheidungen
 */
export function ohneEntscheidungen(bausteine, entscheidungen) {
  return entscheidungen.size ? ohne(bausteine, geformtVon(entscheidungen), geformtVon(entscheidungen)) : bausteine;
}

/**
 * Entfernte Bausteine fallen samt allem darunter weg, geänderte stehen an ihrem Platz, neue kommen an den Platz, den
 * sie nennen (`in`, `vor`, `nach`), sonst ans Ende. Ein neuer Baustein ohne Entscheidung gehört zur Entscheidung der
 * Option; ein geänderter behält die bisherige und, wenn er selbst keine `kinder` nennt, seine bisherigen Kinder.
 * @param {Baustein[]} bausteine @param {string} id @param {Aenderung} aenderung
 * @returns {Baustein[]}
 */
export function bausteineMit(bausteine, id, aenderung) {
  const entfernt = new Set(aenderung.entfernt ?? []);
  let baum = entfernt.size ? ohne(bausteine, (b) => entfernt.has(b.id)) : bausteine;
  for (const neu of aenderung.geaendert ?? []) {
    baum = ersetzt(baum, neu.id, (alt) => ({
      ...neu,
      ...(!neu.entscheidung && !neu.bestand && alt.entscheidung ? { entscheidung: alt.entscheidung } : {}),
      ...(!neu.entscheidung && !neu.bestand && alt.bestand ? { bestand: alt.bestand } : {}),
      ...(neu.kinder === undefined && alt.kinder ? { kinder: alt.kinder } : {}),
    }));
  }
  for (const eintrag of aenderung.neu ?? []) {
    const { baustein, platz } = ohnePlatz(eintrag);
    const neu = baustein.entscheidung || baustein.bestand ? baustein : { ...baustein, entscheidung: id };
    // Zwei gewählte Optionen bringen denselben Baustein: Der spätere steht an der Stelle des früheren.
    baum = finden(baum, neu.id) ? ersetzt(baum, neu.id, () => neu) : eingefuegt(baum, neu, platz);
  }
  return baum;
}

/**
 * Die Zeilen der Option ersetzen alle Zeilen ihrer Entscheidung und jeder anderen Entscheidung, die sie nennen. Eine
 * neue Zeile steht an der Stelle der ersten bisherigen Zeile ihrer Entscheidung im selben Abschnitt, sonst am Ende
 * ihres Abschnitts; einen neuen Abschnitt beginnt sie am Ende.
 * @param {SteckbriefZeile[]} zeilen @param {string} id @param {SteckbriefZeile[]} ersatz
 * @returns {SteckbriefZeile[]}
 */
function steckbriefMit(zeilen, id, ersatz) {
  const unplatziert = ersatz.map((z) => ({ ...z, entscheidung: z.entscheidung ?? id }));
  const betroffen = new Set([id, ...unplatziert.map((z) => z.entscheidung)]);
  /** @type {SteckbriefZeile[]} */
  const ergebnis = [];
  for (const zeile of zeilen) {
    if (!zeile.entscheidung || !betroffen.has(zeile.entscheidung)) {
      ergebnis.push(zeile);
      continue;
    }
    const hier = unplatziert.filter((z) => z.entscheidung === zeile.entscheidung && z.abschnitt === zeile.abschnitt);
    ergebnis.push(...hier);
    for (const z of hier) unplatziert.splice(unplatziert.indexOf(z), 1);
  }
  for (const zeile of unplatziert) {
    let platz = ergebnis.length;
    for (let i = ergebnis.length - 1; i >= 0; i--) {
      if (ergebnis[i]?.abschnitt === zeile.abschnitt) {
        platz = i + 1;
        break;
      }
    }
    ergebnis.splice(platz, 0, zeile);
  }
  return ergebnis;
}

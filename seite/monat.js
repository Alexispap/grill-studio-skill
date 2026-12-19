// @ts-check
// Rechnet aus einem Monat der Form `2026-10`, was `kalender` und `datumswahl` zum Zeichnen brauchen. Das Studio prüft
// damit auch, ob ein Tag im Monat liegt. Gerechnet wird in Weltzeit, damit das Ergebnis überall dasselbe ist.

const MONATSNAMEN = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const WOCHENTAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/** @param {string} monat */
const zerlegt = (monat) => {
  const [jahr = 1970, nummer = 1] = monat.split('-').map(Number);
  return { jahr, nummer };
};

/** Wie viele Tage der Monat hat. @param {string} monat */
export function tageIm(monat) {
  const { jahr, nummer } = zerlegt(monat);
  return new Date(Date.UTC(jahr, nummer, 0)).getUTCDate();
}

/**
 * Name des Monats mit Jahr, Zahl der Tage und wie viele Felder der Woche vor dem Ersten frei bleiben (Montag zuerst).
 * @param {string} monat
 */
export function monatsraster(monat) {
  const { jahr, nummer } = zerlegt(monat);
  const name = MONATSNAMEN[nummer - 1] ?? '';
  return { name, titel: `${name} ${jahr}`, jahr, tage: tageIm(monat), versatz: (new Date(Date.UTC(jahr, nummer - 1, 1)).getUTCDay() + 6) % 7 };
}

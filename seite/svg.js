// @ts-check
// Kleine Helfer für die Zeichnungen der Seite: Symbole, Inseln und Leitlinien entstehen als SVG.

const NS = 'http://www.w3.org/2000/svg';

/**
 * Ein SVG-Element mit seinen Attributen; `null` lässt ein Attribut weg.
 * @param {string} tag @param {Record<string, string | number | null>} [attribute]
 */
export function svg(tag, attribute = {}) {
  const el = document.createElementNS(NS, tag);
  for (const [name, wert] of Object.entries(attribute)) if (wert !== null) el.setAttribute(name, String(wert));
  return el;
}

/** Ein Linienzug als Pfad, auf Zehntel gerundet. @param {[number, number][]} punkte @param {boolean} [geschlossen] */
export const pfad = (punkte, geschlossen = false) => 'M' + punkte.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + (geschlossen ? 'Z' : '');

// @ts-check

/**
 * Baut ein Element; Texte landen als Textknoten, nie als HTML. Attribute mit dem Wert null fehlen,
 * Funktionen unter `on…` werden zu Ereignis-Hörern.
 * @param {string} tag
 * @param {Record<string, string | null | ((ev: Event) => void)>} attribute
 * @param {(Node | string | null)[]} kinder
 */
export function h(tag, attribute, ...kinder) {
  const el = document.createElement(tag);
  for (const [name, wert] of Object.entries(attribute)) {
    if (typeof wert === 'function') el.addEventListener(name.slice(2), wert);
    else if (wert !== null) el.setAttribute(name, wert);
  }
  for (const kind of kinder) if (kind !== null) el.append(kind);
  return el;
}

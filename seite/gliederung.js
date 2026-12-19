// @ts-check
import { t } from './sprache.js';
// Gliederung links (Variante B): alle aktiven Entscheidungen, nach Abhängigkeit eingerückt, mit Zustand als Symbol und
// einem Zähler. Offenes steht in Handschrift, Entschiedenes in Druckschrift, die aktuelle Frage ist markiert (studio.css).
// Was anklickbar ist, steht als Knopf da; sein Klick geht wie jeder Klick auf eine Entscheidung an verknuepfung.js.
import { h } from './element.js';

/** @typedef {import('../src/gliederung.js').GliederungsEintrag} GliederungsEintrag */
/** @typedef {import('../src/gliederung.js').Entscheidungszustand} Entscheidungszustand */

/** @type {Record<Entscheidungszustand, string>} */
export const ZUSTANDSNAMEN = {
  offen: 'Offen',
  anDerFrontier: 'An der Frontier',
  entschieden: 'Entschieden',
  zuPruefen: 'Zu prüfen',
  zurueckgestellt: 'Zurückgestellt',
  offeneFrage: 'Offene Frage',
};

/**
 * Was sich wieder öffnen lässt: alles Entschiedene, auch was Zu prüfen ist, und eine Offene Frage. Seite und
 * Studio-Server richten sich beide danach. @type {ReadonlySet<Entscheidungszustand>}
 */
export const WIEDEROEFFENBAR = new Set(['entschieden', 'zuPruefen', 'offeneFrage']);

/**
 * Zeigt die Gliederung; ohne Einträge bleibt sie leer und nimmt keinen Platz ein.
 * @param {HTMLElement} ort
 * @param {{ eintraege: GliederungsEintrag[], aktuell: string | null, anklickbar: (id: string) => boolean }} was
 */
export function gliederungZeigen(ort, { eintraege, aktuell, anklickbar }) {
  if (!eintraege.length) return ort.replaceChildren();
  // Wer per Tastatur auf einem Eintrag steht, bleibt dort, obwohl die Einträge neu entstehen.
  const fokus = ort.contains(document.activeElement)
    ? document.activeElement?.closest('[data-entscheidung]')?.getAttribute('data-entscheidung')
    : null;
  const entschieden = eintraege.filter((e) => e.zustand === 'entschieden').length;
  ort.replaceChildren(
    h('div', { class: 'gliederung-kopf' }, h('span', {}, t('Entscheidungen')), h('span', {}, `${entschieden}/${eintraege.length}`)),
    h('ol', {}, ...eintraege.map((e) => eintrag(e, e.id === aktuell, anklickbar(e.id)))),
  );
  if (fokus) /** @type {HTMLElement | null} */ (ort.querySelector(`[data-entscheidung="${CSS.escape(fokus)}"] button`))?.focus();
}

/**
 * Ein Eintrag; seine Tiefe steht für Bildschirmleser in `aria-level`, für die Einrückung in `--tiefe`.
 * @param {GliederungsEintrag} e @param {boolean} aktuell @param {boolean} anklickbar
 */
function eintrag(e, aktuell, anklickbar) {
  const inhalt = [h('span', { class: 'symbol', role: 'img', 'aria-label': t(ZUSTANDSNAMEN[e.zustand]) }), h('span', { class: 'kurz' }, e.kurz)];
  return h(
    'li',
    {
      'data-entscheidung': e.id,
      'data-zustand': e.zustand,
      'aria-level': String(e.tiefe + 1),
      'aria-current': aktuell ? 'true' : null,
      style: `--tiefe:${e.tiefe}`,
    },
    anklickbar ? h('button', { type: 'button' }, ...inhalt) : h('span', {}, ...inhalt),
  );
}

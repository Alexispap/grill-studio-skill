// @ts-check
import { t } from './sprache.js';
// Seitenleiste: Steckbrief, Begriffe und ADRs als Tabs; der Knopf „Steckbrief“ im Kopf klappt sie ein und aus.
// Der Steckbrief folgt derselben Bleistift-Tusche-Logik wie die Produktskizze: Die Darstellung einer Zeile richtet sich
// nach ihrer Entscheidung (studio.js), eine Zeile ohne Entscheidung steht fest in Tusche. Während einer Vorschau tragen
// neue Zeilen und wegfallende ihre Art (vorschau.js).
import { h } from './element.js';

/** @typedef {import('./vorschau.js').VorschauZeile} VorschauZeile */
/** @typedef {import('../src/rundendaten.js').Begriff} Begriff */
/** @typedef {import('../src/rundendaten.js').Adr} Adr */
/** @typedef {import('../src/seitenleiste.js').OffeneFrage} OffeneFrage */
/** @typedef {import('./skizze.js').Darstellung} Darstellung */
/** @typedef {'steckbrief' | 'begriffe' | 'adrs'} Tab */
/**
 * @typedef {{
 *   offen: boolean,
 *   tab: Tab,
 *   vorhaben: string,
 *   idee: string,
 *   steckbrief: VorschauZeile[],
 *   offeneFragen: OffeneFrage[],
 *   begriffe: Begriff[],
 *   adrs: Adr[],
 *   darstellung: (entscheidung: string) => Darstellung,
 *   eigeneAntwort: (entscheidung: string) => string | null,
 *   umschalten: () => void,
 *   tabWaehlen: (tab: Tab) => void,
 * }} Was
 */

/** Wie der Steckbrief eine eigene Antwort zeigt, solange Claude sie nicht eingezeichnet hat. @param {string} text */
export const alsEigeneAntwort = (text) => `${t('Eigene Antwort')}: ${text}`;

/** Überschrift des Abschnitts, den das Studio aus den zweimal zurückgestellten Entscheidungen ergänzt. */
const OFFENE_FRAGEN = 'Offene Fragen';

/**
 * Zeigt die Seitenleiste ein- oder ausgeklappt mit dem gewählten Tab.
 * @param {{ umschalter: HTMLButtonElement, leiste: HTMLElement }} orte
 * @param {Was} was
 */
export function seitenleisteZeigen(orte, was) {
  orte.umschalter.setAttribute('aria-expanded', String(was.offen));
  orte.umschalter.onclick = was.umschalten;
  orte.leiste.classList.toggle('offen', was.offen);

  /** @type {Record<Tab, { name: string, anzahl: number | null, inhalt: () => (Node | null)[] }>} */
  const tabs = {
    steckbrief: { name: t('Steckbrief'), anzahl: null, inhalt: () => steckbrief(was) },
    begriffe: { name: t('Begriffe'), anzahl: was.begriffe.length, inhalt: () => begriffe(was.begriffe) },
    adrs: { name: 'ADRs', anzahl: was.adrs.length, inhalt: () => adrs(was.adrs) },
  };
  const reihe = /** @type {Tab[]} */ (Object.keys(tabs));
  const { tabliste, inhalt } = geruest(orte.leiste);

  // Wer auf einem Tab steht, bleibt auf dem gewählten, obwohl die Tabs neu entstehen.
  const tabHatteFokus = tabliste.contains(document.activeElement);
  tabliste.replaceChildren(
    ...reihe.map((tab, i) => {
      const { name, anzahl } = tabs[tab];
      return h(
        'button',
        {
          role: 'tab',
          id: `leiste-${tab}`,
          'aria-selected': String(tab === was.tab),
          'aria-controls': inhalt.id,
          tabindex: tab === was.tab ? '0' : '-1',
          onclick: () => was.tabWaehlen(tab),
          onkeydown: (ereignis) => {
            const { key: taste } = /** @type {KeyboardEvent} */ (ereignis);
            if (taste !== 'ArrowRight' && taste !== 'ArrowLeft') return;
            ereignis.preventDefault(); // sonst blättern die Pfeiltasten die Fragekarte
            was.tabWaehlen(/** @type {Tab} */ (reihe[(i + (taste === 'ArrowRight' ? 1 : -1) + reihe.length) % reihe.length]));
          },
        },
        name,
        anzahl === null ? null : ' ',
        anzahl === null ? null : h('span', { class: 'anzahl' }, String(anzahl)),
      );
    }),
  );
  if (tabHatteFokus) document.getElementById(`leiste-${was.tab}`)?.focus();

  // Derselbe Tab behält beim Neuzeichnen seine Scrollposition, ein anderer beginnt oben.
  const gleicherTab = inhalt.getAttribute('aria-labelledby') === `leiste-${was.tab}`;
  const scroll = gleicherTab ? inhalt.scrollTop : 0;
  inhalt.setAttribute('aria-labelledby', `leiste-${was.tab}`);
  inhalt.replaceChildren(...tabs[was.tab].inhalt().filter((kind) => kind !== null));
  inhalt.scrollTop = scroll;
}

/**
 * Tab-Liste und Inhalt entstehen nur einmal, damit der Inhalt beim Neuzeichnen nicht an den Anfang springt.
 * @param {HTMLElement} leiste
 */
function geruest(leiste) {
  const tabliste = /** @type {HTMLElement | null} */ (leiste.querySelector('[role=tablist]'));
  const inhalt = /** @type {HTMLElement | null} */ (leiste.querySelector('[role=tabpanel]'));
  if (tabliste && inhalt) return { tabliste, inhalt };
  const neu = {
    tabliste: h('div', { role: 'tablist', class: 'leiste-tabs', 'aria-label': t('Seitenleiste') }),
    inhalt: h('div', { role: 'tabpanel', id: 'leiste-inhalt', class: 'leiste-inhalt' }),
  };
  leiste.replaceChildren(h('div', { class: 'leiste-innen' }, neu.tabliste, neu.inhalt));
  return neu;
}

/**
 * Vorhaben und Idee, dann die Zeilen nach Abschnitten in der Reihenfolge ihrer ersten Zeile, zuletzt die Offenen
 * Fragen. Hat eine Entscheidung eine eigene Antwort, die noch nicht eingezeichnet ist, steht sie einmal an der Stelle
 * der ersten Zeile dieser Entscheidung in Bleistift; die übrigen Zeilen der Entscheidung beruhen auf der Empfehlung,
 * die nicht mehr gilt, und fallen bis zur nächsten Runde weg.
 * @param {Was} was
 */
function steckbrief({ vorhaben, idee, steckbrief, offeneFragen, darstellung, eigeneAntwort }) {
  /** @type {Map<string, HTMLElement[]>} */
  const abschnitte = new Map();
  const eigeneGezeigt = new Set();
  for (const zeile of steckbrief) {
    const eigene = zeile.entscheidung && !zeile.vorschau ? eigeneAntwort(zeile.entscheidung) : null;
    if (eigene !== null && eigeneGezeigt.has(zeile.entscheidung)) continue;
    if (eigene !== null) eigeneGezeigt.add(zeile.entscheidung);
    const art = zeile.vorschau ?? (eigene !== null ? 'eigene-antwort' : zeile.entscheidung ? darstellung(zeile.entscheidung) : 'entschieden');
    const text = eigene !== null ? alsEigeneAntwort(eigene) : zeile.text;
    const zeilen = abschnitte.get(zeile.abschnitt) ?? [];
    zeilen.push(h('li', { 'data-darstellung': art, 'data-entscheidung': zeile.entscheidung ?? null }, text));
    abschnitte.set(zeile.abschnitt, zeilen);
  }
  const offene = offeneFragen.map((o) => h('li', { 'data-darstellung': 'offene-frage', 'data-entscheidung': o.entscheidung }, o.frage));
  if (offene.length) abschnitte.set(t(OFFENE_FRAGEN), offene);
  return [
    h('p', { class: 'leiste-titel' }, vorhaben),
    idee ? h('p', { class: 'leiste-idee' }, idee) : null,
    ...[...abschnitte].map(([abschnitt, zeilen]) => h('section', { class: 'abschnitt' }, h('h3', {}, abschnitt), h('ul', {}, ...zeilen))),
  ];
}

/** @param {Begriff[]} liste */
function begriffe(liste) {
  if (!liste.length) return [leer()];
  return [h('dl', { class: 'begriffe' }, ...liste.map((b) => h('div', {}, h('dt', {}, b.name), h('dd', {}, b.definition))))];
}

/** @param {Adr[]} liste */
function adrs(liste) {
  if (!liste.length) return [leer()];
  return [h('ol', { class: 'adrs' }, ...liste.map((a) => h('li', {}, h('code', {}, a.nummer), h('span', {}, a.titel))))];
}

const leer = () => h('p', { class: 'leer' }, t('Noch keine'));

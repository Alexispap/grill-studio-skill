// @ts-check
import { t } from './sprache.js';
// Der Zeichen-Baukasten (ADR 0002 und 0004): baut aus jedem Baustein der Produktskizze ein Stück der Seite. Kein
// Baustein hat Koordinaten; Flex und Grid in skizze.css ordnen an, Texte brechen um. Jeder Typ aus src/bausteine.ts hat
// hier seine Zeichnung. Schritte, Stufen und Regionen, also den Aufbau der Blätter, setzt skizze.js.
import { textteile } from './bausteine.js';
import { grafikZeichnen } from './grafik.js';
import { endpunkt, fotobild, kartenbild, KARTENORTE, linienbild, prozente, ringbild } from './grafiken.js';
import { figurZeichnung } from './illustrationen.js';
import { inselZeichnung, startwert } from './insel.js';
import { monatsraster, WOCHENTAGE } from './monat.js';
import { svg } from './svg.js';
import { symbol } from './symbole.js';

/** @typedef {import('../src/bausteine.js').Baustein} Baustein */
/** @typedef {import('../src/bausteine.js').Textteil} Textteil */
/** @typedef {'entwurf' | 'gewaehlt' | 'entschieden' | 'zu-pruefen' | 'bestand' | import('./vorschau.js').Vorschauart} Darstellung */
/** @typedef {Node | string | null | undefined | false} Kind */
/** @typedef {{ id: string, entscheidung?: string, bestand?: true }} Teil Ein Baustein oder Satzteil, soweit es für seine Darstellung zählt */
/** @typedef {(teil: Teil) => Darstellung | null} DarstellungVon Wie ein Teil von sich aus dasteht; `null`: wie das, worin er steckt */
/**
 * @typedef {{
 *   darstellung: DarstellungVon,
 *   vorschau: (id: string) => import('./vorschau.js').Vorschauart | null,
 *   nachziehen: (entscheidung: string) => number | null,
 * }} Zeichenweise Wie ein Teil von sich aus dasteht (Bestand, seine Entscheidung); ob die Vorschau gerade ihn selbst
 *   betrifft (neu, verändert, fällt weg); und, falls seine Entscheidung sich gerade in Tusche nachzieht, um wie viele
 *   Millisekunden verzögert.
 */
/**
 * @typedef {{
 *   kinder: (bausteine: Baustein[] | undefined) => HTMLElement[],
 *   inhalt: (bausteine: Baustein[] | undefined) => HTMLElement[],
 *   felder: (bausteine: Baustein[] | undefined) => HTMLElement[],
 *   teile: (text: string | Textteil[] | undefined) => (Node | string)[],
 * }} Werkzeug Was eine Zeichnung für das braucht, was in ihr steckt.
 */

/** Was ein Fenster von Rand zu Rand füllt; alles andere bekommt darin Luft. */
const FLAECHIG = new Set(['kopfzeile', 'bildflaeche', 'teilung', 'spalten', 'chat', 'reiter', 'kacheln', 'navigation', 'fussleiste', 'dialog', 'hinweis']);

/**
 * @param {string} tag @param {string | Record<string, string | null>} attribute Klasse oder Attribute
 * @param {(Kind | Kind[])[]} kinder
 */
export function e(tag, attribute, ...kinder) {
  const el = document.createElement(tag);
  if (typeof attribute === 'string') {
    if (attribute) el.className = attribute;
  } else {
    for (const [name, wert] of Object.entries(attribute)) if (wert !== null) el.setAttribute(name, wert);
  }
  for (const kind of kinder.flat()) if (kind) el.append(kind);
  return el;
}

/** Ein Text, der umbricht. @param {string} text @param {string} [klasse] */
export const T = (text, klasse = '') => e('span', `t ${klasse}`.trim(), text);
/** Ein Stück, das für sich steht: Es überlappt kein anderes. @template {HTMLElement} E @param {E} el @returns {E} */
const stueck = (el) => (el.setAttribute('data-stueck', ''), el);
/** Ein Rahmen: Was in ihm steckt, ragt nicht heraus. @template {HTMLElement} E @param {E} el @returns {E} */
const rahmen = (el) => (el.setAttribute('data-rahmen', ''), el);
/** Der Text eines Bausteins ohne Satzteile. @param {string | Textteil[] | undefined} text */
const klartext = (text) => textteile(text).map((teil) => (typeof teil === 'string' ? teil : teil.text)).join('');

/** Das Zeichen einer Marke: bewusst neutral, das Produkt hat noch kein Logo. @param {number} [groesse] */
function logo(groesse = 18) {
  const zeichen = svg('svg', { viewBox: '0 0 20 20', class: 'k-logo', width: groesse, height: groesse, 'aria-hidden': 'true' });
  zeichen.append(svg('path', { d: 'M3 7l7-3.6L17 7l-7 3.6z' }), svg('path', { d: 'M3 7v1.6l7 8.4 7-8.4V7' }));
  return zeichen;
}

const ampel = () => e('span', 'k-ampel', e('i', ''), e('i', ''), e('i', ''));
/** @param {number} anteil */
const balken = (anteil) => e('div', 'k-balken', e('i', { style: `width:${Math.round(anteil * 100)}%` }));
/** @param {string} name */
const initialen = (name) =>
  name
    .split(/\s+/)
    .map((wort) => wort[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

/** @param {number | undefined} anteil */
const prozent = (anteil) => Math.round((anteil ?? 0) * 100);

/** Das Symbol, mit dem ein Hinweis seinen Status zeigt. @type {Record<string, string>} */
const STATUSSYMBOLE = { info: 'info', erfolg: 'hakenkreis', warnung: 'warnung', fehler: 'achtung' };
/** Die Werkzeuge über dem Blatt eines Editors, in Gruppen; schmal bleiben nur die ersten beiden. */
const WERKZEUGE = [
  ['fett', 'kursiv', 'unterstrichen'],
  ['ueberschrift', 'liste', 'nummeriert'],
  ['zitat', 'link', 'bild'],
];

/**
 * Ein Monat als Raster aus Wochen, Montag zuerst; ein gewählter Tag ist markiert.
 * @param {ReturnType<typeof monatsraster>} monat @param {number} [gewaehlt]
 */
function monatsblatt(monat, gewaehlt) {
  const tage = Array.from({ length: monat.tage }, (_, i) =>
    e('span', { class: i + 1 === gewaehlt ? 'tag an' : 'tag', style: i ? null : `grid-column-start:${monat.versatz + 1}` }, String(i + 1)),
  );
  return e(
    'div',
    'k-monat',
    e('div', 'k-monatskopf', symbol('zurueck'), T(monat.titel, 'k-monatsname'), symbol('weiter')),
    e('div', 'k-monatsraster', wochenNamen().map((name) => e('span', 'wochentag', name)), tage),
  );
}

/** Die Werte eines Umschalters, Reiters oder einer Zoomleiste; der aktive ist markiert. @param {Baustein} b @param {string} [klasse] */
const wahl = (b, klasse = '') => (b.werte ?? []).map((wert) => T(wert, `${klasse}${wert === b.aktiv ? ' an' : ''}`.trim()));

/** @type {Record<string, (b: Baustein, w: Werkzeug) => HTMLElement>} */
const ZEICHNUNGEN = {
  fenster(b, w) {
    const art = b.art ?? 'browser';
    const zusatz = b.zusatz ? T(b.zusatz, 'k-meta') : null;
    let leiste;
    if (art === 'browser') {
      leiste = e('div', 'k-leiste', ampel(), b.titel ? T(b.titel, 'k-tab') : null, b.adresse ? e('span', 'k-adresse', symbol('schloss'), T(b.adresse)) : null, zusatz);
    } else if (art === 'meeting') leiste = e('div', 'k-leiste', symbol('video'), b.titel ? T(b.titel, 'k-fenstertitel') : null, zusatz);
    else if (art === 'handy') leiste = e('div', 'k-leiste', T('9:41'), b.titel ? T(b.titel, 'k-fenstertitel') : e('span', 'k-kerbe'), symbol('mehr'));
    else if (art === 'terminal') leiste = e('div', 'k-leiste', ampel(), symbol('code'), T(b.titel ?? 'Terminal', 'k-fenstertitel'), zusatz);
    else leiste = e('div', 'k-leiste mittig', ampel(), T(b.titel ?? '', 'k-fenstertitel'), zusatz);
    return rahmen(e('section', `k-fenster art-${art}`, stueck(leiste), e('div', 'k-inhalt', w.inhalt(b.kinder))));
  },
  dokument: (b, w) =>
    rahmen(e('div', 'k-dokument', stueck(e('div', 'k-dokumentkopf', T(b.titel ?? '', 'k-h3'), b.zusatz ? T(b.zusatz, 'k-meta') : null)), w.kinder(b.kinder))),
  ausschnitt: (b, w) =>
    rahmen(e('div', 'k-ausschnitt', stueck(e('div', 'k-ausschnittkopf', T(b.titel ?? '', 'k-h4'))), e('div', 'k-inhalt', w.inhalt(b.kinder)))),
  karte(b, w) {
    const kennzahl = b.kennzahl ? e('span', 'k-kennzahl', T(b.kennzahl, 'zahl'), b.zusatz ? T(b.zusatz, 'k-meta') : null) : b.zusatz ? T(b.zusatz, 'k-meta') : null;
    const kopf = b.titel || kennzahl ? stueck(e('div', 'k-kartenkopf', b.titel ? T(b.titel, 'k-h3') : null, kennzahl)) : null;
    return rahmen(e('div', 'k-karte', kopf, w.kinder(b.kinder)));
  },

  kopfzeile: (b, w) =>
    e(
      'div',
      'k-kopfzeile',
      b.marke ? stueck(e('span', 'k-marke', logo(), T(b.marke, 'k-wortmarke'))) : null,
      b.titel ? stueck(T(b.titel, 'k-kopftitel')) : null,
      w.kinder(b.kinder),
    ),
  stapel: (b, w) => e('div', 'k-stapel', w.kinder(b.kinder)),
  reihe: (b, w) => e('div', b.verteilt ? 'k-reihe verteilt' : 'k-reihe', w.kinder(b.kinder)),
  spalten: (b, w) => e('div', 'k-spalten', w.felder(b.kinder)),
  teilung: (b, w) => e('div', 'k-teilung', w.felder(b.kinder)),
  abschnitt: (b, w) =>
    e('div', 'k-abschnitt', e('div', 'k-abschnittkopf', stueck(T(b.titel ?? '', 'k-h4')), b.zusatz ? stueck(T(b.zusatz, 'k-meta')) : null), w.kinder(b.kinder)),
  abstand: () => e('span', 'k-abstand'),
  trenner: (b) => stueck(e('div', 'k-trenner', e('span', 'ln'), b.text ? [T(klartext(b.text)), e('span', 'ln')] : null)),

  ueberschrift: (b) => stueck(e('div', `t k-h${b.ebene ?? 2}`, klartext(b.text))),
  text: (b, w) => stueck(e('p', b.leise ? 't k-p leise' : 't k-p', w.teile(b.text))),
  meta: (b, w) => stueck(e('span', 't k-meta', w.teile(b.text))),
  punkt: (b) =>
    stueck(
      e(
        'div',
        'k-punkt',
        symbol(b.symbol ?? 'haken', b.symbol === 'stern' ? 'voll' : ''),
        e('span', 't', b.wer ? e('b', 'wer', `${b.wer}: `) : null, klartext(b.text)),
      ),
    ),
  zitat: (b) =>
    stueck(e('div', 'k-zitat', T(`„${klartext(b.text)}“`, 'wortlaut'), b.wer || b.zeit ? T([b.wer, b.zeit].filter(Boolean).join(' · '), 'k-meta') : null)),
  verweis: (b) => stueck(T(klartext(b.text), 'k-verweis')),
  code: (b) => stueck(e('div', 't k-code', klartext(b.text))),

  feld(b) {
    const klasse = ['k-eingabe', b.mehrzeilig ? 'mehrzeilig' : '', b.schreibmarke ? 'aktiv' : ''].filter(Boolean).join(' ');
    const eingabe = stueck(
      e('div', klasse, b.symbol ? symbol(b.symbol) : null, T(b.wert ?? b.platzhalter ?? '', b.wert ? '' : 'platzhalter'), b.schreibmarke ? e('i', 'schreibmarke') : null),
    );
    return b.beschriftung ? e('div', 'k-feld', stueck(T(b.beschriftung, 'k-beschriftung')), eingabe) : eingabe;
  },
  button: (b) =>
    stueck(
      e(
        'span',
        ['k-button', b.betont ? 'betont' : '', b.leise ? 'leise' : '', b.klein ? 'klein' : ''].filter(Boolean).join(' '),
        b.symbol ? symbol(b.symbol) : null,
        b.text ? T(klartext(b.text)) : null,
      ),
    ),
  chip: (b) => stueck(e('span', 'k-chip', b.live ? e('i', 'k-livepunkt') : null, b.symbol ? symbol(b.symbol) : null, T(klartext(b.text)))),
  schalter: (b) => stueck(e('div', 'k-schalter', e('span', b.an ? 'k-bahn an' : 'k-bahn', e('i', '')), T(klartext(b.text)))),
  umschalter: (b) => stueck(e('div', 'k-umschalter', wahl(b))),
  reiter: (b) => stueck(e('div', 'k-reiter', wahl(b))),
  zoomleiste: (b) =>
    stueck(
      e(
        'div',
        'k-zoomleiste',
        e('span', 'taste', symbol('minus')),
        wahl(b, 'stufenname'),
        e('span', 'taste', symbol('plus')),
      ),
    ),
  fortschritt: (b) =>
    stueck(
      e(
        'div',
        'k-fortschritt',
        b.text || b.zusatz ? e('div', 'k-fortschrittzeile', T(klartext(b.text), 'k-meta'), b.zusatz ? T(b.zusatz, 'k-meta') : null) : null,
        balken(b.anteil ?? 0),
      ),
    ),
  menue: (b, w) => e('div', 'k-menue', w.kinder(b.kinder)),
  menuepunkt: (b) => stueck(e('span', 'k-menuepunkt', b.symbol ? symbol(b.symbol) : null, T(klartext(b.text)))),

  auswahl(b) {
    const eingabe = stueck(e('div', b.werte ? 'k-eingabe k-auswahl offen' : 'k-eingabe k-auswahl', T(b.wert ?? ''), symbol(b.werte ? 'auf' : 'ab')));
    const liste = b.werte
      ? stueck(e('div', 'k-auswahlliste', b.werte.map((wert) => e('span', wert === b.wert ? 'k-auswahlpunkt an' : 'k-auswahlpunkt', T(wert), wert === b.wert ? symbol('haken') : null))))
      : null;
    return b.beschriftung || liste ? e('div', 'k-feld', b.beschriftung ? stueck(T(b.beschriftung, 'k-beschriftung')) : null, eingabe, liste) : eingabe;
  },
  datumswahl(b) {
    const monat = kalenderMonat(b.monat ?? '');
    const eingabe = stueck(
      e('div', 'k-eingabe', symbol('kalender'), T(b.tag ? `${b.tag}. ${monat.titel}` : (b.platzhalter ?? monat.titel), b.tag ? '' : 'platzhalter')),
    );
    return e('div', 'k-feld', b.beschriftung ? stueck(T(b.beschriftung, 'k-beschriftung')) : null, eingabe, stueck(monatsblatt(monat, b.tag)));
  },
  regler: (b) =>
    stueck(
      e(
        'div',
        'k-regler',
        b.text || b.zusatz ? e('div', 'k-fortschrittzeile', T(klartext(b.text), 'k-reglername'), b.zusatz ? T(b.zusatz, 'k-meta') : null) : null,
        e('div', 'k-schiene', e('i', { style: `width:${prozent(b.anteil)}%` }), e('b', { style: `left:${prozent(b.anteil)}%` })),
      ),
    ),
  dialog: (b, w) =>
    e(
      'div',
      'k-dialogflaeche',
      rahmen(
        e(
          'div',
          'k-dialog',
          stueck(e('div', 'k-dialogkopf', T(b.titel ?? '', 'k-h3'), symbol('kreuz'))),
          b.text ? stueck(e('p', 't k-p leise', klartext(b.text))) : null,
          w.kinder(b.kinder),
        ),
      ),
    ),
  hinweis: (b) =>
    stueck(
      e(
        'div',
        `k-hinweis status-${b.status ?? 'info'}`,
        symbol(STATUSSYMBOLE[b.status ?? 'info'] ?? 'info'),
        e('span', 'k-hinweistext', b.titel ? T(b.titel, 'k-hinweistitel') : null, T(klartext(b.text))),
        b.aktion ? symbol(b.aktion, 'aktion') : null,
      ),
    ),
  leerzustand: (b, w) =>
    e(
      'div',
      'k-leer',
      b.figur ? stueck(e('div', 'k-leerfigur', figurZeichnung(b.figur, b.titel ?? ''))) : stueck(e('span', 'k-leerbild', symbol(b.symbol ?? 'posteingang'))),
      stueck(T(b.titel ?? '', 'k-h3')),
      b.text ? stueck(e('p', 't k-p leise', klartext(b.text))) : null,
      b.kinder?.length ? e('div', 'k-leeraktionen', w.kinder(b.kinder)) : null,
    ),

  navigation: (b, w) => e('nav', 'k-navigation', w.kinder(b.kinder)),
  gruppe: (b, w) => e('div', 'k-gruppe', stueck(T(b.titel ?? '', 'k-h4')), w.kinder(b.kinder)),
  ziel: (b) =>
    stueck(e('span', b.markiert ? 'k-ziel an' : 'k-ziel', b.symbol ? symbol(b.symbol) : null, T(klartext(b.text)), b.zusatz ? e('i', 'k-zaehler', b.zusatz) : null)),
  fussleiste: (b, w) => e('div', 'k-fussleiste', w.kinder(b.kinder)),
  brotkruemel(b) {
    const werte = b.werte ?? [];
    // Schmal bleibt nur der Weg zurück: ein Pfeil und die Ebene darüber.
    return stueck(
      e(
        'div',
        'k-brotkruemel',
        symbol('zurueck', 'zurueck'),
        werte.flatMap((wert, i) => [i ? symbol('weiter', 'weiter') : null, T(wert, i === werte.length - 1 ? 'an' : i === werte.length - 2 ? 'eltern' : '')]),
      ),
    );
  },
  schrittfolge(b) {
    const werte = b.werte ?? [];
    const aktiv = Math.max(0, werte.indexOf(b.aktiv ?? ''));
    return stueck(
      e(
        'ol',
        'k-schrittfolge',
        werte.map((wert, i) => e('li', i < aktiv ? 'fertig' : i === aktiv ? 'an' : '', e('i', 'nr', i < aktiv ? symbol('haken') : String(i + 1)), T(wert))),
      ),
    );
  },

  marke: (b) => stueck(e('span', 'k-marke', logo(), T(klartext(b.text), 'k-wortmarke'))),
  avatar: (b) => stueck(e('span', { class: 'k-avatar', title: b.name ?? null }, T(klartext(b.text)))),
  avatare: (b) =>
    stueck(e('span', 'k-avatare', e('span', 'k-avatarreihe', (b.namen ?? []).map((n) => e('i', '', n))), b.text ? T(klartext(b.text), 'k-meta') : null)),
  liste: (b, w) => e('div', 'k-liste', w.kinder(b.kinder)),
  eintrag: (b) =>
    stueck(
      e(
        'div',
        { class: 'k-eintrag', style: `grid-template-columns:${b.symbol ? 'auto ' : ''}minmax(0,1fr)${b.aktion ? ' auto' : ''}` },
        b.symbol ? e('span', 'k-eintragsymbol', symbol(b.symbol)) : null,
        e('span', 'k-eintragtext', T(b.titel ?? '', 'k-eintragtitel'), b.zusatz ? T(b.zusatz, 'k-meta') : null),
        b.aktion ? symbol(b.aktion) : null,
      ),
    ),
  tabelle(b) {
    const kopf = b.kopf ?? [];
    // Jede Zelle kennt ihre Spalte: Schmal (Blatt Gestaltung, Gerät Handy) steht jede Zeile als Stapel aus Spalte und Wert.
    const zelle = (/** @type {string} */ text, /** @type {number} */ i) => e('span', { class: i ? 't zelle' : 't zelle anfang', 'data-spalte': kopf[i] ?? null }, text);
    const zellen = [...kopf.map((text) => T(text, 'zelle kopf')), ...(b.zeilen ?? []).flatMap((zeile) => zeile.map(zelle))];
    return stueck(e('div', { class: 'k-tabelle', 'data-spalten': String(kopf.length), style: `grid-template-columns:repeat(${Math.max(1, kopf.length)},minmax(0,1fr))` }, zellen));
  },
  ablage: (b) => stueck(e('div', 'k-ablage', symbol('hochladen'), T(b.titel ?? '', 'k-ablagetitel'), b.zusatz ? T(b.zusatz, 'k-meta') : null)),
  datei: (b) =>
    stueck(
      e(
        'div',
        'k-datei',
        e('span', 'k-eintragsymbol', symbol(b.symbol ?? 'datei')),
        e('span', 'k-eintragtext', T(b.titel ?? '', 'k-eintragtitel'), b.zusatz ? T(b.zusatz, 'k-meta') : null),
        b.anteil !== undefined ? balken(b.anteil) : null,
      ),
    ),
  bild: (b) => stueck(e('div', 'k-bild', symbol(b.symbol ?? 'bild'), b.text ? T(klartext(b.text), 'k-meta') : null)),
  bildflaeche(b, w) {
    const kinder = b.kinder ?? [];
    const erste = kinder.findIndex((k) => k.typ === 'insel');
    if (erste < 0) return e('div', 'k-bildflaeche', kinder.length ? e('div', 'k-stapel polster', w.kinder(kinder)) : null);
    const letzte = kinder.map((k) => k.typ).lastIndexOf('insel');
    // Was vor den Inseln steht, liegt über ihnen, was danach kommt, in der Fußzeile der Fläche.
    const [kopf, fuss] = [kinder.slice(0, erste), kinder.slice(letzte + 1)];
    return e(
      'div',
      'k-bildflaeche',
      kopf.length ? e('div', 'k-flaechenkopf', w.kinder(kopf)) : null,
      e('div', 'k-inseln', w.kinder(kinder.slice(erste, letzte + 1))),
      fuss.length ? e('div', 'k-flaechenfuss', w.kinder(fuss)) : null,
    );
  },
  insel(b, w) {
    const kinder = b.kinder ?? [];
    // Menü und Chip schweben über der Insel, alles andere steht unter ihrem Titel; eine kleine Insel zeigt nur Bild und Titel.
    const darueber = kinder.filter((k) => k.typ === 'menue' || k.typ === 'chip');
    const darunter = kinder.filter((k) => !darueber.includes(k));
    const bild = inselZeichnung({ start: startwert(b.id), motiv: b.motiv, entsteht: b.entsteht, name: `Illustration ${b.titel ?? ''}` });
    return e(
      'div',
      ['k-insel', b.markiert ? 'markiert' : '', b.klein ? 'klein' : ''].filter(Boolean).join(' '),
      w.kinder(darueber),
      stueck(e('div', 'k-illustration', bild)),
      e(
        'div',
        'k-inseltext',
        stueck(T(b.titel ?? '', 'k-inseltitel')),
        b.text && !b.klein ? stueck(T(klartext(b.text), 'k-inselaussage')) : null,
        darunter.length && !b.klein ? e('div', 'k-inselinhalt', w.kinder(darunter)) : null,
      ),
    );
  },
  szene: (b) =>
    stueck(
      e(
        'div',
        'k-szene',
        b.figur
          ? e('div', 'k-figurflaeche', figurZeichnung(b.figur, b.titel ?? ''))
          : e('div', 'k-illustration', inselZeichnung({ start: startwert(b.id), motiv: b.motiv, name: b.titel ?? '' })),
        T(b.titel ?? '', 'k-szenentitel'),
      ),
    ),
  chat: (b, w) =>
    e(
      'div',
      'k-chat',
      b.titel || b.zusatz ? stueck(e('div', 'k-chatkopf', T(b.titel ?? 'Chat', 'name'), b.zusatz ? T(b.zusatz, 'k-meta') : null)) : null,
      e('div', 'k-nachrichten', w.kinder(b.kinder)),
      b.eingabe ? stueck(e('div', 'k-chateingabe', T(b.eingabe))) : null,
    ),
  blase: (b, w) =>
    e(
      'div',
      b.betont ? 'k-blase betont' : 'k-blase',
      stueck(e('div', 'k-blasenkopf', b.betont ? logo(14) : null, T(b.wer ?? '', 'name'), b.zeit ? T(b.zeit, 'k-meta') : null)),
      w.kinder(b.kinder),
    ),
  kacheln: (b, w) => e('div', 'k-kacheln', w.kinder(b.kinder)),
  kachel: (b) =>
    stueck(
      e(
        'div',
        b.betont ? 'k-kachel betont' : 'k-kachel',
        b.betont ? logo(22) : e('span', 'k-avatar', T(b.text ? klartext(b.text) : initialen(b.name ?? ''))),
        T(b.name ?? '', 'k-kachelname'),
      ),
    ),

  diagramm(b) {
    const zahlen = b.zahlen ?? [];
    const namen = b.beschriftungen ?? [];
    const hoechste = Math.max(...zahlen, 0) || 1;
    /** @type {HTMLElement} */
    let bild;
    if (b.form === 'kreis') {
      const anteile = prozente(zahlen);
      bild = e(
        'div',
        'k-kreis',
        e('div', 'k-ring', ringbild(zahlen)),
        e('div', 'k-legende', zahlen.map((_, i) => e('span', 'k-legendenzeile', e('i', `gr-tupfer t${i}`), T(namen[i] ?? `${i + 1}`), e('b', 'k-anteil', `${anteile[i]} %`)))),
      );
    } else if (b.form === 'linie') {
      const ende = endpunkt(zahlen);
      bild = e(
        'div',
        'k-linie',
        e('div', 'k-verlauf', linienbild(zahlen), e('i', { class: 'k-endpunkt', style: `left:${ende.links}%;top:${ende.oben}%` })),
        namen.length ? e('div', 'k-achse', [namen[0], namen.at(-1)].map((name) => T(name ?? ''))) : null,
      );
    } else {
      bild = e(
        'div',
        { class: namen.length ? 'k-saeulen benannt' : 'k-saeulen', style: `grid-template-columns:repeat(${zahlen.length},minmax(0,1fr))` },
        zahlen.map((zahl, i) => e('span', zahl === hoechste ? 'k-saeule spitze' : 'k-saeule', e('i', { style: `--h:${(zahl / hoechste).toFixed(3)}` }), namen[i] ? T(namen[i] ?? '') : null)),
      );
    }
    const kopf = b.titel || b.zusatz ? e('div', 'k-diagrammkopf', b.titel ? T(b.titel, 'k-h4') : null, b.zusatz ? T(b.zusatz, 'k-meta') : null) : null;
    return stueck(e('div', `k-diagramm form-${b.form ?? 'balken'}`, kopf, bild));
  },
  kennwert: (b) =>
    stueck(
      e(
        'div',
        'k-kennwert',
        T(b.titel ?? '', 'k-kennwerttitel'),
        e(
          'div',
          'k-kennwertzeile',
          T(b.kennzahl ?? '', 'zahl'),
          b.zusatz || b.trend ? e('span', `k-trend ${b.trend ?? 'gleich'}`, b.trend && b.trend !== 'gleich' ? symbol(b.trend === 'auf' ? 'trendauf' : 'trendab') : null, b.zusatz ? T(b.zusatz) : null) : null,
        ),
        b.zahlen ? linienbild(b.zahlen, 24) : null,
      ),
    ),
  landkarte(b) {
    const orte = b.orte ?? [];
    const marke = (/** @type {string} */ ort, /** @type {number} */ i) => e('i', ort === b.aktiv ? 'k-ortsmarke an' : 'k-ortsmarke', e('b', '', String(i + 1)));
    return stueck(
      e(
        'div',
        'k-landkarte',
        e(
          'div',
          'k-kartenbild',
          kartenbild(),
          orte.map((ort, i) => e('span', { class: 'k-nadel', style: `left:${KARTENORTE[i]?.[0] ?? 50}%;top:${KARTENORTE[i]?.[1] ?? 50}%` }, marke(ort, i))),
        ),
        e('div', 'k-orte', orte.map((ort, i) => e('span', ort === b.aktiv ? 'k-ort an' : 'k-ort', marke(ort, i), T(ort)))),
      ),
    );
  },
  logo(b) {
    const name = b.name ?? '';
    return stueck(
      e(
        'span',
        b.klein ? 'k-logomarke klein' : 'k-logomarke',
        e('span', `k-signet form${startwert(name) % 3}`, e('b', '', initialen(name) || '?')),
        e('span', 'k-logotext', T(name, 'k-logoname'), b.zusatz ? T(b.zusatz, 'k-meta') : null),
      ),
    );
  },
  // Die Fläche .k-fotobild hat ein festes Seitenverhältnis und beschneidet, was in ihr steckt: Heute ist das die
  // gezeichnete Szene, später kann dort ein Bild aus einer Datei stehen, ohne dass sich an der Anordnung etwas ändert.
  foto: (b) =>
    stueck(e('figure', `k-foto format-${b.format ?? 'quer'}`, e('div', 'k-fotobild', fotobild(b.aufnahme ?? 'landschaft')), b.text ? e('figcaption', 't k-meta', klartext(b.text)) : null)),
  illustration: (b) =>
    stueck(
      e(
        'figure',
        b.klein ? 'k-figur klein' : 'k-figur',
        e('div', 'k-figurflaeche', figurZeichnung(b.figur ?? '', klartext(b.text) || `Illustration ${b.figur ?? ''}`)),
        b.text ? e('figcaption', 't k-meta', klartext(b.text)) : null,
      ),
    ),
  // Die freie Grafik (ADR 0006) steht nur in ihrem Rahmen: Er hat ein festes Seitenverhältnis und beschneidet, was
  // über ihn hinausginge. Gezeichnet wird aus dem geprüften Baum, nie aus dem Text selbst.
  grafik: (b) =>
    stueck(
      e(
        'figure',
        `k-grafik format-${b.format ?? 'quer'}`,
        e('div', 'k-grafikrahmen', grafikZeichnen(b.zeichnung, klartext(b.text) || t('Grafik'))),
        b.text ? e('figcaption', 't k-meta', klartext(b.text)) : null,
      ),
    ),

  kalender(b, w) {
    const monat = kalenderMonat(b.monat ?? '');
    const termine = b.kinder ?? [];
    // Leere Felder vor dem Ersten und nach dem Letzten füllen die Wochen auf, damit das Raster geschlossen ist.
    const leer = (/** @type {number} */ anzahl) => Array.from({ length: anzahl }, () => e('div', 'k-tag leer'));
    const zellen = Array.from({ length: monat.tage }, (_, i) => {
      const tag = i + 1;
      const seine = termine.filter((termin) => termin.tag === tag);
      return e(
        'div',
        ['k-tag', seine.length ? 'belegt' : '', tag === b.tag ? 'heute' : ''].filter(Boolean).join(' '),
        e('span', 'k-tagkopf', e('b', 'k-tagzahl', String(tag)), e('i', 'k-wochentag', wochenNamen()[(monat.versatz + i) % 7] ?? '')),
        seine.length ? e('div', 'k-termine', w.kinder(seine)) : null,
      );
    });
    return e(
      'div',
      'k-kalender',
      stueck(e('div', 'k-kalenderkopf', T(monat.titel, 'k-h3'), e('span', 'k-blaettern', symbol('zurueck'), symbol('weiter')))),
      e('div', 'k-wochentage', wochenNamen().map((name) => e('span', '', name))),
      e('div', 'k-tage', leer(monat.versatz), zellen, leer((7 - ((monat.versatz + monat.tage) % 7)) % 7)),
    );
  },
  termin: (b) => stueck(e('div', b.betont ? 'k-termin betont' : 'k-termin', b.zeit ? e('span', 'k-terminzeit', b.zeit) : null, T(b.titel ?? ''))),
  kanban: (b, w) => e('div', 'k-kanban', w.kinder(b.kinder)),
  bahn: (b, w) =>
    e(
      'section',
      'k-tafelbahn',
      stueck(e('div', 'k-bahnkopf', T(b.titel ?? '', 'k-h4'), b.zusatz ? e('i', 'k-zaehler', b.zusatz) : null)),
      e('div', 'k-zettelstapel', w.kinder(b.kinder)),
    ),
  zettel: (b) =>
    stueck(
      e(
        'div',
        b.markiert ? 'k-zettel markiert' : 'k-zettel',
        T(b.titel ?? '', 'k-zetteltitel'),
        b.zusatz || b.wer || b.symbol
          ? e('div', 'k-zettelfuss', b.symbol ? symbol(b.symbol) : null, b.zusatz ? T(b.zusatz, 'k-meta') : null, b.wer ? e('span', 'k-avatar klein', T(b.wer)) : null)
          : null,
      ),
    ),
  zeitstrahl: (b, w) => e('ol', 'k-zeitstrahl', w.kinder(b.kinder)),
  ereignis: (b) =>
    stueck(
      e(
        'li',
        b.betont ? 'k-ereignis betont' : 'k-ereignis',
        e('i', 'k-ereignispunkt', b.symbol ? symbol(b.symbol) : null),
        e(
          'div',
          'k-ereignistext',
          e('div', 'k-ereigniskopf', T(b.titel ?? '', 'k-eintragtitel'), b.zeit ? T(b.zeit, 'k-meta') : null),
          b.text ? e('p', 't k-p leise', klartext(b.text)) : null,
        ),
      ),
    ),
  editor: (b, w) =>
    rahmen(
      e(
        'div',
        'k-editor',
        stueck(
          e(
            'div',
            'k-werkzeuge',
            b.titel ? T(b.titel, 'k-werkzeugtitel') : null,
            WERKZEUGE.map((gruppe, i) => e('span', i > 1 ? 'k-werkzeuggruppe breit' : 'k-werkzeuggruppe', gruppe.map((name, j) => symbol(name, i + j ? '' : 'an')))),
          ),
        ),
        e('div', 'k-blatt', w.kinder(b.kinder)),
      ),
    ),
  abspieler(b) {
    const lauf = e('div', 'k-lauf', balken(b.anteil ?? 0), b.zeit ? T(b.zeit, 'k-meta') : null);
    const taste = e('i', 'k-abspieltaste', symbol('abspielen', 'voll'));
    if (b.video) {
      return stueck(
        e(
          'div',
          'k-abspieler video',
          e('div', 'k-buehne', taste, e('div', 'k-videoleiste', symbol('pause', 'voll'), lauf, symbol('lautstaerke'), symbol('vollbild'))),
          e('div', 'k-spur', T(b.titel ?? '', 'k-eintragtitel'), b.zusatz ? T(b.zusatz, 'k-meta') : null),
        ),
      );
    }
    return stueck(
      e(
        'div',
        'k-abspieler',
        e('span', 'k-cover', symbol('musik')),
        e('div', 'k-spur', T(b.titel ?? '', 'k-eintragtitel'), b.zusatz ? T(b.zusatz, 'k-meta') : null, lauf),
        e('span', 'k-tasten', symbol('zurueckspringen', 'voll'), taste, symbol('vorspringen', 'voll')),
      ),
    );
  },
  preistabelle: (b, w) => e('div', 'k-preise', w.kinder(b.kinder)),
  tarif: (b, w) =>
    rahmen(
      e(
        'div',
        b.betont ? 'k-tarif betont' : 'k-tarif',
        stueck(
          e(
            'div',
            'k-tarifkopf',
            T(b.titel ?? '', 'k-h3'),
            e('span', 'k-kennzahl', T(b.kennzahl ?? '', 'zahl'), b.zusatz ? T(b.zusatz, 'k-meta') : null),
            b.text ? e('p', 't k-p leise', klartext(b.text)) : null,
          ),
        ),
        w.kinder(b.kinder),
      ),
    ),

  knoten: (b, w) =>
    e(
      'div',
      'k-knoten',
      stueck(e('div', 'k-knotenkopf', symbol(b.symbol ?? 'ebenen'), T(b.titel ?? '', 'k-knotentitel'))),
      b.kinder?.length ? e('ul', 'k-zeilen', w.kinder(b.kinder)) : null,
    ),
  zeile: (b) => stueck(e('li', 't k-zeile', klartext(b.text))),
  beispiel: (b) => stueck(e('div', 'k-beispiel', symbol(b.symbol ?? 'weiter', b.symbol === 'stern' ? 'voll' : ''), T(klartext(b.text)))),
};

/**
 * Zeichnet einen Baustein samt allem, was unter ihm hängt. Jedes Stück trägt seine Kennung (`data-baustein`), seine
 * Darstellung und, wenn es selbst eine nennt, seine Entscheidung; so greifen Verknüpfung, Vorschau und Leitlinien zu.
 * Ein Typ, den der Baukasten nicht kennt (etwa aus einem neueren Stand), bleibt weg.
 * @param {Baustein} b @param {Darstellung} geerbt die Darstellung dessen, worin er steckt
 * @param {Zeichenweise} weise
 * @returns {HTMLElement | null}
 */
export function bausteinZeichnen(b, geerbt, weise) {
  const zeichnung = ZEICHNUNGEN[b.typ];
  if (!zeichnung) return null;
  // Was unter ihm hängt, steht wie er selbst ohne Vorschau: Ändert die Vorschau nur ihn, bleiben seine Kinder, wie sie sind.
  const art = weise.darstellung(b) ?? geerbt;
  /** @param {Baustein[] | undefined} bausteine */
  const kinder = (bausteine) => (bausteine ?? []).flatMap((kind) => bausteinZeichnen(kind, art, weise) ?? []);
  /** @param {Baustein} kind @param {HTMLElement} el */
  const mitLuft = (kind, el) => (kind.typ === 'stapel' ? (el.classList.add('polster'), el) : FLAECHIG.has(kind.typ) ? el : null);
  const el = zeichnung(b, {
    kinder,
    // Flächiges füllt von Rand zu Rand; was dazwischen lose steht, kommt zusammen in einen Stapel mit Luft.
    inhalt(bausteine) {
      /** @type {HTMLElement[]} */
      const ergebnis = [];
      /** @type {HTMLElement | null} */
      let lose = null;
      for (const kind of bausteine ?? []) {
        const stueckDesKinds = bausteinZeichnen(kind, art, weise);
        if (!stueckDesKinds) continue;
        const flaeche = mitLuft(kind, stueckDesKinds);
        if (flaeche) {
          ergebnis.push(flaeche);
          lose = null;
        } else {
          if (!lose) ergebnis.push((lose = e('div', 'k-stapel polster')));
          lose.append(stueckDesKinds);
        }
      }
      return ergebnis;
    },
    // Jedes Kind ist ein eigenes Feld (Spalte, Hauptfläche, Seitenleiste).
    felder: (bausteine) =>
      (bausteine ?? []).flatMap((kind) => {
        const stueckDesKinds = bausteinZeichnen(kind, art, weise);
        return stueckDesKinds ? [mitLuft(kind, stueckDesKinds) ?? e('div', 'k-stapel polster', stueckDesKinds)] : [];
      }),
    teile: (text) =>
      textteile(text).map((teil) => {
        if (typeof teil === 'string') return teil;
        const satzteil = e('span', 't satzteil', teil.text);
        if (teil.id) auszeichnen(satzteil, { id: teil.id, ...(teil.entscheidung && { entscheidung: teil.entscheidung }) }, art, weise);
        return satzteil;
      }),
  });
  auszeichnen(el, b, geerbt, weise);
  return el;
}

/**
 * Kennung, Darstellung, Entscheidung und Bestand an einem Stück; zieht sich seine Entscheidung gerade in Tusche nach,
 * auch das. Die Vorschau geht vor: Was sie selbst betrifft, steht in Rotstift oder verblasst.
 * @param {HTMLElement} el @param {Teil} teil
 * @param {Darstellung} geerbt @param {Zeichenweise} weise
 */
export function auszeichnen(el, teil, geerbt, weise) {
  const art = weise.vorschau(teil.id) ?? weise.darstellung(teil) ?? geerbt;
  el.dataset.baustein = teil.id;
  el.dataset.darstellung = art;
  if (teil.bestand) el.dataset.bestand = '';
  if (!teil.entscheidung) return;
  el.dataset.entscheidung = teil.entscheidung;
  const verzoegerung = art === 'entschieden' ? weise.nachziehen(teil.entscheidung) : null;
  if (verzoegerung !== null) {
    el.classList.add('nachziehen');
    el.style.setProperty('--verzoegerung', `${verzoegerung}ms`);
  }
}

function wochenNamen() {
  return document.documentElement.lang === 'en' ? ['Mo','Tu','We','Th','Fr','Sa','Su'] : WOCHENTAGE;
}
/** @param {string} monat */
function kalenderMonat(monat) {
  const raster = monatsraster(monat);
  if (document.documentElement.lang !== 'en') return raster;
  const date = new Date(monat + '-01T00:00:00Z');
  if (Number.isFinite(date.getTime())) raster.titel = date.toLocaleString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'});
  return raster;
}

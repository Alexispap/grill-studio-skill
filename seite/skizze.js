// @ts-check
import { t } from './sprache.js';
// Produktskizze als annotiertes Storyboard: Tabs der Blätter, das gewählte Blatt und die Legende. Das Blatt Screens zeigt
// die Nutzerreise als nummerierte Schritte, je mit Titel, einem Satz, dem passenden Fenster und den Entscheidungen am
// Rand; das Blatt Architektur den Weg der Daten als Zeitleiste. Claude liefert Bäume aus Bausteinen ohne Positionen
// (ADR 0004); baukasten.js zeichnet die Bausteine, skizze.css ordnet sie an, leitlinien.js zieht nach dem Layout die
// Linien zu den Entscheidungen. Das Blatt Gestaltung zeigt ein Fenster gestaltet und das Stilblatt (gestaltung.js).
import { auszeichnen, bausteinZeichnen, e, T } from './baukasten.js';
import { alle, blattVon, entscheidungenAn, textteile } from './bausteine.js';
import { gestaltungZeigen } from './gestaltung.js';
import { leitlinienZeichnen } from './leitlinien.js';

/** @typedef {import('../src/rundendaten.js').Baustein} Baustein */
/** @typedef {import('../src/rundendaten.js').Blatt} Blatt */
/** @typedef {import('../src/rundendaten.js').Entwurf} Entwurf */
/** @typedef {import('./baukasten.js').Darstellung} Darstellung */
/** @typedef {{ seit: number, entscheidungen: Set<string> }} Nachziehen Entscheidungen, deren Teile sich gerade in Tusche nachziehen */

/** Gestaffelt um diese Zeit zieht sich Teil für Teil nach; Dauer und Linienform stehen in skizze.css (.nachziehen). */
const STAFFEL_MS = 70;
/** Länger als diese Zeit dauert die ganze Staffel nie, auch bei sehr vielen Teilen. */
const GANZE_STAFFEL_MS = 1400;
/** So lange nach seinem Start ist ein Teil fertig nachgezogen: Umriss 0,8 s, danach blendet die Tusche ein (skizze.css). */
const FERTIG_MS = 1200;

/** @type {Record<Blatt, string>} */
const BLATTNAMEN = { screens: 'Screens', architektur: 'Architektur', gestaltung: 'Gestaltung' };

const LEGENDE = /** @type {const} */ ([
  ['entschieden', 'Entschieden'],
  ['gewaehlt', 'Gewählt'],
  ['entwurf', 'Entwurf'],
  ['bestand', 'Bestand'],
  ['vorschau', 'Vorschau'],
  ['zu-pruefen', 'Zu prüfen'],
]);

/**
 * Was zuletzt gezeichnet wurde, je Zeichenfläche: Ändert sich nichts daran, bleibt das Blatt stehen.
 * @type {WeakMap<HTMLElement, { kennzeichen: string, blatt: Blatt, beobachter?: ResizeObserver }>}
 */
const gezeichnet = new WeakMap();

/**
 * Zeigt Tabs, Blatt und Legende; ohne Entwurf bleibt alles leer. Die Tabs der `vorschauBlaetter` außer dem sichtbaren
 * tragen eine Markierung: Dort ändert die Vorschau etwas.
 * @param {{ tabs: HTMLElement, flaeche: HTMLElement }} orte
 * @param {{
 *   entwurf: Entwurf | null,
 *   produkt?: () => HTMLElement,
 *   alteFassung: boolean,
 *   blatt: Blatt | null,
 *   darstellung: import('./baukasten.js').DarstellungVon,
 *   vorschau: (id: string) => import('./vorschau.js').Vorschauart | null,
 *   vorschauBlaetter: Set<Blatt>,
 *   nachziehen: Nachziehen | null,
 *   name: (entscheidung: string) => string | null,
 *   blattWaehlen: (blatt: Blatt) => void,
 *   gestaltung: Parameters<typeof gestaltungZeigen>[1] | null,
 * }} was `alteFassung`: Der gespeicherte Entwurf stammt aus einer älteren Fassung und lässt sich nicht zeichnen.
 *   `darstellung` nennt, wie ein Teil von sich aus dasteht (`null`: wie das, worin er steckt), `vorschau`, ob die
 *   Vorschau ihn selbst betrifft, `name` den Kurznamen einer Entscheidung. `gestaltung` ist, was das Blatt Gestaltung
 *   zeigt; `null` ohne Gestaltung.
 */
export function skizzeZeigen(orte, { entwurf, produkt, alteFassung, blatt, darstellung, vorschau, vorschauBlaetter, nachziehen, name, blattWaehlen, gestaltung }) {
  const stand = gezeichnet.get(orte.flaeche);
  if (!entwurf) {
    orte.tabs.replaceChildren();
    orte.flaeche.replaceChildren();
    stand?.beobachter?.disconnect();
    gezeichnet.delete(orte.flaeche);
    return;
  }
  const aktiv = blatt && entwurf.blaetter.includes(blatt) ? blatt : /** @type {Blatt} */ (entwurf.blaetter[0]);
  orte.tabs.setAttribute('role', 'tablist');
  orte.tabs.replaceChildren(
    ...entwurf.blaetter.map((b) => {
      const tab = document.createElement('button');
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(b === aktiv));
      if (b !== aktiv && vorschauBlaetter.has(b)) {
        tab.dataset.vorschau = 'true';
        tab.setAttribute('aria-description', t('ändert sich mit der Vorschau'));
      }
      tab.textContent = t(BLATTNAMEN[b]);
      tab.addEventListener('click', () => blattWaehlen(b));
      return tab;
    }),
  );

  if(aktiv==='screens' && produkt && !alteFassung && entwurf.bausteine.some(b=>b.typ==='schritt'&&b.kinder?.length)){
    stand?.beobachter?.disconnect();
    gezeichnet.delete(orte.flaeche);
    orte.flaeche.replaceChildren(produkt());
    orte.flaeche.scrollTop=0;
    return;
  }
  // Das Blatt Gestaltung hat keine Schritte und Leitlinien: Es zeichnet sich selbst und bleibt dabei stehen, wo es kann.
  if (aktiv === 'gestaltung' && gestaltung && !alteFassung) {
    stand?.beobachter?.disconnect();
    gestaltungZeigen(orte.flaeche, gestaltung);
    if (stand?.blatt !== aktiv) orte.flaeche.scrollTop = 0;
    gezeichnet.set(orte.flaeche, { kennzeichen: '', blatt: aktiv });
    return;
  }

  const wurzeln = entwurf.bausteine.filter((b) => blattVon(b) === aktiv);
  // Ändert sich nichts an dem, was zu sehen ist, bleibt das Blatt stehen: kein Flackern, kein neu gestartetes Nachziehen.
  /** @type {import('./baukasten.js').DarstellungVon} */
  const gezeigt = (teil) => vorschau(teil.id) ?? darstellung(teil);
  const kennzeichen = JSON.stringify([document.documentElement.lang, aktiv, alteFassung, wurzeln, zustaende(wurzeln, gezeigt, name), nachziehen?.seit ?? 0]);
  if (stand?.kennzeichen === kennzeichen) return;
  stand?.beobachter?.disconnect();
  if (alteFassung) {
    orte.flaeche.replaceChildren(e('p', 'skizze-hinweis', t('Diese Skizze stammt aus einer älteren Fassung. Sie erscheint mit der nächsten Runde neu.')));
    gezeichnet.set(orte.flaeche, { kennzeichen, blatt: aktiv });
    return;
  }

  const bogen = e('div', aktiv === 'screens' ? 'bogen storyboard' : 'bogen zeitleiste');
  bogen.setAttribute('role', 'group');
  bogen.setAttribute('aria-label', `${t('Produktskizze')}, ${t(BLATTNAMEN[aktiv])}`);
  const vergangen = nachziehen ? performance.now() - nachziehen.seit : 0;
  // Viele Teile ziehen sich enger gestaffelt nach, damit das Ganze nach gut zwei Sekunden steht.
  const abstand = Math.min(STAFFEL_MS, GANZE_STAFFEL_MS / Math.max(1, nachziehen ? teileVon(wurzeln, nachziehen.entscheidungen) : 0));
  let staffel = 0;
  /** @type {import('./baukasten.js').Zeichenweise} */
  const weise = {
    darstellung,
    vorschau,
    // Ein Neuzeichnen mitten im Nachziehen setzt die Linie dort fort, wo sie gerade ist.
    nachziehen(entscheidung) {
      if (!nachziehen?.entscheidungen.has(entscheidung)) return null;
      const verzoegerung = Math.round(staffel++ * abstand - vergangen);
      return verzoegerung > -FERTIG_MS ? verzoegerung : null;
    },
  };
  let nummer = 0;
  for (const wurzel of wurzeln) {
    const stueck = wurzel.typ === 'schritt' ? schritt(wurzel, ++nummer, weise) : wurzel.typ === 'region' ? region(wurzel, weise) : stufe(wurzel, 'entwurf', weise);
    if (stueck) bogen.append(stueck);
    else if (wurzel.typ === 'schritt') nummer--;
  }
  orte.flaeche.replaceChildren(bogen, legende());
  if (stand?.blatt !== aktiv) orte.flaeche.scrollTop = 0;

  const anordnen = () => {
    let linien = 0;
    for (const el of bogen.querySelectorAll('.schritt, .stufe')) {
      const bild = el.querySelector(':scope > .bild, :scope > .stufe-inhalt');
      const notizen = el.querySelector(':scope > .notizen');
      if (bild instanceof HTMLElement && notizen instanceof HTMLElement) linien += leitlinienZeichnen(/** @type {HTMLElement} */ (el), bild, notizen, name);
    }
    bogen.dataset.leitlinien = String(linien);
  };
  // Die Linien hängen an den echten Rechtecken: Ändert sich die Breite, werden sie neu berechnet.
  let breite = orte.flaeche.clientWidth;
  const beobachter = new ResizeObserver(() => {
    if (orte.flaeche.clientWidth === breite || !bogen.isConnected) return;
    breite = orte.flaeche.clientWidth;
    anordnen();
    orte.flaeche.dispatchEvent(new CustomEvent('angeordnet'));
  });
  beobachter.observe(orte.flaeche);
  gezeichnet.set(orte.flaeche, { kennzeichen, blatt: aktiv, beobachter });
  anordnen();
  // Schriften, die erst jetzt ankommen, verschieben Texte und damit die Linien und alles, was darunter steht.
  if (document.fonts.status !== 'loaded') {
    void document.fonts.ready.then(() => {
      if (!bogen.isConnected) return;
      anordnen();
      orte.flaeche.dispatchEvent(new CustomEvent('angeordnet'));
      const gesucht = vorDenSchriften.get(orte.flaeche);
      vorDenSchriften.delete(orte.flaeche);
      if (gesucht) entscheidungZeigen(orte.flaeche, gesucht);
    });
  }
}

/**
 * Die Entscheidung, die ins Bild geholt wurde, bevor alle Schriften da waren: Danach steht sie woanders.
 * @type {WeakMap<HTMLElement, string>}
 */
const vorDenSchriften = new WeakMap();

/**
 * Holt die Teile einer Entscheidung ins Bild, falls keiner zu sehen ist; etwa wenn ihre Fragekarte erscheint.
 * @param {HTMLElement} flaeche @param {string} entscheidung
 */
export function entscheidungZeigen(flaeche, entscheidung) {
  if(flaeche.querySelector('.product'))return;
  if (document.fonts.status !== 'loaded') vorDenSchriften.set(flaeche, entscheidung);
  const teile = [...flaeche.querySelectorAll('.bogen [data-baustein][data-entscheidung]')].filter((el) => el.getAttribute('data-entscheidung') === entscheidung);
  const rahmen = flaeche.getBoundingClientRect();
  // Ein Teil gilt als im Bild, wenn sein Anfang zu sehen ist; ein ganzer Schritt passt selten hinein.
  const sichtbar = teile.some((el) => {
    const r = el.getBoundingClientRect();
    return r.top >= rahmen.top && Math.min(r.bottom, r.top + 80) <= rahmen.bottom;
  });
  const erster = teile[0];
  if (sichtbar || !erster) return;
  const r = erster.getBoundingClientRect();
  const ziel = flaeche.scrollTop + r.top - rahmen.top - Math.max(40, (rahmen.height - r.height) / 3);
  const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  flaeche.scrollTo({ top: Math.max(0, ziel), behavior: ruhig ? 'auto' : 'smooth' });
}

/** Wie viele Teile (Bausteine und Satzteile) diese Entscheidungen selbst nennen. @param {Baustein[]} wurzeln @param {Set<string>} entscheidungen */
function teileVon(wurzeln, entscheidungen) {
  let anzahl = 0;
  for (const { baustein } of alle(wurzeln)) anzahl += entscheidungenAn(baustein).filter((id) => entscheidungen.has(id)).length;
  return anzahl;
}

/**
 * Was außer den Bausteinen selbst bestimmt, wie das Blatt aussieht: die Darstellung jedes Teils und die Namen der
 * Entscheidungen am Rand.
 * @param {Baustein[]} wurzeln
 * @param {import('./baukasten.js').DarstellungVon} darstellung
 * @param {(entscheidung: string) => string | null} name
 */
function zustaende(wurzeln, darstellung, name) {
  /** @type {(string | null)[]} */
  const liste = [];
  /** @type {Record<string, string | null>} */
  const namen = {};
  for (const { baustein } of alle(wurzeln)) {
    liste.push(darstellung(baustein));
    for (const teil of textteile(baustein.text)) if (typeof teil !== 'string' && teil.id) liste.push(darstellung({ ...teil, id: teil.id }));
    for (const id of entscheidungenAn(baustein)) namen[id] = name(id);
  }
  return [liste, namen];
}

/**
 * Ein Schritt der Nutzerreise: Nummer, Titel, ein Satz, darunter seine Fenster und am Rand der Platz für die
 * Entscheidungen. Ohne Fenster (etwa wenn alles darin gegenstandslos wurde) entfällt er.
 * @param {Baustein} b @param {number} nummer @param {import('./baukasten.js').Zeichenweise} weise
 */
function schritt(b, nummer, weise) {
  const bild = e('div', 'bild', ...(b.kinder ?? []).flatMap((kind) => bausteinZeichnen(kind, weise.darstellung(b) ?? 'entwurf', weise) ?? []));
  if (!bild.childElementCount) return null;
  const breit = b.breit || bild.childElementCount > 1;
  const kopf = e('header', 'schritt-kopf', T(String(nummer), 'schritt-nr'), T(b.titel ?? '', 'schritt-titel'), T(typeof b.text === 'string' ? b.text : '', 'schritt-text'));
  for (const zeile of kopf.children) zeile.setAttribute('data-stueck', '');
  return kennzeichnen(e('article', breit ? 'schritt breit' : 'schritt', kopf, bild, e('div', 'notizen')), b, weise);
}

/**
 * Eine Stufe der Zeitleiste: wann, was dort arbeitet, und am Rand die Entscheidungen.
 * @param {Baustein} b @param {Darstellung} geerbt @param {import('./baukasten.js').Zeichenweise} weise
 */
function stufe(b, geerbt, weise) {
  const art = weise.darstellung(b) ?? geerbt;
  const inhalt = e('div', 'stufe-inhalt', ...(b.kinder ?? []).flatMap((kind) => bausteinZeichnen(kind, art, weise) ?? []));
  if (!inhalt.childElementCount) return null;
  // Nennt die Stufe selbst eine Entscheidung, steht deren Kennung unter der Zeit; für eine Linie ist dort kein Platz.
  const zeit = e('div', 'stufe-zeit', b.zeit ? T(b.zeit, '') : null, b.entscheidung ? T(b.entscheidung, 'kennung') : null);
  zeit.setAttribute('data-stueck', '');
  return kennzeichnen(e('section', 'stufe', zeit, inhalt, e('div', 'notizen')), b, weise);
}

/**
 * Eine Grenze um mehrere Stufen, etwa eine Region oder ein System.
 * @param {Baustein} b @param {import('./baukasten.js').Zeichenweise} weise
 */
function region(b, weise) {
  const art = weise.darstellung(b) ?? 'entwurf';
  const stufen = (b.kinder ?? []).flatMap((kind) => stufe(kind, art, weise) ?? []);
  if (!stufen.length) return null;
  const marke = e('div', 'region-marke', T(b.titel ?? '', ''), b.zusatz ? T(b.zusatz, '') : null, b.entscheidung ? T(b.entscheidung, 'kennung') : null);
  marke.setAttribute('data-stueck', '');
  return kennzeichnen(e('div', 'region', marke, ...stufen), b, weise);
}

/**
 * Schritt, Stufe und Region sind der Aufbau des Blatts, keine Teile des Produkts: Sie tragen ihre Kennung, eine
 * Darstellung aber nur, wenn sie selbst eine haben (eigene Entscheidung, Bestand oder Vorschau).
 * @template {HTMLElement} E @param {E} el @param {Baustein} b @param {import('./baukasten.js').Zeichenweise} weise @returns {E}
 */
function kennzeichnen(el, b, weise) {
  el.dataset.baustein = b.id;
  const eigene = weise.vorschau(b.id) ?? weise.darstellung(b);
  if (eigene) auszeichnen(el, b, eigene, weise);
  return el;
}

function legende() {
  const liste = document.createElement('ul');
  liste.className = 'legende';
  liste.setAttribute('aria-label', t('Legende'));
  for (const [art, name] of LEGENDE) {
    const eintrag = document.createElement('li');
    eintrag.dataset.art = art;
    eintrag.append(document.createElement('i'), t(name));
    liste.append(eintrag);
  }
  return liste;
}

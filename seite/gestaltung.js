// @ts-check
import { t } from './sprache.js';
// Das Blatt Gestaltung (ADR 0005): zeigt ein Fenster des Blatts Screens gestaltet, also dieselben Bausteine wie dort, aber
// mit echten Farben, Schriften, Rundungen und Abständen statt als Linienzeichnung, daneben das Stilblatt. Der
// Zeichen-Baukasten (baukasten.js) baut die Bausteine wie immer; gestaltung.css kleidet sie ein und liest dafür nur die
// Variablen `--p-…`, die gestaltungswerte.js aus den sieben Gestaltungswerten rechnet. Dieselbe Zeichnung, verkleinert,
// ist die Bildkachel einer Option auf der Fragekarte. Der Geräte-Umschalter zeigt dasselbe Fenster für Handy, Desktop oder
// beide angeordnet: eine reine Ansicht der Seite, die nichts am Stand ändert.
import { bausteinZeichnen, e, T } from './baukasten.js';
import { alle } from './bausteine.js';
import { ASPEKTE, ASPEKTNAMEN, gestaltetesFenster, inWorten, stilwerte, variablen } from './gestaltungswerte.js';

/** @typedef {import('../src/rundendaten.js').Entwurf} Entwurf */
/** @typedef {import('../src/gestaltung.js').Stilwerte} Stilwerte */
/** @typedef {import('./baukasten.js').Darstellung} Darstellung */

/** Im gestalteten Fenster steht jedes Teil gleich da: Bleistift und Tusche gibt es dort nicht. @type {import('./baukasten.js').Zeichenweise} */
const OHNE_ZEICHENSPRACHE = { darstellung: () => null, vorschau: () => null, nachziehen: () => null };

/** Die Ansichten des Geräte-Umschalters. `entworfen` zeigt das Fenster in der Art, die Claude ihm gegeben hat. */
const GERAETE = /** @type {const} */ ([
  ['entworfen', 'Wie entworfen'],
  ['handy', 'Handy'],
  ['desktop', 'Desktop'],
  ['beide', 'Beide'],
]);
/** @typedef {(typeof GERAETE)[number][0]} Geraet */
/** Nur diese Fensterarten gibt es auf Handy und Desktop; Terminal und Meeting-App bleiben, wie sie sind. */
const MIT_GERAETEN = new Set(['browser', 'app', 'handy']);

/** Das gewählte Gerät: Es gilt für die Seite, solange sie offen ist, und steht in keinem Stand. @type {Geraet} */
let geraet = 'entworfen';
/** Was das Blatt zuletzt gezeigt hat, je Zeichenfläche: Der Umschalter zeichnet es neu. @type {WeakMap<HTMLElement, Parameters<typeof gestaltungZeigen>[1]>} */
const zuletzt = new WeakMap();

/** @param {import('../src/rundendaten.js').Baustein} fenster */
const artVon = (fenster) => (fenster.typ === 'fenster' ? (fenster.art ?? 'browser') : fenster.typ);

/**
 * Dasselbe Fenster für ein Gerät: auf dem Handy im Rahmen eines Handys, auf dem Desktop ein als Handy entworfenes im
 * Fenster eines Programms. Seine Bausteine bleiben; die Regeln in gestaltung.css ordnen sie für das Gerät an.
 * @param {import('../src/rundendaten.js').Baustein} fenster @param {Exclude<Geraet, 'beide'>} fuer
 * @returns {import('../src/rundendaten.js').Baustein}
 */
function fuerGeraet(fenster, fuer) {
  if (fuer === 'entworfen' || !MIT_GERAETEN.has(artVon(fenster))) return fenster;
  if (fuer === 'handy') return { ...fenster, art: 'handy' };
  return artVon(fenster) === 'handy' ? { ...fenster, art: 'app' } : fenster;
}

/** Die Farbfelder des Stilblatts: Akzent, Tönung, Grund und Schrift. */
const FARBFELDER = /** @type {const} */ ([
  ['akzent', 'Akzent'],
  ['ton', 'Tönung'],
  ['grund', 'Grund'],
  ['text', 'Schrift'],
]);

/** Die Bausteine des Fensters, das ein gestaltetes Stück gerade zeigt: Ändern sie sich nicht, bleibt es stehen. @type {WeakMap<Element, string>} */
const gezeigt = new WeakMap();

/**
 * Setzt die Variablen der Gestaltung an ein Element; alles darin liest sie. Die Werte selbst stehen als Kennzeichen
 * daran, wo eine Variable nicht reicht (etwa: Flächen mit Schatten haben keine Linie unter der Kopfzeile).
 * @param {HTMLElement} el @param {Stilwerte} werte
 */
function einkleiden(el, werte) {
  for (const [name, wert] of Object.entries(variablen(werte))) el.style.setProperty(`--p-${name}`, wert);
  for (const aspekt of /** @type {const} */ (['modus', 'schrift', 'kanten', 'flaechen', 'dichte'])) el.dataset[aspekt] = werte[aspekt];
}

/**
 * Das gestaltete Fenster eines Entwurfs: die Zeichnung des Baukastens ohne Zeichen-Sprache, eingekleidet mit den
 * Gestaltungswerten. `null`, wenn der Entwurf keine Gestaltung oder kein Fenster hat.
 * @param {Entwurf} entwurf @param {Exclude<Geraet, 'beide'>} [fuer] das Gerät, für das es angeordnet wird
 * @param {boolean} [interaktiv] Verknüpfungen zur Entscheidung erhalten.
 * @returns {HTMLElement | null}
 */
export function gestaltetZeichnen(entwurf, fuer = 'entworfen', interaktiv = false) {
  const entworfen = gestaltetesFenster(entwurf)?.fenster;
  const fenster = entworfen && fuerGeraet(entworfen, fuer);
  const zeichnung = fenster && entwurf.gestaltung ? bausteinZeichnen(fenster, 'entschieden', OHNE_ZEICHENSPRACHE) : null;
  if (!entworfen || !fenster || !entwurf.gestaltung || !zeichnung) return null;
  for (const teil of [zeichnung, ...zeichnung.querySelectorAll('[data-darstellung]')]) {
    teil.removeAttribute('data-darstellung');
    teil.removeAttribute('data-bestand');
    if(!interaktiv)teil.removeAttribute('data-entscheidung');
  }
  const stueck = e('div', 'gestaltet', zeichnung);
  einkleiden(stueck, stilwerte(entwurf.gestaltung));
  if (fuer !== 'entworfen' && MIT_GERAETEN.has(artVon(entworfen))) {
    stueck.dataset.geraet = fuer;
    stueck.dataset.entworfen = artVon(entworfen);
  }
  gezeigt.set(stueck, JSON.stringify([fuer, fenster]));
  return stueck;
}

/**
 * Die Bildkachel einer Option: das gestaltete Fenster mit dieser Option, verkleinert. Sie ist nur Bild; den Namen der
 * Option nennt die Fragekarte. @param {Entwurf} entwurf
 */
export function bildkachel(entwurf) {
  const art = gestaltetesFenster(entwurf)?.fenster.art;
  return e('span', { class: art === 'handy' ? 'bildkachel hoch' : 'bildkachel', 'aria-hidden': 'true' }, gestaltetZeichnen(entwurf));
}

/**
 * Zeigt das Blatt Gestaltung: das gestaltete Fenster und das Stilblatt. Während einer Vorschau zeigt es den Entwurf unter
 * ihrer Option in einem Rotstift-Rahmen. Bleiben die Bausteine des Fensters, wechseln nur seine Variablen: So gleiten
 * Farben und Rundungen in den neuen Stand, statt zu springen.
 * @param {HTMLElement} flaeche
 * @param {{
 *   entwurf: Entwurf,
 *   vorschau: Entwurf | null,
 *   vorhaben: string,
 *   idee: string,
 *   darstellung: (entscheidung: string) => Darstellung,
 *   eigeneAntwort: (entscheidung: string) => string | null,
 * }} was `entwurf` mit den gewählten Optionen, `vorschau` derselbe unter der Option, über der der Zeiger steht.
 */
export function gestaltungZeigen(flaeche, was) {
  const { entwurf, vorschau, vorhaben, idee, darstellung, eigeneAntwort } = was;
  zuletzt.set(flaeche, was);
  const jetzt = entwurf.gestaltung;
  const zeigt = vorschau?.gestaltung ? vorschau : entwurf;
  const gestaltung = zeigt.gestaltung;
  const stelle = gestaltetesFenster(zeigt);
  if (!jetzt || !gestaltung || !stelle) return flaeche.replaceChildren();
  const werte = stilwerte(gestaltung);
  const blatt = geruest(flaeche);
  blatt.toggleAttribute('data-vorschau', zeigt === vorschau);

  const [kopf, geraete] = /** @type {HTMLElement[]} */ ([...(/** @type {HTMLElement} */ (blatt.firstElementChild).children)]);
  /** @type {HTMLElement} */ (kopf?.firstElementChild).textContent = zeigt === vorschau ? 'Vorschau' : (stelle.schritt.titel ?? '');

  // Geräte-Umschalter: nur für Fenster, die es auf Handy und Desktop gibt. Er ändert allein diese Ansicht.
  const umschaltbar = MIT_GERAETEN.has(artVon(stelle.fenster));
  const gewaehlt = umschaltbar ? geraet : 'entworfen';
  blatt.dataset.geraet = gewaehlt;
  const schalter = /** @type {HTMLElement} */ (kopf?.lastElementChild);
  schalter.hidden = !umschaltbar;
  for (const knopf of schalter.children) knopf.setAttribute('aria-pressed', String(knopf.getAttribute('data-geraet') === gewaehlt));

  /** @type {Exclude<Geraet, 'beide'>[]} */
  const ansichten = gewaehlt === 'beide' ? ['desktop', 'handy'] : [gewaehlt];
  while ((geraete?.childElementCount ?? 0) > ansichten.length) geraete?.lastElementChild?.remove();
  ansichten.forEach((fuer, i) => {
    const fenster = fuerGeraet(stelle.fenster, fuer);
    const rahmen = /** @type {HTMLElement} */ (geraete?.children[i] ?? geraete?.appendChild(e('div', 'rahmen')));
    const steht = /** @type {HTMLElement | null} */ (rahmen.firstElementChild);
    if (steht && gezeigt.get(steht) === JSON.stringify([fuer, fenster])) einkleiden(steht, werte);
    else rahmen.replaceChildren(gestaltetZeichnen(zeigt, fuer) ?? '');
    rahmen.dataset.art = artVon(fenster);
  });

  // Stilblatt: Farbfelder, Schriftprobe mit Knopf und die sieben Werte, Entwurf in Bleistift, Festes in Tusche.
  const farben = variablen(werte);
  const knoepfe = [...alle([stelle.fenster])].map((x) => x.baustein).filter((b) => b.typ === 'button' && typeof b.text === 'string');
  const knopf = knoepfe.find((b) => b.betont) ?? knoepfe[0];
  const probe = e(
    'div',
    'gestaltet probe',
    T(vorhaben, 'probe-kopf'),
    idee ? T(idee, 'probe-text') : null,
    knopf ? e('span', 'k-button betont', T(/** @type {string} */ (knopf.text))) : null,
  );
  einkleiden(probe, werte);
  const vorher = stilwerte(jetzt);
  const zeilen = ASPEKTE.map((aspekt) => {
    const { entscheidung } = gestaltung[aspekt];
    const eigene = entscheidung && zeigt !== vorschau ? eigeneAntwort(entscheidung) : null;
    const anders = zeigt === vorschau && JSON.stringify(werte[aspekt]) !== JSON.stringify(vorher[aspekt]);
    const art = anders ? 'vorschau' : eigene !== null ? 'eigene-antwort' : entscheidung ? darstellung(entscheidung) : 'entschieden';
    const wert = e(
      'dd',
      { 'data-aspekt': aspekt, 'data-darstellung': art, 'data-entscheidung': entscheidung ?? null },
      aspekt === 'farbe' ? e('i', { class: 'tupfer', style: `background:${werte.farbe.wert}` }) : null,
      eigene ?? (aspekt === 'stimmung' || aspekt === 'farbe' ? inWorten(aspekt, werte) : t(inWorten(aspekt, werte))),
    );
    return e('div', '', e('dt', '', t(ASPEKTNAMEN[aspekt])), wert);
  });
  /** @type {HTMLElement} */ (blatt.lastElementChild).replaceChildren(
    e('div', 'etikett', t('Stilblatt')),
    e('div', 'farben', FARBFELDER.map(([name, titel]) => e('i', { style: `background:${farben[name]}`, title: t(titel), 'data-farbe': name }))),
    probe,
    e('dl', 'stilwerte', zeilen),
  );
}

/** Blatt mit Fenster und Stilblatt entsteht nur einmal, damit das Fenster beim Neuzeichnen stehen bleibt. @param {HTMLElement} flaeche */
function geruest(flaeche) {
  const da = flaeche.firstElementChild;
  if (da instanceof HTMLElement && da.classList.contains('gestaltung')) return da;
  const blatt = e(
    'div',
    { class: 'gestaltung', role: 'group', 'aria-label': t('Produktskizze, Blatt Gestaltung') },
    e(
      'figure',
      'gestaltung-fenster',
      e(
        'figcaption',
        'fenster-kopf',
        e('span', 'etikett'),
        e(
          'span',
          { class: 'geraete-schalter', role: 'group', 'aria-label': t('Gerät') },
          GERAETE.map(([wert, name]) => {
            const knopf = e('button', { type: 'button', 'data-geraet': wert, 'aria-pressed': 'false' }, t(name));
            knopf.addEventListener('click', () => {
              geraet = wert;
              const was = zuletzt.get(flaeche);
              if (was) gestaltungZeigen(flaeche, was);
            });
            return knopf;
          }),
        ),
      ),
      e('div', 'geraete'),
    ),
    e('aside', { class: 'stilblatt', 'aria-label': t('Stilblatt') }),
  );
  flaeche.replaceChildren(blatt);
  return blatt;
}

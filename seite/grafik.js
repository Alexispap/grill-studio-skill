// @ts-check
// Die freie Grafik (Baustein `grafik`, ADR 0006): Claude liefert eine einfache Zeichnung als SVG-Text. Hier steht, was
// darin vorkommen darf, und der Leser, der den Text prüft und in einen Baum aus erlaubten Formen übersetzt. Das Studio
// lehnt mit ihm ab, was nicht passt; die Seite zeichnet nur aus seinem Baum, Form für Form, und setzt den Text selbst
// nie als Markup ein. Alles, was hier nicht ausdrücklich erlaubt ist, gibt es nicht: keine Skripte, keine Ereignisse,
// keine Verweise, keine eingebetteten Bilder oder Schriften, keine Stile, keine festen Farben.

import { svg } from './svg.js';

/** Die Farbrollen, die `fill` und `stroke` nennen dürfen; welche Farbe dahintersteht, bestimmen Darstellung und Gestaltung. */
export const FARBROLLEN = /** @type {const} */ (['strich', 'leise', 'flaeche', 'mulde', 'ton', 'akzent']);

const HOECHSTENS_ZEICHEN = 20_000;
const HOECHSTENS_FORMEN = 300;
const HOECHSTENS_TIEFE = 6;
const HOECHSTENS_TEXT = 200;

const ZAHL = '-?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][-+]?\\d+)?';
const zahl = new RegExp(`^${ZAHL}$`);
const zahlen = new RegExp(`^\\s*${ZAHL}(?:[\\s,]+${ZAHL})*\\s*$`);
const verschiebung = new RegExp(`^\\s*(?:(?:translate|rotate|scale)\\(\\s*${ZAHL}(?:[\\s,]+${ZAHL}){0,2}\\s*\\)\\s*)+$`);

/** @typedef {(wert: string) => boolean} Pruefung */
/** @param {number} von @param {number} bis @returns {Pruefung} */
const zwischen = (von, bis) => (wert) => zahl.test(wert) && Number(wert) >= von && Number(wert) <= bis;
/** @param {string[]} werte @returns {Pruefung} */
const einesVon = (werte) => (wert) => werte.includes(wert);
const mass = zwischen(-100_000, 100_000);
const laenge = zwischen(0, 100_000);
/** @type {Pruefung} */
const farbe = (wert) => wert === 'none' || /** @type {readonly string[]} */ (FARBROLLEN).includes(wert);

/** Was jede Form tragen darf: Farbrollen, Strich und Lage. Je Attribut die Prüfung seines Werts und, was erwartet wird. */
const GEMEINSAM = {
  fill: { passt: farbe, erwartet: `eine Farbrolle (${FARBROLLEN.join(', ')}) oder none, keine feste Farbe` },
  stroke: { passt: farbe, erwartet: `eine Farbrolle (${FARBROLLEN.join(', ')}) oder none, keine feste Farbe` },
  'stroke-width': { passt: zwischen(0, 50), erwartet: 'eine Zahl von 0 bis 50' },
  'stroke-linecap': { passt: einesVon(['round', 'butt', 'square']), erwartet: 'round, butt oder square' },
  'stroke-linejoin': { passt: einesVon(['round', 'miter', 'bevel']), erwartet: 'round, miter oder bevel' },
  opacity: { passt: zwischen(0, 1), erwartet: 'eine Zahl von 0 bis 1' },
  'fill-opacity': { passt: zwischen(0, 1), erwartet: 'eine Zahl von 0 bis 1' },
  'stroke-opacity': { passt: zwischen(0, 1), erwartet: 'eine Zahl von 0 bis 1' },
  transform: { passt: (/** @type {string} */ wert) => wert.length <= 200 && verschiebung.test(wert), erwartet: 'translate(…), rotate(…) oder scale(…) mit Zahlen' },
};
const lage = (/** @type {string[]} */ ...namen) => Object.fromEntries(namen.map((name) => [name, { passt: mass, erwartet: 'eine Zahl ohne Einheit' }]));
const groesse = (/** @type {string[]} */ ...namen) => Object.fromEntries(namen.map((name) => [name, { passt: laenge, erwartet: 'eine Zahl ab 0 ohne Einheit' }]));

/** Die erlaubten Formen und ihre Attribute. @type {Record<string, Record<string, { passt: Pruefung, erwartet: string }>>} */
const FORMEN = {
  g: { ...GEMEINSAM },
  path: { ...GEMEINSAM, d: { passt: (wert) => wert.length <= 4000 && /^[MmLlHhVvCcSsQqTtAaZz0-9eE+\-.,\s]+$/.test(wert), erwartet: 'Pfadbefehle und Zahlen, höchstens 4000 Zeichen' } },
  rect: { ...GEMEINSAM, ...lage('x', 'y'), ...groesse('width', 'height', 'rx', 'ry') },
  circle: { ...GEMEINSAM, ...lage('cx', 'cy'), ...groesse('r') },
  ellipse: { ...GEMEINSAM, ...lage('cx', 'cy'), ...groesse('rx', 'ry') },
  line: { ...GEMEINSAM, ...lage('x1', 'y1', 'x2', 'y2') },
  polyline: { ...GEMEINSAM, points: { passt: (wert) => wert.length <= 4000 && zahlen.test(wert), erwartet: 'Zahlenpaare' } },
  polygon: { ...GEMEINSAM, points: { passt: (wert) => wert.length <= 4000 && zahlen.test(wert), erwartet: 'Zahlenpaare' } },
  text: {
    ...GEMEINSAM,
    ...lage('x', 'y'),
    'text-anchor': { passt: einesVon(['start', 'middle', 'end']), erwartet: 'start, middle oder end' },
    'font-size': { passt: zwischen(1, 400), erwartet: 'eine Zahl von 1 bis 400' },
    'font-weight': { passt: einesVon(['normal', 'bold', '400', '500', '600', '700']), erwartet: 'normal, bold oder 400 bis 700' },
  },
};
/** Die Hülle: Sie nennt nur das Blatt, auf dem gezeichnet ist. `xmlns`, `width` und `height` dürfen dastehen und zählen nicht. */
const HUELLE = ['viewBox', 'xmlns', 'width', 'height'];
const SVG_NAMENSRAUM = 'http://www.w3.org/2000/svg';
const ZEICHEN = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** @typedef {{ tag: string, attribute: Record<string, string>, kinder: Form[], text?: string }} Form */
/** @typedef {{ blatt: [number, number, number, number], formen: Form[] }} Grafik */

/** Warum ein Attribut, das es in einer freien Grafik nicht gibt, nicht erlaubt ist. @param {string} name @param {string} tag */
function unerlaubt(name, tag) {
  const klein = name.toLowerCase();
  if (klein.startsWith('on')) return `„${name}“ ist nicht erlaubt: Eine freie Grafik reagiert auf nichts, sie hat keine Ereignisse`;
  if (klein === 'href' || klein.endsWith(':href') || klein === 'src') return `„${name}“ ist nicht erlaubt: Eine freie Grafik verweist auf nichts außerhalb von sich`;
  if (klein === 'style' || klein === 'class' || klein === 'id') return `„${name}“ ist nicht erlaubt: Farben kommen aus Farbrollen in fill und stroke, Stile und Namen gibt es nicht`;
  const erlaubt = tag === 'svg' ? HUELLE : Object.keys(FORMEN[tag] ?? {});
  return `<${tag}> kennt „${name}“ nicht. Erlaubt: ${erlaubt.join(', ')}`;
}

/** Warum es eine Form in einer freien Grafik nicht gibt. @param {string} tag */
function unbekannteForm(tag) {
  const klein = tag.toLowerCase();
  const erlaubt = `Erlaubt: ${Object.keys(FORMEN).join(', ')}`;
  if (klein === 'script') return `<${tag}> ist nicht erlaubt: Eine freie Grafik enthält keine Skripte`;
  if (['image', 'img', 'use', 'a', 'iframe', 'foreignobject', 'feimage'].includes(klein) || klein.includes(':')) {
    return `<${tag}> ist nicht erlaubt: Eine freie Grafik bettet nichts ein und verweist auf nichts. ${erlaubt}`;
  }
  if (klein === 'style' || klein === 'defs' || klein.endsWith('gradient') || ['pattern', 'filter', 'mask', 'clippath', 'marker', 'symbol'].includes(klein)) {
    return `<${tag}> ist nicht erlaubt: Stile, Verläufe und Vorlagen gibt es nicht, Farben kommen aus Farbrollen. ${erlaubt}`;
  }
  if (klein.startsWith('animate') || klein === 'set') return `<${tag}> ist nicht erlaubt: Eine freie Grafik bewegt sich nicht. ${erlaubt}`;
  return `<${tag}> gibt es in einer freien Grafik nicht. ${erlaubt}`;
}

/**
 * Liest eine freie Grafik. Das Ergebnis ist entweder der Baum ihrer Formen oder der Grund, aus dem sie abgelehnt wird,
 * in Worten für Claude. Gelesen wird Zeichen für Zeichen nach festen Regeln, ohne den Parser des Browsers: Was der
 * Leser nicht kennt, kommt nicht durch.
 * @param {unknown} text
 * @returns {{ grafik: Grafik, grund?: undefined } | { grafik?: undefined, grund: string }}
 */
export function grafikLesen(text) {
  if (typeof text !== 'string' || !text.trim()) return { grund: 'ist ein SVG-Text: <svg viewBox="0 0 300 200">…</svg>' };
  if (text.length > HOECHSTENS_ZEICHEN) return { grund: `ist zu lang: höchstens ${HOECHSTENS_ZEICHEN} Zeichen, eine freie Grafik ist eine einfache Zeichnung` };
  let stelle = 0;
  let formen = 0;
  /** @param {string} grund @returns {never} */
  const abbrechen = (grund) => {
    throw new Error(grund);
  };
  const leerraum = () => {
    while (stelle < text.length && /\s/.test(text[stelle] ?? '')) stelle++;
  };
  /** @param {RegExp} muster klebend (y) @returns {string | null} */
  const nehmen = (muster) => {
    muster.lastIndex = stelle;
    const treffer = muster.exec(text);
    if (!treffer) return null;
    stelle = muster.lastIndex;
    return treffer[0];
  };

  /** Der Text zwischen den Marken einer <text>-Form, mit den fünf Zeichen-Kürzeln aufgelöst. @param {string} roh */
  const klartext = (roh) =>
    roh.replace(/&([^;\s]*);?/g, (ganz, name) => {
      const zeichen = Object.hasOwn(ZEICHEN, name) ? ZEICHEN[/** @type {keyof typeof ZEICHEN} */ (name)] : '';
      return ganz.endsWith(';') && zeichen ? zeichen : abbrechen(`„${ganz}“ ist nicht erlaubt: In Texten gibt es nur &amp; &lt; &gt; &quot; und &apos;`);
    });

  /** @param {number} tiefe @returns {Form} */
  const form = (tiefe) => {
    if (text.startsWith('<!--', stelle)) abbrechen('Kommentare (<!-- … -->) sind nicht erlaubt');
    if (text.startsWith('<!', stelle) || text.startsWith('<?', stelle)) abbrechen('Vorspann wie <?xml … ?>, <!DOCTYPE …> oder <![CDATA[ … ]]> ist nicht erlaubt; die Zeichnung beginnt mit <svg viewBox="…">');
    if (text[stelle] !== '<') abbrechen('Zwischen den Formen steht kein Text; Text gehört in eine <text>-Form');
    stelle++;
    const tag = nehmen(/[A-Za-z][A-Za-z0-9:_.-]*/y) ?? abbrechen('Nach „<“ fehlt der Name der Form');
    const huelle = tiefe === 0;
    if (huelle ? tag !== 'svg' : !Object.hasOwn(FORMEN, tag)) abbrechen(huelle ? 'Die Zeichnung beginnt mit <svg viewBox="…">' : unbekannteForm(tag));
    if (tiefe > HOECHSTENS_TIEFE) abbrechen(`ist zu tief verschachtelt: höchstens ${HOECHSTENS_TIEFE} Ebenen`);
    if (++formen > HOECHSTENS_FORMEN + 1) abbrechen(`hat zu viele Formen: höchstens ${HOECHSTENS_FORMEN}, eine freie Grafik ist eine einfache Zeichnung`);

    /** @type {Record<string, string>} */
    const attribute = {};
    for (;;) {
      const davor = stelle;
      leerraum();
      if (text[stelle] === '>' || text.startsWith('/>', stelle)) break;
      if (stelle >= text.length) abbrechen(`<${tag}> ist nicht geschlossen`);
      if (stelle === davor) abbrechen(`In <${tag}> fehlt ein Leerzeichen vor dem nächsten Attribut`);
      const name = nehmen(/[A-Za-z_:][A-Za-z0-9_:.-]*/y) ?? abbrechen(`In <${tag}> steht etwas, das kein Attribut ist`);
      leerraum();
      if (text[stelle] !== '=') abbrechen(`„${name}“ in <${tag}> braucht einen Wert in Anführungszeichen`);
      stelle++;
      leerraum();
      const anfuehrung = text[stelle];
      if (anfuehrung !== '"' && anfuehrung !== "'") abbrechen(`„${name}“ in <${tag}> braucht einen Wert in Anführungszeichen`);
      const ende = text.indexOf(anfuehrung ?? '"', stelle + 1);
      if (ende < 0) abbrechen(`Der Wert von „${name}“ in <${tag}> ist nicht geschlossen`);
      const wert = text.slice(stelle + 1, ende);
      stelle = ende + 1;
      if (Object.hasOwn(attribute, name)) abbrechen(`„${name}“ steht in <${tag}> doppelt`);
      const regel = huelle ? null : FORMEN[tag]?.[name];
      if (huelle ? !HUELLE.includes(name) : !regel || !Object.hasOwn(FORMEN[tag] ?? {}, name)) abbrechen(unerlaubt(name, tag));
      if (/[<>&]/.test(wert) || /url\s*\(|javascript:|data:/i.test(wert)) abbrechen(`„${name}“ in <${tag}> enthält Zeichen oder Verweise, die nicht erlaubt sind`);
      if (regel && !regel.passt(wert.trim())) abbrechen(`„${name}“ in <${tag}> erwartet ${regel.erwartet}; „${wert.slice(0, 40)}“ passt nicht`);
      if (huelle && name === 'xmlns' && wert !== SVG_NAMENSRAUM) abbrechen(`„xmlns“ ist „${SVG_NAMENSRAUM}“ oder fehlt`);
      if (huelle && (name === 'width' || name === 'height') && !/^\d+(?:\.\d+)?(?:px)?$/.test(wert.trim())) abbrechen(`„${name}“ in <svg> ist eine Zahl oder fehlt`);
      attribute[name] = wert.trim();
    }

    /** @type {Form} */
    const ergebnis = { tag, attribute, kinder: [] };
    if (text.startsWith('/>', stelle)) {
      stelle += 2;
      return ergebnis;
    }
    stelle++;
    if (tag === 'text') {
      const ende = text.indexOf('<', stelle);
      if (ende < 0) abbrechen('<text> ist nicht geschlossen');
      ergebnis.text = klartext(text.slice(stelle, ende)).replace(/\s+/g, ' ').trim();
      if (ergebnis.text.length > HOECHSTENS_TEXT) abbrechen(`Der Text in <text> ist zu lang: höchstens ${HOECHSTENS_TEXT} Zeichen`);
      stelle = ende;
      if (!text.startsWith('</', stelle)) abbrechen('In <text> steht nur Text, keine weitere Form');
    } else {
      for (;;) {
        leerraum();
        if (stelle >= text.length) abbrechen(`<${tag}> ist nicht geschlossen`);
        if (text.startsWith('</', stelle)) break;
        if (tag !== 'g' && tag !== 'svg') abbrechen(`<${tag}> enthält nichts; nur <g> fasst Formen zusammen`);
        ergebnis.kinder.push(form(tiefe + 1));
      }
    }
    stelle += 2;
    if (nehmen(/[A-Za-z][A-Za-z0-9:_.-]*/y) !== tag) abbrechen(`<${tag}> ist nicht mit </${tag}> geschlossen`);
    leerraum();
    if (text[stelle] !== '>') abbrechen(`</${tag}> ist nicht geschlossen`);
    stelle++;
    return ergebnis;
  };

  try {
    leerraum();
    const huelle = form(0);
    leerraum();
    if (stelle < text.length) abbrechen('Nach </svg> steht nichts mehr');
    const blatt = /** @type {[number, number, number, number] | undefined} */ (
      zahlen.test(huelle.attribute.viewBox ?? '') ? (huelle.attribute.viewBox ?? '').trim().split(/[\s,]+/).map(Number) : undefined
    );
    if (!blatt || blatt.length !== 4 || !blatt.every((wert) => Math.abs(wert) <= 100_000) || blatt[2] <= 0 || blatt[3] <= 0) {
      abbrechen('<svg> braucht „viewBox“ mit vier Zahlen, Breite und Höhe über 0, etwa viewBox="0 0 300 200"');
    }
    if (!huelle.kinder.length) abbrechen('ist leer: In <svg> steht mindestens eine Form');
    return { grafik: { blatt: /** @type {[number, number, number, number]} */ (blatt), formen: huelle.kinder } };
  } catch (fehler) {
    return { grund: fehler instanceof Error ? fehler.message : 'lässt sich nicht lesen' };
  }
}

/**
 * Die freie Grafik als Zeichnung: gebaut aus dem geprüften Baum, Form für Form und Attribut für Attribut. Farbrollen
 * werden Klassen (`gf-…` für die Füllung, `gs-…` für den Strich); die Farben dazu setzen skizze.css und gestaltung.css.
 * Besteht der Text die Prüfung nicht (etwa in einem von Hand geänderten Stand), entsteht nichts.
 * @param {unknown} text @param {string} titel wofür sie steht, für Vorleseprogramme
 * @returns {SVGElement | null}
 */
export function grafikZeichnen(text, titel) {
  const { grafik } = grafikLesen(text);
  if (!grafik) return null;
  const zeichnung = svg('svg', { viewBox: grafik.blatt.join(' '), preserveAspectRatio: 'xMidYMid meet', class: 'k-grafikbild', role: 'img', 'aria-label': titel });
  /** @param {Form} form @returns {SVGElement} */
  const bauen = (form) => {
    const el = svg(form.tag);
    const klassen = [];
    for (const [name, wert] of Object.entries(form.attribute)) {
      if (name === 'fill' || name === 'stroke') klassen.push(`${name === 'fill' ? 'gf' : 'gs'}-${wert === 'none' ? 'keine' : wert}`);
      else el.setAttribute(name, wert);
    }
    if (klassen.length) el.setAttribute('class', klassen.join(' '));
    if (form.text !== undefined) el.textContent = form.text;
    el.append(...form.kinder.map(bauen));
    return el;
  };
  zeichnung.append(...grafik.formen.map(bauen));
  return zeichnung;
}

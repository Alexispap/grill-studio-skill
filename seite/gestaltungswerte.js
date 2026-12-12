// @ts-check
// Das Vokabular der Gestaltung (ADR 0005): sieben Gestaltungswerte beschreiben das Aussehen eines Vorhabens. Claude
// nennt nur diese Werte; alles Weitere (Farbtöne für hell und dunkel, Schriften, Rundungen, Abstände) rechnet die Seite
// daraus aus. Seite und Studio-Server teilen diese Datei: die Seite für das Blatt Gestaltung, der Server für die Prüfung
// der Rundendaten und den Abschnitt „Gestaltung“ in steckbrief.md.

/** @typedef {import('../src/rundendaten.js').Entwurf} Entwurf */
/** @typedef {import('../src/rundendaten.js').Baustein} Baustein */
/** @typedef {import('../src/gestaltung.js').Gestaltung} Gestaltung */
/** @typedef {import('../src/gestaltung.js').Gestaltungsaenderung} Gestaltungsaenderung */
/** @typedef {import('../src/gestaltung.js').Stilwerte} Stilwerte */

/** Die Gestaltungswerte in der Reihenfolge, in der sie gegrillt werden und im Stilblatt stehen. */
export const ASPEKTE = /** @type {const} */ (['stimmung', 'farbe', 'modus', 'schrift', 'kanten', 'flaechen', 'dichte']);
/** @typedef {(typeof ASPEKTE)[number]} Aspekt */

/** @type {Record<Aspekt, string>} */
export const ASPEKTNAMEN = {
  stimmung: 'Stimmung',
  farbe: 'Farbe',
  modus: 'Hell / Dunkel',
  schrift: 'Schrift',
  kanten: 'Kanten',
  flaechen: 'Flächen',
  dichte: 'Dichte',
};

/** Die festen Werte je Gestaltungswert; `stimmung` ist ein freier Kurzname, `farbe` ein Name mit `#rrggbb`. */
export const GESTALTUNGSWERTE = /** @type {const} */ ({
  modus: ['hell', 'dunkel'],
  schrift: ['sachlich', 'editorial', 'technisch', 'freundlich'],
  kanten: ['eckig', 'sanft', 'rund'],
  flaechen: ['linie', 'schatten', 'farbe'],
  dichte: ['kompakt', 'ausgewogen', 'luftig'],
});

/** So sieht eine Farbe aus: `#rrggbb`. */
export const FARBWERT = /^#[0-9a-f]{6}$/i;

/**
 * Schrift für Überschriften, Schrift für Text, Gewicht und Sperrung der Überschriften. Nur mitgelieferte und Systemschriften.
 * @type {Record<Stilwerte['schrift'], [string, string, string, string]>}
 */
const SCHRIFTEN = {
  sachlich: ["'Inter',system-ui,sans-serif", "'Inter',system-ui,sans-serif", '650', '-.012em'],
  editorial: ["'Fraunces',Georgia,serif", "'Inter',system-ui,sans-serif", '560', '-.018em'],
  technisch: ["'JetBrains Mono',ui-monospace,monospace", "'Inter',system-ui,sans-serif", '700', '-.035em'],
  freundlich: ["'Nunito',ui-rounded,system-ui,sans-serif", "'Nunito',ui-rounded,system-ui,sans-serif", '800', '-.005em'],
};
/** Rundung von Karten, Knöpfen und kleinen Teilen in px. @type {Record<Stilwerte['kanten'], [number, number, number]>} */
const KANTEN = { eckig: [2, 2, 2], sanft: [12, 8, 7], rund: [22, 999, 13] };
/** Grundabstand und Schriftgröße in px. @type {Record<Stilwerte['dichte'], [number, number]>} */
const DICHTE = { kompakt: [8, 12.5], ausgewogen: [12, 14], luftig: [17, 15] };

const TINTE = '#14161a';

/** Relative Helligkeit nach WCAG, 0 (schwarz) bis 1 (weiß). @param {number[]} rgb */
function helligkeit(rgb) {
  const [r = 0, g = 0, b = 0] = rgb.map((wert) => (wert / 255 <= 0.03928 ? wert / 255 / 12.92 : ((wert / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** @param {number} a @param {number} b */
const kontrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
/** @param {string} hex */
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/**
 * Die CSS-Variablen, die aus den Gestaltungswerten folgen, ohne Vorsatz (`akzent`, `grund`, `radius` …). Die Seite setzt
 * sie mit dem Vorsatz `--p-` an das gestaltete Fenster; steckbrief.md nennt sie als `--akzent` usw. für den Bau des
 * Vorhabens. Farbtöne für Grund, Flächen und Tönung mischen sich aus der einen Farbe und dem Modus.
 * @param {Stilwerte} s
 * @returns {Record<string, string>}
 */
export function variablen(s) {
  const farbe = s.farbe.wert.toLowerCase();
  const dunkel = s.modus === 'dunkel';
  const [kopf, text, gewicht, sperrung] = SCHRIFTEN[s.schrift];
  const [radius, knopf, klein] = KANTEN[s.kanten];
  const [luft, groesse] = DICHTE[s.dichte];
  const hell = helligkeit(rgb(farbe));
  // Dunkel hellt die Farbe auf, damit sie auf dem dunklen Grund trägt.
  const akzent = dunkel ? `color-mix(in oklab,${farbe} 68%,white)` : farbe;
  const akzentHell = dunkel ? helligkeit(rgb(farbe).map((wert) => wert * 0.68 + 255 * 0.32)) : hell;
  const aufAkzent = kontrast(akzentHell, 1) >= kontrast(akzentHell, helligkeit(rgb(TINTE))) ? '#ffffff' : TINTE;
  // Als Schriftfarbe auf heller Fläche braucht eine helle Farbe (Gelb, Mint) mehr Tiefe.
  const akzentSchrift = dunkel ? akzent : kontrast(hell, 1) < 4.5 ? `color-mix(in oklab,${farbe} 58%,${TINTE})` : farbe;
  const flaeche = dunkel ? `color-mix(in oklab,${farbe} 12%,#1a1d22)` : '#ffffff';
  const grund = dunkel ? `color-mix(in oklab,${farbe} 9%,#0f1114)` : `color-mix(in oklab,${farbe} 5%,#fbfaf6)`;
  const linie = dunkel ? 'rgba(255,255,255,.13)' : 'rgba(20,25,35,.12)';
  const linieKraeftig = dunkel ? 'rgba(255,255,255,.24)' : 'rgba(20,25,35,.22)';
  const ton = `color-mix(in oklab,${farbe} ${dunkel ? 30 : 11}%,${flaeche})`;
  const mulde = dunkel ? `color-mix(in oklab,${farbe} 7%,#23262c)` : `color-mix(in oklab,${farbe} 4%,#f0f1f3)`;
  const schatten = dunkel ? '0 1px 2px rgba(0,0,0,.4),0 12px 28px -10px rgba(0,0,0,.65)' : '0 1px 2px rgba(20,25,35,.06),0 12px 28px -10px rgba(20,25,35,.2)';
  const feldSchatten = dunkel ? '0 0 0 1px rgba(255,255,255,.07),0 3px 8px -2px rgba(0,0,0,.55)' : '0 0 0 1px rgba(20,25,35,.05),0 3px 8px -2px rgba(20,25,35,.16)';
  // Wie sich Karten und Felder vom Grund abheben: durch eine Linie, einen Schatten oder eine getönte Fläche.
  /** @type {Record<Stilwerte['flaechen'], [string, string, string, string, string, string]>} */
  const abheben = {
    linie: [flaeche, linie, 'none', flaeche, linieKraeftig, 'none'],
    schatten: [flaeche, 'transparent', schatten, flaeche, 'transparent', feldSchatten],
    farbe: [ton, 'transparent', 'none', mulde, 'transparent', 'none'],
  };
  const [karteGrund, karteRand, karteSchatten, feldGrund, feldRand, feldSchattenWert] = abheben[s.flaechen];
  return {
    akzent,
    'akzent-text': aufAkzent,
    'akzent-schrift': akzentSchrift,
    grund,
    flaeche,
    text: dunkel ? '#f2f3f6' : '#17191d',
    leise: dunkel ? '#a2a9b5' : '#636872',
    linie,
    'linie-kraeftig': linieKraeftig,
    ton,
    mulde,
    radius: `${radius}px`,
    'radius-knopf': `${knopf}px`,
    'radius-klein': `${klein}px`,
    luft: `${luft}px`,
    schriftgroesse: `${groesse}px`,
    'schrift-kopf': kopf,
    'schrift-text': text,
    'gewicht-kopf': gewicht,
    'sperrung-kopf': sperrung,
    'karte-grund': karteGrund,
    'karte-rand': karteRand,
    'karte-schatten': karteSchatten,
    'feld-grund': feldGrund,
    'feld-rand': feldRand,
    'feld-schatten': feldSchattenWert,
  };
}

/** Die bloßen Werte einer Gestaltung, ohne ihre Entscheidungen. @param {Gestaltung} gestaltung @returns {Stilwerte} */
export function stilwerte(gestaltung) {
  return {
    stimmung: gestaltung.stimmung.wert,
    farbe: gestaltung.farbe.wert,
    modus: gestaltung.modus.wert,
    schrift: gestaltung.schrift.wert,
    kanten: gestaltung.kanten.wert,
    flaechen: gestaltung.flaechen.wert,
    dichte: gestaltung.dichte.wert,
  };
}

/**
 * Ein Gestaltungswert in Worten, wie Stilblatt und steckbrief.md ihn nennen: die Farbe mit ihrem Namen, die festen Werte
 * groß geschrieben. @param {Aspekt} aspekt @param {Stilwerte} werte
 */
export function inWorten(aspekt, werte) {
  if (aspekt === 'farbe') return werte.farbe.name;
  const wert = werte[aspekt];
  return wert.charAt(0).toUpperCase() + wert.slice(1);
}

/**
 * Die Gestaltung mit den Werten einer Option: Jeder genannte Wert ersetzt den bisherigen, seine Entscheidung bleibt.
 * @param {Gestaltung} gestaltung @param {Gestaltungsaenderung} aenderung
 * @returns {Gestaltung}
 */
export function gestaltungMit(gestaltung, aenderung) {
  /** @type {Record<string, unknown>} */
  const ergebnis = { ...gestaltung };
  for (const aspekt of ASPEKTE) {
    if (aenderung[aspekt] !== undefined) ergebnis[aspekt] = { ...gestaltung[aspekt], wert: aenderung[aspekt] };
  }
  return /** @type {Gestaltung} */ (ergebnis);
}

/**
 * Die Fenster des Blatts Screens in der Reihenfolge der Nutzerreise, je mit ihrem Schritt. Als Fenster zählt, was direkt
 * in einem Schritt steht: meist ein `fenster`, sonst etwa ein Dokument oder eine Karte.
 * @param {Baustein[]} bausteine @returns {{ fenster: Baustein, schritt: Baustein }[]}
 */
export function fensterDerScreens(bausteine) {
  return bausteine.filter((b) => b.typ === 'schritt').flatMap((schritt) => (schritt.kinder ?? []).map((fenster) => ({ fenster, schritt })));
}

/**
 * Das Fenster, das das Blatt Gestaltung gestaltet zeigt: das in `gestaltung.fenster` genannte, sonst das erste `fenster`
 * des Blatts Screens, sonst was im ersten Schritt steht. `null`, wenn der Entwurf keine Gestaltung oder kein Fenster hat.
 * @param {Pick<Entwurf, 'bausteine' | 'gestaltung'>} entwurf
 */
export function gestaltetesFenster(entwurf) {
  if (!entwurf.gestaltung) return null;
  const alle = fensterDerScreens(entwurf.bausteine);
  return alle.find((x) => x.fenster.id === entwurf.gestaltung?.fenster) ?? alle.find((x) => x.fenster.typ === 'fenster') ?? alle[0] ?? null;
}

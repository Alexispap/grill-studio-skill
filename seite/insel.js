// @ts-check
// Isometrische Illustration der Bausteine `insel` und `szene`: eine kleine schwebende Insel mit einem Motiv. Die Form
// entsteht aus einem festen Zufallswert je Baustein, sieht also bei jedem Neuzeichnen gleich aus. Die Flächen färbt
// skizze.css über die Darstellung (Bleistift, Tusche, …).

import { pfad, svg } from './svg.js';
import { symbolpfad } from './symbole.js';

/** Die Motive, die das Feld `motiv` kennt; ohne Angabe stehen zwei Bäume auf der Insel. */
export const MOTIVE = /** @type {const} */ (['baeume', 'kisten', 'turm', 'gruppe', 'haus', 'wegweiser']);


/** @typedef {[number, number]} Punkt */
/** @typedef {{ t: 'poly', c: string, p: Punkt[] } | { t: 'kreis', c: string, m: Punkt, r: number } | { t: 'linie' | 'weg', p: Punkt[] }} Form */

/** Zufallszahlen aus einem festen Startwert. @param {number} a */
function zufall(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fester Startwert aus einer Kennung. @param {string} id */
export function startwert(id) {
  let h = 7;
  for (const zeichen of id) h = (h * 31 + zeichen.charCodeAt(0)) >>> 0;
  return (h % 9973) + 1;
}

/** Von Inselkoordinaten (x nach rechts vorn, y nach links vorn, z nach oben) aufs Blatt. @returns {Punkt} */
const iso = (/** @type {number} */ x, /** @type {number} */ y, z = 0) => [100 + (x - y) * 0.866, 54 + (x + y) * 0.5 - z];

/**
 * Umriss, Seite und Unterseite der Insel und, von hinten nach vorn, die Formen des Motivs.
 * @param {number} start @param {string} motiv @param {boolean} leer ohne Motiv, für eine Insel, die gerade entsteht
 */
function geometrie(start, motiv, leer) {
  const r = zufall(start * 977);
  const N = 36;
  const R = 54;
  const [ph1, ph2, a1, a2] = [r() * 6.28, r() * 6.28, 0.05 + r() * 0.05, 0.03 + r() * 0.03];
  /** @type {Punkt[]} */
  const oben = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const rr = R * (1 + a1 * Math.sin(2 * a + ph1) + a2 * Math.sin(3 * a + ph2));
    oben.push(iso(Math.cos(a) * rr, Math.sin(a) * rr));
  }
  const dicke = 12;
  let links = 0;
  let rechts = 0;
  oben.forEach((p, i) => {
    if (p[0] < /** @type {Punkt} */ (oben[links])[0]) links = i;
    if (p[0] > /** @type {Punkt} */ (oben[rechts])[0]) rechts = i;
  });
  /** @param {number} richtung */
  const bogen = (richtung) => {
    const punkte = [];
    for (let i = links; ; i = (i + richtung + N) % N) {
      punkte.push(/** @type {Punkt} */ (oben[i]));
      if (i === rechts) break;
    }
    return punkte;
  };
  /** @param {Punkt[]} b */
  const mittel = (b) => b.reduce((s, p) => s + p[1], 0) / b.length;
  const [b1, b2] = [bogen(1), bogen(-1)];
  const vorn = mittel(b1) > mittel(b2) ? b1 : b2;
  const unterkante = vorn.map(([x, y]) => /** @type {Punkt} */ ([x, y + dicke]));
  const seite = [...vorn, ...unterkante.slice().reverse()];
  const ymax = Math.max(...unterkante.map((p) => p[1]));
  const xL = /** @type {Punkt} */ (vorn[0])[0];
  const breite = /** @type {Punkt} */ (vorn[vorn.length - 1])[0] - xL;
  const spitzen = /** @type {[number, number, number][]} */ ([[0.84, 6, 3], [0.66, 17, 5], [0.52, 9, 3], [0.38, 15, 4], [0.2, 6, 2]]).map(
    ([fx, tief, streuung]) => /** @type {Punkt} */ ([xL + breite * fx, ymax + tief + r() * streuung]),
  );
  const unten = [...unterkante, ...spitzen];
  const schicht = vorn.map(([x, y]) => /** @type {Punkt} */ ([x, y + dicke * 0.5]));

  /** @type {{ tiefe: number, formen: Form[] }[]} */
  const dinge = [];
  /** @param {number} tiefe @param {Form[]} formen */
  const dazu = (tiefe, formen) => dinge.push({ tiefe, formen });
  const kiste = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ s, z0 = 0) =>
    dazu(x + y + s + z0 * 0.01, [
      { t: 'poly', c: 'links', p: [iso(x, y + s, z0), iso(x + s, y + s, z0), iso(x + s, y + s, z0 + s), iso(x, y + s, z0 + s)] },
      { t: 'poly', c: 'rechts', p: [iso(x + s, y, z0), iso(x + s, y + s, z0), iso(x + s, y + s, z0 + s), iso(x + s, y, z0 + s)] },
      { t: 'poly', c: 'oben', p: [iso(x, y, z0 + s), iso(x + s, y, z0 + s), iso(x + s, y + s, z0 + s), iso(x, y + s, z0 + s)] },
    ]);
  const haus = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ bw, /** @type {number} */ bd, /** @type {number} */ hh, /** @type {number} */ rh) =>
    dazu(x + y + bw, [
      { t: 'poly', c: 'dach', p: [iso(x, y, hh), iso(x + bw, y, hh), iso(x + bw, y + bd / 2, hh + rh), iso(x, y + bd / 2, hh + rh)] },
      { t: 'poly', c: 'links', p: [iso(x, y + bd, 0), iso(x + bw, y + bd, 0), iso(x + bw, y + bd, hh), iso(x, y + bd, hh)] },
      { t: 'poly', c: 'rechts', p: [iso(x + bw, y, 0), iso(x + bw, y + bd, 0), iso(x + bw, y + bd, hh), iso(x + bw, y + bd / 2, hh + rh), iso(x + bw, y, hh)] },
      { t: 'poly', c: 'dach', p: [iso(x, y + bd, hh), iso(x + bw, y + bd, hh), iso(x + bw, y + bd / 2, hh + rh), iso(x, y + bd / 2, hh + rh)] },
      { t: 'poly', c: 'dunkel', p: [iso(x + bw * 0.55, y + bd, 0), iso(x + bw * 0.55 + 3.5, y + bd, 0), iso(x + bw * 0.55 + 3.5, y + bd, 6.5), iso(x + bw * 0.55, y + bd, 6.5)] },
      { t: 'poly', c: 'oben', p: [iso(x + bw, y + bd * 0.32, 4), iso(x + bw, y + bd * 0.32 + 3.2, 4), iso(x + bw, y + bd * 0.32 + 3.2, 7.5), iso(x + bw, y + bd * 0.32, 7.5)] },
    ]);
  const baum = (/** @type {number} */ x, /** @type {number} */ y, gr = 1) => {
    const [sx, sy] = iso(x, y);
    dazu(x + y, [
      { t: 'linie', p: [[sx, sy], [sx, sy - 7 * gr]] },
      { t: 'kreis', c: 'krone', m: [sx, sy - 12 * gr], r: 6 * gr },
    ]);
  };
  const tanne = (/** @type {number} */ x, /** @type {number} */ y, gr = 1) => {
    const [sx, sy] = iso(x, y);
    dazu(x + y, [
      { t: 'linie', p: [[sx, sy], [sx, sy - 5 * gr]] },
      { t: 'poly', c: 'krone', p: [[sx - 5.5 * gr, sy - 4 * gr], [sx + 5.5 * gr, sy - 4 * gr], [sx, sy - 21 * gr]] },
    ]);
  };
  const figur = (/** @type {number} */ x, /** @type {number} */ y) => {
    const [sx, sy] = iso(x, y);
    dazu(x + y + 0.5, [
      { t: 'poly', c: 'figur', p: [[sx - 2.4, sy], [sx - 2.4, sy - 6.2], [sx - 1.6, sy - 7.6], [sx + 1.6, sy - 7.6], [sx + 2.4, sy - 6.2], [sx + 2.4, sy]] },
      { t: 'kreis', c: 'figur', m: [sx, sy - 10.3], r: 2.3 },
    ]);
  };
  const turm = (/** @type {number} */ x, /** @type {number} */ y) => {
    const [sx, sy] = iso(x, y);
    dazu(x + y + 2, [
      { t: 'poly', c: 'rechts', p: [[sx - 6, sy], [sx + 6, sy], [sx + 4.2, sy - 30], [sx - 4.2, sy - 30]] },
      { t: 'poly', c: 'dunkel', p: [[sx - 5.5, sy - 8], [sx + 5.5, sy - 8], [sx + 5.1, sy - 13], [sx - 5.1, sy - 13]] },
      { t: 'poly', c: 'dunkel', p: [[sx - 4.8, sy - 19], [sx + 4.8, sy - 19], [sx + 4.5, sy - 24], [sx - 4.5, sy - 24]] },
      { t: 'poly', c: 'oben', p: [[sx - 6.5, sy - 30], [sx + 6.5, sy - 30], [sx + 6.5, sy - 32], [sx - 6.5, sy - 32]] },
      { t: 'poly', c: 'figur', p: [[sx - 3.5, sy - 32], [sx + 3.5, sy - 32], [sx + 3.5, sy - 38], [sx - 3.5, sy - 38]] },
      { t: 'poly', c: 'dach', p: [[sx - 4.8, sy - 38], [sx + 4.8, sy - 38], [sx, sy - 44]] },
      { t: 'linie', p: [[sx + 6, sy - 35], [sx + 18, sy - 39]] },
      { t: 'linie', p: [[sx + 6, sy - 34], [sx + 17, sy - 31]] },
    ]);
  };
  const tisch = (/** @type {number} */ x, /** @type {number} */ y) =>
    dazu(x + y + 8, [
      { t: 'poly', c: 'rechts', p: [iso(x + 14, y, 0), iso(x + 14, y + 9, 0), iso(x + 14, y + 9, 5), iso(x + 14, y, 5)] },
      { t: 'poly', c: 'links', p: [iso(x, y + 9, 0), iso(x + 14, y + 9, 0), iso(x + 14, y + 9, 5), iso(x, y + 9, 5)] },
      { t: 'poly', c: 'oben', p: [iso(x, y, 5), iso(x + 14, y, 5), iso(x + 14, y + 9, 5), iso(x, y + 9, 5)] },
    ]);
  const schild = (/** @type {number} */ x, /** @type {number} */ y) => {
    const [sx, sy] = iso(x, y);
    dazu(x + y, [
      { t: 'linie', p: [[sx, sy], [sx, sy - 22]] },
      { t: 'poly', c: 'oben', p: [[sx, sy - 21], [sx + 11, sy - 21], [sx + 14, sy - 18.5], [sx + 11, sy - 16], [sx, sy - 16]] },
      { t: 'poly', c: 'oben', p: [[sx, sy - 14], [sx - 10, sy - 14], [sx - 13, sy - 11.5], [sx - 10, sy - 9], [sx, sy - 9]] },
    ]);
  };
  /** @param {Punkt[]} punkte */
  const weg = (punkte) => dazu(-99, [{ t: 'weg', p: punkte.map(([x, y]) => iso(x, y)) }]);

  if (!leer) {
    if (motiv === 'kisten') (kiste(-22, -6, 11), kiste(-10, -6, 11), kiste(-16.5, -6, 11, 11), baum(16, -20), tanne(24, -6), figur(8, 14), figur(14, 18));
    else if (motiv === 'turm') (weg([[-4, 2], [6, 12], [18, 22]]), turm(4, -12), baum(-22, 4), tanne(-14, 18, 0.9), figur(18, 8), figur(23, 4));
    else if (motiv === 'gruppe') (baum(-24, -16), figur(-2, -11), figur(7, -10), tisch(-6, -4), figur(-10, 10), figur(3, 12), figur(16, 2));
    else if (motiv === 'haus') (weg([[-3, 2], [6, 14], [10, 26]]), haus(-16, -14, 18, 13, 11, 8), baum(14, -16), baum(20, 0, 0.85), tanne(-26, 12, 0.9));
    else if (motiv === 'wegweiser') (weg([[-32, 10], [-10, 2], [8, -4], [26, -14]]), schild(0, -4), figur(-12, 10), tanne(18, 12), baum(-18, -20, 0.9));
    else (baum(-6, -4), tanne(10, 6), baum(-20, 8, 0.85));
    dinge.sort((a, b) => a.tiefe - b.tiefe);
  }
  return { oben, seite, unten, schicht, dinge };
}

/**
 * Die Illustration als Zeichnung auf 200 × 140. Eine Insel, die gerade entsteht, zeigt nur ihren gestrichelten Umriss
 * und einen Pinsel.
 * @param {{ start: number, motiv?: string, entsteht?: boolean, name: string }} was
 */
export function inselZeichnung({ start, motiv = 'baeume', entsteht = false, name }) {
  const zeichnung = svg('svg', { viewBox: '0 0 200 140', role: 'img', 'aria-label': name });
  const geo = geometrie(start, motiv, entsteht);
  const g = svg('g', { class: 'insel' });
  if (entsteht) {
    g.append(svg('path', { d: pfad(geo.oben, true), class: 'f-geist' }), svg('path', { d: pfad(geo.unten, true), class: 'f-geist' }));
    const pinsel = svg('g', { transform: 'translate(88 40)' });
    pinsel.append(svg('path', { d: symbolpfad('pinsel'), class: 'f-pinsel' }));
    g.append(pinsel);
  } else {
    g.append(
      svg('path', { d: pfad(geo.unten, true), class: 'f-unten' }),
      svg('path', { d: pfad(geo.seite, true), class: 'f-seite' }),
      svg('path', { d: pfad(geo.schicht), class: 'f-schicht' }),
      svg('path', { d: pfad(geo.oben, true), class: 'f-oben' }),
    );
    for (const { formen } of geo.dinge) {
      for (const f of formen) {
        if (f.t === 'poly') g.append(svg('path', { d: pfad(f.p, true), class: `f-${f.c}` }));
        else if (f.t === 'kreis') g.append(svg('circle', { cx: f.m[0], cy: f.m[1], r: f.r, class: `f-${f.c}` }));
        else g.append(svg('path', { d: pfad(f.p), class: f.t === 'weg' ? 'f-weg' : 'f-linie' }));
      }
    }
  }
  zeichnung.append(g);
  return zeichnung;
}

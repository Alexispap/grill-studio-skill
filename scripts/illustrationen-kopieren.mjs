// Holt die Illustrationen der Seite aus dem Paket react-open-doodles (MIT; die Zeichnungen „Open Doodles“ von Pablo
// Stanley) nach seite/illustrationen/: eine Auswahl unter deutschen Namen. Jede Zeichnung besteht aus Flächen in zwei
// Rollen, Tinte und Akzent; die Seite färbt sie je nach Darstellung oder mit den Gestaltungswerten. Schreibt daten.js
// (die Pfade, nur für die Seite) und namen.js (die Namen, auch für Schema und Skill), legt die Lizenz bei und führt die
// Liste der Namen im Skill nach. Die Seite lädt zur Laufzeit nichts von außen.
// Aufruf: npm run illustrationen
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const wurzel = fileURLToPath(new URL('..', import.meta.url));
const paket = `${wurzel}node_modules/react-open-doodles/`;
const ziel = `${wurzel}seite/illustrationen/`;

/** Deutscher Name → Zeichnung im Paket. Die Reihenfolge ist die der Liste im Skill. */
const AUSWAHL = {
  auspacken: 'Unboxing',
  lesen: 'ReadingSide',
  kaffee: 'Coffee',
  meditieren: 'Meditating',
  schweben: 'Levitate',
  laufen: 'Running',
  springen: 'Jumping',
  tanzen: 'Groovy',
  hund: 'DogJump',
  selfie: 'Selfie',
  sitzen: 'Sitting',
  liegen: 'Laying',
  spazieren: 'Strolling',
  liebe: 'Loving',
  eis: 'IceCream',
  rollschuh: 'RollerSkating',
  ausruhen: 'Chilling',
  zombie: 'Zombieing',
};

/** @typedef {{ tag: string, props: Record<string, string>, kinder: Knoten[] }} Knoten */
/** @typedef {[number, number, number, number, number, number]} Matrix a b c d e f wie in SVG */

// Das Paket baut seine Zeichnungen mit React. Hier reicht ein Ersatz, der nur den Baum aufschreibt.
const quelle = readFileSync(`${paket}dist/index.es.js`, 'utf8')
  .replace(/^import .*$/m, '')
  .replace(/^export \{([^}]*)\};?$/m, 'ergebnis = {$1};');
const umgebung = {
  React: { createElement: (/** @type {string} */ tag, /** @type {Record<string, string>} */ props, /** @type {Knoten[]} */ ...kinder) => ({ tag, props: props ?? {}, kinder }) },
  /** @type {Record<string, (farben: { ink: string, accent: string }) => Knoten>} */
  ergebnis: {},
};
runInNewContext(quelle, umgebung);

/** @param {Matrix} m @param {Matrix} n @returns {Matrix} erst n, dann m */
const mal = (m, n) => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

/** Eine Angabe wie `translate(68 18) rotate(5 537 97)` als Matrix und ihr Drehwinkel in Grad. @param {string | undefined} text */
function verschiebung(text) {
  /** @type {Matrix} */
  let m = [1, 0, 0, 1, 0, 0];
  let winkel = 0;
  for (const [, art, werte] of (text ?? '').matchAll(/(\w+)\(([^)]*)\)/g)) {
    const [a = 0, b = 0, c = 0] = (werte ?? '').trim().split(/[\s,]+/).map(Number);
    if (art === 'translate') m = mal(m, [1, 0, 0, 1, a, b]);
    else if (art === 'rotate') {
      const [cos, sin] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
      m = mal(m, mal([1, 0, 0, 1, b, c], mal([cos, sin, -sin, cos, 0, 0], [1, 0, 0, 1, -b, -c])));
      winkel += a;
    } else throw new Error(`Die Angabe ${art}(…) kennt dieses Skript nicht`);
  }
  return { m, winkel };
}

const ANZAHL = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

/**
 * Schreibt einen Pfad neu: an seinem Platz auf dem Blatt (die Verschiebungen seiner Gruppen sind eingerechnet), in
 * ganzen Zahlen und mit relativen Befehlen. Gerundet wird jeder Punkt für sich, damit sich nichts aufsummiert.
 * @param {string} d @param {Matrix} m @param {number} winkel @param {{ x1: number, y1: number, x2: number, y2: number }} rand
 */
function pfadNeu(d, m, winkel, rand) {
  const zahlen = /-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gy;
  /** @returns {[number, number]} */
  const an = (/** @type {number} */ x, /** @type {number} */ y) => {
    const [px, py] = [Math.round(m[0] * x + m[2] * y + m[4]), Math.round(m[1] * x + m[3] * y + m[5])];
    rand.x1 = Math.min(rand.x1, px);
    rand.y1 = Math.min(rand.y1, py);
    rand.x2 = Math.max(rand.x2, px);
    rand.y2 = Math.max(rand.y2, py);
    return [px, py];
  };
  let aus = '';
  // Wo der Pfad gerade steht und wo sein Teilpfad begann: genau (zum Weiterrechnen) und gerundet (zum Schreiben).
  let [x, y, x0, y0] = [0, 0, 0, 0];
  let [rx, ry, rx0, ry0] = [0, 0, 0, 0];
  let letzter = '';
  const schreiben = (/** @type {string} */ befehl, /** @type {number[]} */ werte) => {
    aus += (befehl === letzter && befehl !== 'm' ? ' ' : befehl) + werte.join(' ');
    letzter = befehl;
  };
  for (const [, befehl = '', rest = ''] of d.matchAll(/([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g)) {
    const art = befehl.toLowerCase();
    const relativ = befehl === art;
    /** @type {number[]} */
    const alle = [];
    // Hinter einem Bogen stehen zwei einzelne Ziffern (0 oder 1) oft ohne Abstand; sie sind keine mehrstelligen Zahlen.
    for (let stelle = 0; ; ) {
      while (/[\s,]/.test(rest[stelle] ?? 'x')) stelle++;
      if (stelle >= rest.length) break;
      const imBogen = art === 'a' && [3, 4].includes(alle.length % 7);
      if (imBogen) alle.push(Number(rest[stelle++]));
      else {
        zahlen.lastIndex = stelle;
        const treffer = zahlen.exec(rest);
        if (!treffer) throw new Error(`Der Pfad lässt sich nicht lesen: …${rest.slice(stelle, stelle + 20)}`);
        alle.push(Number(treffer[0]));
        stelle = zahlen.lastIndex;
      }
    }
    if (art === 'z') {
      schreiben('z', []);
      [x, y, rx, ry] = [x0, y0, rx0, ry0];
      continue;
    }
    const je = ANZAHL[/** @type {keyof typeof ANZAHL} */ (art)];
    for (let i = 0; i + je <= alle.length; i += je) {
      const w = alle.slice(i, i + je);
      const [bx, by] = relativ ? [x, y] : [0, 0];
      // Nach dem ersten Punkt eines „m“ folgen Linien.
      const diese = art === 'm' && i ? 'l' : art;
      if (diese === 'h' || diese === 'v' || diese === 'l' || diese === 'm' || diese === 't') {
        const [nx, ny] = diese === 'h' ? [bx + (w[0] ?? 0), y] : diese === 'v' ? [x, by + (w[0] ?? 0)] : [bx + (w[0] ?? 0), by + (w[1] ?? 0)];
        const [px, py] = an(nx, ny);
        schreiben(diese === 'm' ? 'm' : diese === 't' ? 't' : 'l', [px - rx, py - ry]);
        [x, y, rx, ry] = [nx, ny, px, py];
        if (diese === 'm') [x0, y0, rx0, ry0] = [x, y, rx, ry];
      } else if (diese === 'a') {
        const [nx, ny] = [bx + (w[5] ?? 0), by + (w[6] ?? 0)];
        const [px, py] = an(nx, ny);
        schreiben('a', [Math.round(w[0] ?? 0), Math.round(w[1] ?? 0), Math.round((w[2] ?? 0) + winkel), w[3] ?? 0, w[4] ?? 0, px - rx, py - ry]);
        [x, y, rx, ry] = [nx, ny, px, py];
      } else {
        // Kurven: Stützpunkte und Ziel, alle bezogen auf den Punkt, an dem der Pfad vor dem Befehl stand.
        /** @type {number[]} */
        const neu = [];
        let [nx, ny, px, py] = [x, y, rx, ry];
        for (let k = 0; k < je; k += 2) {
          [nx, ny] = [bx + (w[k] ?? 0), by + (w[k + 1] ?? 0)];
          [px, py] = an(nx, ny);
          neu.push(px - rx, py - ry);
        }
        schreiben(diese, neu);
        [x, y, rx, ry] = [nx, ny, px, py];
      }
    }
  }
  return aus.replace(/ -/g, '-');
}

/** @type {Record<string, [string, [string, string][]]>} */
const daten = {};
for (const [name, englisch] of Object.entries(AUSWAHL)) {
  const zeichnen = umgebung.ergebnis[`${englisch}Doodle`];
  if (!zeichnen) throw new Error(`react-open-doodles kennt die Zeichnung ${englisch} nicht`);
  /** @type {[string, string][]} */
  const flaechen = [];
  const rand = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
  /** @param {Knoten} knoten @param {string} rolle @param {Matrix} m @param {number} winkel */
  const gehen = (knoten, rolle, m, winkel) => {
    const eigene = verschiebung(knoten.props.transform);
    const [hier, drehung] = [mal(m, eigene.m), winkel + eigene.winkel];
    const fuellung = knoten.props.fill;
    const seine = fuellung === 'a' || fuellung === 'i' ? fuellung : rolle;
    if (knoten.tag === 'path') flaechen.push([seine || 'i', pfadNeu(knoten.props.d ?? '', hier, drehung, rand)]);
    else if (knoten.tag === 'g' || knoten.tag === 'svg') for (const kind of knoten.kinder) gehen(kind, seine, hier, drehung);
    else throw new Error(`${englisch}: Die Form ${knoten.tag} kennt dieses Skript nicht`);
  };
  gehen(zeichnen({ ink: 'i', accent: 'a' }), '', [1, 0, 0, 1, 0, 0], 0);
  // Der Ausschnitt ist die Zeichnung selbst mit etwas Luft, nicht das ganze Blatt von 1024 × 768.
  const luft = 12;
  daten[name] = [`${rand.x1 - luft} ${rand.y1 - luft} ${rand.x2 - rand.x1 + 2 * luft} ${rand.y2 - rand.y1 + 2 * luft}`, flaechen];
}

const { version } = JSON.parse(readFileSync(`${paket}package.json`, 'utf8'));
mkdirSync(ziel, { recursive: true });
writeFileSync(
  `${ziel}LIZENZ-open-doodles.txt`,
  `Die Illustrationen in daten.js stammen aus dem npm-Paket react-open-doodles@${version} (https://github.com/lunahq/react-open-doodles),\n` +
    'einer Fassung der „Open Doodles“ von Pablo Stanley (https://www.opendoodles.com). Sie sind hier umgerechnet: beschnitten,\n' +
    'auf ganze Zahlen gerundet und statt mit festen Farben mit zwei Farbrollen (Tinte, Akzent) versehen.\n\n' +
    'Lizenz der Zeichnungen: CC0 (gemeinfrei). Laut https://www.opendoodles.com/about dürfen sie für jeden Zweck kopiert,\n' +
    'verändert und weitergegeben werden; eine Namensnennung ist nicht nötig (Stand der Seite: November 2026).\n\n' +
    'Lizenz des Pakets, aus dem die Dateien stammen:\n\n' +
    readFileSync(`${paket}LICENSE`, 'utf8'),
);
const kopf = `// Erzeugt von scripts/illustrationen-kopieren.mjs aus react-open-doodles@${version} (MIT). Lizenz: LIZENZ-open-doodles.txt\n`;
// Ein Objekt in JSON-Form: Der Export liest es als Text und bettet nur die benutzten Illustrationen in blueprint.html ein.
// Je Illustration: ihr Ausschnitt (viewBox) und ihre Flächen, jede mit Rolle („i“ Tinte, „a“ Akzent) und Pfad.
writeFileSync(`${ziel}daten.js`, `${kopf}export const ILLUSTRATIONSDATEN = ${JSON.stringify(daten).replace(/\]\]\],"/g, ']]],\n"')};\n`);
writeFileSync(
  `${ziel}namen.js`,
  `${kopf}// @ts-check\n/** Die Illustrationen, die das Feld \`figur\` kennt, in der Reihenfolge der Liste im Skill. */\n` +
    `export const FIGUREN = /** @type {const} */ (${JSON.stringify(Object.keys(daten))});\n`,
);

// Der Skill nennt Claude jeden Namen; test/plugin.test.ts hält beides zusammen.
const skill = `${wurzel}skills/grill-studio/bausteine.md`;
const text = readFileSync(skill, 'utf8');
const zeile = /^- Illustrationen[^:\n]*: .*$/m;
if (!zeile.test(text)) throw new Error('bausteine.md hat keine Zeile „- Illustrationen …: …“');
writeFileSync(skill, text.replace(zeile, (alt) => `${alt.slice(0, alt.indexOf(': '))}: ${Object.keys(daten).map((name) => `\`${name}\``).join(', ')}.`));

console.log(`${Object.keys(daten).length} Illustrationen nach ${ziel} geschrieben (${JSON.stringify(daten).length} Zeichen).`);

// Kopiert die Schriften der Seite aus den @fontsource-variable-Paketen nach seite/schriften/
// und schreibt dazu schriften.css. Die Seite lädt zur Laufzeit nichts von einem CDN.
// Aufruf: npm run schriften
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const wurzel = fileURLToPath(new URL('..', import.meta.url));
const ziel = `${wurzel}seite/schriften/`;

const BEREICHE = {
  latin:
    'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  'latin-ext':
    'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
};

const SCHRIFTEN = [
  { familie: 'Fraunces', paket: 'fraunces', achsen: 'opsz', gewicht: '100 900' },
  { familie: 'Inter', paket: 'inter', achsen: 'wght', gewicht: '100 900' },
  { familie: 'JetBrains Mono', paket: 'jetbrains-mono', achsen: 'wght', gewicht: '100 800' },
  { familie: 'Caveat', paket: 'caveat', achsen: 'wght', gewicht: '400 700' },
  // Nur für das Blatt Gestaltung: die Schrift „freundlich“ eines Vorhabens.
  { familie: 'Nunito', paket: 'nunito', achsen: 'wght', gewicht: '200 1000' },
];

mkdirSync(ziel, { recursive: true });
let css = '/* Erzeugt von scripts/schriften-kopieren.mjs. Lizenzen: OFL-*.txt */\n';
for (const s of SCHRIFTEN) {
  const paket = `${wurzel}node_modules/@fontsource-variable/${s.paket}/`;
  copyFileSync(`${paket}LICENSE`, `${ziel}OFL-${s.paket}.txt`);
  for (const [bereich, unicode] of Object.entries(BEREICHE)) {
    const datei = `${s.paket}-${bereich}-${s.achsen}-normal.woff2`;
    copyFileSync(`${paket}files/${datei}`, `${ziel}${datei}`);
    css += `@font-face{font-family:'${s.familie}';font-style:normal;font-display:swap;font-weight:${s.gewicht};src:url(${datei}) format('woff2-variations');unicode-range:${unicode}}\n`;
  }
}
writeFileSync(`${ziel}schriften.css`, css);
console.log(`Schriften nach ${ziel} kopiert.`);

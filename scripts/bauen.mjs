// Bündelt den Studio-Server in eine Datei (dist/studio-server.js), damit das installierte Plugin
// ohne `npm install` läuft, und schreibt die Lizenzen der gebündelten Pakete nach dist/LIZENZEN.txt.
// Bündelt außerdem die Skripte der Seite (dist/ansicht.js), die der Export in blueprint.html einbettet.
// Aufruf: npm run build
import { build } from 'esbuild';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const wurzel = fileURLToPath(new URL('..', import.meta.url));

const { metafile } = await build({
  absWorkingDir: wurzel,
  entryPoints: ['src/server.ts'],
  outfile: 'dist/studio-server.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  minify: true,
  metafile: true,
  // Gebündelte CommonJS-Pakete brauchen require auch im ESM-Bündel.
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
});

// Nur die nach dem Tree-Shaking enthaltenen Dateien tragen zum verteilten Bündel bei.
/** @param {import('esbuild').Metafile} daten */
function enthaltenePakete(daten) {
  const pakete = new Set();
  for (const ausgabe of Object.values(daten.outputs)) {
    for (const [eingabe, anteil] of Object.entries(ausgabe.inputs)) {
      if (!anteil.bytesInOutput) continue;
      const treffer = eingabe.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//);
      if (treffer) pakete.add(treffer[1]);
    }
  }
  return [...pakete].sort();
}

const pakete = enthaltenePakete(metafile);
let text = 'Lizenzen der in dist/studio-server.js gebündelten Pakete\n';
for (const ordner of pakete) {
  const { name, version, license } = JSON.parse(readFileSync(`${wurzel}${ordner}/package.json`, 'utf8'));
  const dateien = readdirSync(`${wurzel}${ordner}`, { withFileTypes: true })
    .filter((d) => d.isFile() && /^(?:licen[cs]e|notice|copying)(?:[._-]|$)/i.test(d.name))
    .map((d) => d.name).sort();
  if (!dateien.some((d) => /^(?:licen[cs]e|copying)/i.test(d))) throw new Error(`Lizenzdatei fehlt für ${name}@${version}`);
  text += `\n${'='.repeat(72)}\n${name}@${version} (${license})\n${'='.repeat(72)}\n`;
  for (const datei of dateien) {
    const inhalt = readFileSync(join(wurzel, ordner, datei), 'utf8').trim();
    if (!inhalt) throw new Error(`Leere Lizenzdatei: ${ordner}/${datei}`);
    text += inhalt + '\n';
  }
}
writeFileSync(`${wurzel}dist/LIZENZEN.txt`, text);
console.log(`dist/studio-server.js gebaut, ${pakete.length} Pakete in dist/LIZENZEN.txt`);

// blueprint.html öffnet sich ohne Server, also ohne Module, die nachgeladen werden: alle Skripte der Seite in einer
// Datei. Sie enthält nur eigenen Code, keine fremden Pakete. Die Bibliotheken der Seite (Symbole, Illustrationen) stehen nicht darin:
// An ihrer Stelle liest eingebettet.js, was der Export für diesen einen Blueprint einbettet (src/export.ts).
const ansicht = await build({
  absWorkingDir: wurzel,
  entryPoints: ['seite/studio.js'],
  outfile: 'dist/ansicht.js',
  bundle: true,
  platform: 'browser',
  metafile: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  plugins: [
    {
      name: 'bibliotheken-eingebettet',
      setup(bauen) {
        bauen.onResolve({ filter: /\/daten\.js$/ }, ({ path, resolveDir }) => ({ path: join(resolveDir, dirname(path), 'eingebettet.js') }));
      },
    },
  ],
});
const fremdePakete = enthaltenePakete(ansicht.metafile);
if (fremdePakete.length) {
  throw new Error(`Neue Bibliotheken in dist/ansicht.js. Ihre Lizenzen in blueprint.html ergänzen: ${fremdePakete.join(', ')}`);
}
console.log('dist/ansicht.js gebaut');

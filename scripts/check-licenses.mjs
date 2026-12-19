// Flag changes in declared licenses for review. Bundled notices are checked separately.
import { readFileSync, existsSync } from 'node:fs';
const allowed = new Set(['MIT','OFL-1.1','Apache-2.0','BSD-3-Clause','ISC','BSD-2-Clause','MPL-2.0','0BSD']);
const packages = JSON.parse(readFileSync('package-lock.json','utf8')).packages;
const counts = new Map();
for (const [path, pkg] of Object.entries(packages)) {
  if (!allowed.has(pkg.license)) throw Error('Review license for ' + path + ' (' + pkg.license + ')');
  if (path && (!pkg.integrity || !pkg.resolved?.startsWith('https://registry.npmjs.org/'))) {
    throw Error('Review package origin and integrity for ' + path);
  }
  counts.set(pkg.license, (counts.get(pkg.license) ?? 0) + 1);
}
for (const file of ['LICENSE','dist/LIZENZEN.txt','THIRD_PARTY.md','skills/grill-studio/references/LICENSE-mattpocock-skills.txt',
  'seite/symbole/LIZENZ-lucide.txt','seite/illustrationen/LIZENZ-open-doodles.txt',
  ...['inter','fraunces','nunito','jetbrains-mono','caveat'].map(name=>'seite/schriften/OFL-'+name+'.txt')]) {
  if (!existsSync(file) || !readFileSync(file,'utf8').trim()) throw Error('Missing notice ' + file);
}
console.log('Declared licenses including the project', Object.fromEntries(counts));

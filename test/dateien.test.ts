import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { blueprintExportieren } from '../src/export.js';
import { erstelleAblage } from '../src/stand.js';

let repo: string;
beforeEach(async () => { repo = await mkdtemp(join(tmpdir(), 'studio-sicherung-')); });
afterEach(async () => { await rm(repo, { recursive: true, force: true }); });
const exportieren = () => blueprintExportieren(repo, {
  vorhaben: 'Beispiel', idee: 'Test', runde: null, runden: [], speicherort: repo,
  zurueckgestellt: [], gliederung: [], offeneFragen: [], begriffe: [], adrs: [],
});

it('bewahrt beide vorherigen Exporte und lässt den lokalen Pfad aus den Ergebnissen heraus', async () => {
  await exportieren();
  expect(await readdir(repo)).not.toContain('backups');
  for (const name of ['blueprint.html', 'steckbrief.md']) {
    expect(await readFile(join(repo, name), 'utf8')).not.toContain(repo);
    await writeFile(join(repo, name), 'Manuell ' + name);
  }
  await exportieren();
  const archiv = join(repo, 'backups');
  const stufe = (await readdir(archiv))[0]!;
  await exportieren();
  expect(await readdir(archiv)).toHaveLength(2);
  for (const name of ['blueprint.html', 'steckbrief.md']) {
    expect(await readFile(join(archiv, stufe, name), 'utf8')).toBe('Manuell ' + name);
  }
});

it('ersetzt keine Datei, wenn das Archiv blockiert ist', async () => {
  await writeFile(join(repo, 'backups'), 'belegt');
  await writeFile(join(repo, 'steckbrief.md'), 'Original');
  await expect(exportieren()).rejects.toThrow('backups');
  expect(await readFile(join(repo, 'steckbrief.md'), 'utf8')).toBe('Original');
  expect(await readdir(repo)).not.toContain('blueprint.html');
});

it('verweigert verknüpfte Arbeitsordner auch nach dem Öffnen', async () => {
  const ablage = erstelleAblage(repo);
  const v = await ablage.oeffnen('Test', 'Idee');
  await mkdir(join(repo, 'anderer'));
  await symlink(join(repo, 'anderer'), join(repo, 'docs'), 'dir');
  await expect(ablage.speichern(v)).rejects.toThrow('docs');
  await expect(ablage.oeffnen('Test', 'Idee')).rejects.toThrow('docs');
  expect(await readdir(join(repo, 'anderer'))).toEqual([]);
});

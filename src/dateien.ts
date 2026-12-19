import { lstat, mkdir, open, rename, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join, relative, sep, isAbsolute, resolve } from 'node:path';

export async function pruefePfad(pfad: string, typ: 'Datei' | 'Ordner') {
  const info = await lstat(pfad).catch((e: NodeJS.ErrnoException) => {
    if (e.code !== 'ENOENT') throw e;
  });
  if (!info) return false;
  if (typ === 'Ordner' ? !info.isDirectory() : !info.isFile() || info.nlink !== 1) {
    throw new Error(`Kein regulärer ${typ} oder verknüpftes Ziel: ${pfad}`);
  }
  return true;
}

// Keine rekursive Erstellung durch bereits vorhandene Verknüpfungen.
export async function projektpfad(repo: string, ziel: string, anlegen = false) {
  const teil = relative(repo, ziel);
  if (isAbsolute(teil) || teil.split(sep).includes('..')) throw new Error('Ziel außerhalb des Projekts');
  let ort = resolve(repo);
  if (!await pruefePfad(ort, 'Ordner')) throw new Error('Projektordner fehlt');
  for (const name of teil.split(sep).filter(Boolean)) {
    ort = join(ort, name);
    if (!await pruefePfad(ort, 'Ordner')) {
      if (!anlegen) return;
      await mkdir(ort, { mode: 0o700 });
    }
  }
}

export async function ersetzen(repo: string, ordner: string, name: string, text: string) {
  await projektpfad(repo, ordner, true);
  const ziel = join(ordner, name);
  const tmp = join(ordner, '.' + randomUUID() + '.neu');
  const datei = await open(tmp, 'wx', 0o600);
  try {
    try { await datei.writeFile(text); } finally { await datei.close(); }
    await projektpfad(repo, ordner);
    await pruefePfad(ziel, 'Datei');
    await rename(tmp, ziel);
  } catch (e) {
    await rm(tmp, { force: true });
    throw e;
  }
}

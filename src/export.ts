// Blueprint-Export nach „Passt so“: blueprint.html ist die Seite des Studios als eigenständige Datei nur zum Ansehen
// (gleiche Darstellung, Schriften, Skripte und Blueprint eingebettet, ohne Server); steckbrief.md ist der Steckbrief als
// Text. Beide entstehen im Ordner des Vorhabens neben blueprint.json.
import { ersetzen as dateiErsetzen, projektpfad, pruefePfad } from './dateien.js';
import { constants } from 'node:fs';
import { copyFile, mkdtemp, readFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASPEKTE, fensterDerScreens } from '../seite/gestaltungswerte.js';
import { FIGUREN } from '../seite/illustrationen/namen.js';
import { EIGENE_SYMBOLE, SYMBOLNAMEN } from '../seite/symbole/namen.js';
import { gestaltungAlsMarkdown } from './gestaltung.js';
import type { Zustand } from './seite.js';

/** Die Dateien des Exports, in dieser Reihenfolge auch im Rundenergebnis. */
export const EXPORTDATEIEN = ['blueprint.html', 'steckbrief.md'] as const;

// Aus src/ wie aus dist/ liegt die Seite eine Ebene höher in seite/ und ihr Bündel in dist/.
const SEITE = fileURLToPath(new URL('../seite/', import.meta.url));
/** Die Skripte der Seite in einer Datei, gebaut von npm run build aus seite/studio.js. */
const ANSICHT = fileURLToPath(new URL('../dist/ansicht.js', import.meta.url));

const SCHRIFTTYPEN: Record<string, string> = { '.woff2': 'font/woff2' };

/**
 * Schreibt blueprint.html und steckbrief.md in den Ordner des Vorhabens. `zustand` ist das, was die Seite nach
 * „Passt so“ zeigt. Jede Datei entsteht erst in einer Hilfsdatei: Ein Abbruch hinterlässt nie eine halbe.
 */
export async function blueprintExportieren(ordner: string, zustand: Zustand, repo = ordner): Promise<void> {
  const ansicht = schlussansicht(zustand);
  const inhalte: Record<(typeof EXPORTDATEIEN)[number], string> = {
    'blueprint.html': await alsHtml(ansicht),
    'steckbrief.md': alsMarkdown(ansicht),
  };
  await projektpfad(repo, ordner, true);
  const vorhanden: string[] = [];
  for (const name of EXPORTDATEIEN) {
    if (await pruefePfad(join(ordner, name), 'Datei')) vorhanden.push(name);
  }
  // Erst alle vorhandenen Exporte sichern. Bei einem Fehler bleiben die Originale unangetastet.
  if (vorhanden.length) {
    const archiv = join(ordner, 'backups');
    await projektpfad(repo, archiv, true);
    const ziel = await mkdtemp(join(archiv, new Date().toISOString().replaceAll(':', '-') + '-'));
    for (const name of vorhanden) {
      await copyFile(join(ordner, name), join(ziel, name), constants.COPYFILE_EXCL);
    }
  }
  for (const name of EXPORTDATEIEN) await dateiErsetzen(repo, ordner, name, inhalte[name]);
}

/**
 * Nur die Schlussansicht weitergeben. Die Antworten stecken auch in den Tooltips der Gliederung.
 * Der Arbeitsstand bleibt vollständig in blueprint.json. Schon die Auswahl eingebetteter Bilder
 * darf nur die Schlussansicht sehen.
 */
function schlussansicht(z: Zustand): Zustand {
  const sichtbar = new Set(z.gliederung.map((e) => e.id));
  const ansicht: Zustand = {
    vorhaben: z.vorhaben,
    idee: z.idee,
    runden: [],
    runde: null,
    zurueckgestellt: [],
    gliederung: z.gliederung.map(({ id, kurz, tiefe, zustand }) => ({ id, kurz, tiefe, zustand })),
    offeneFragen: z.offeneFragen.filter((o) => sichtbar.has(o.entscheidung)),
    begriffe: z.begriffe.map(({ name, definition }) => ({ name, definition })),
    adrs: z.adrs.map(({ nummer, titel }) => ({ nummer, titel })),
  };
  if (!z.skizze) return ansicht;

  // Das Studio hat inaktive Teile schon ausgeblendet. Ist dadurch ein ganzer Schritt
  // oder eine Stufe leer, zeigt die Seite auch deren Überschriften nicht mehr.
  const { entwurf, inTusche } = z.skizze;
  const bausteine = entwurf.bausteine
    .map((b) => b.typ === 'region' ? { ...b, kinder: b.kinder?.filter((stufe) => stufe.kinder?.length) } : b)
    .filter((b) => b.kinder?.length);
  const gestaltung = entwurf.gestaltung && structuredClone(entwurf.gestaltung);
  if (gestaltung) {
    if (!fensterDerScreens(bausteine).some(({ fenster }) => fenster.id === gestaltung.fenster)) delete gestaltung.fenster;
    for (const aspekt of ASPEKTE) {
      const wert = gestaltung[aspekt];
      if (wert.entscheidung && !sichtbar.has(wert.entscheidung)) delete wert.entscheidung;
    }
  }
  ansicht.skizze = {
    entwurf: { blaetter: entwurf.blaetter, bausteine, steckbrief: entwurf.steckbrief, gestaltung,
      testlauf: entwurf.testlauf?.filter(s => !s.entscheidung || inTusche.includes(s.entscheidung)),
      uebergabe: entwurf.uebergabe },
    inTusche: inTusche.filter((id) => sichtbar.has(id)),
    eigeneAntworten: [],
  };
  return ansicht;
}

/**
 * Der Steckbrief mit dem, was bestätigt ist: Vorhaben und Idee, die Abschnitte in der Reihenfolge ihrer ersten Zeile,
 * dann die Gestaltung (ihre Werte und die CSS-Variablen daraus, für den Bau des Vorhabens), zuletzt die Offenen Fragen. Eine Zeile, deren Entscheidung nicht in Tusche steht, beruht auf einer unbestätigten
 * Empfehlung (in der Seitenleiste Bleistift) und fehlt; ihre Entscheidung steht als Offene Frage da. Eigene Antworten
 * zeigt nur die Seitenleiste gesondert: Nach „Passt so“ sind alle eingezeichnet.
 */
function alsMarkdown({ vorhaben, idee, skizze, offeneFragen }: Zustand): string {
  const inTusche = new Set(skizze?.inTusche);
  const abschnitte = new Map<string, string[]>();
  for (const zeile of skizze?.entwurf.steckbrief ?? []) {
    if (zeile.entscheidung && !inTusche.has(zeile.entscheidung)) continue;
    abschnitte.set(zeile.abschnitt, [...(abschnitte.get(zeile.abschnitt) ?? []), einzeilig(zeile.text)]);
  }
  const gestaltung = skizze?.entwurf.gestaltung;
  const plan = skizze?.entwurf.uebergabe;
  const alsAbschnitt = ([abschnitt, zeilen]: [string, string[]]) => `## ${einzeilig(abschnitt)}\n\n${zeilen.map((z) => `- ${z}`).join('\n')}`;
  return (
    [
      `# ${einzeilig(vorhaben)}`,
      ...(idee.trim() ? [einzeilig(idee)] : []),
      ...[...abschnitte].map(alsAbschnitt),
      ...(plan ? [alsAbschnitt(['Anforderungen', plan.anforderungen.map(einzeilig)]),
         alsAbschnitt(['Datenmodell', plan.datenmodell.map(einzeilig)]),
         alsAbschnitt(['Abnahmekriterien', plan.abnahme.map(einzeilig)])] : []),
      ...(skizze?.entwurf.testlauf?.length ? [alsAbschnitt(['Testablauf', skizze.entwurf.testlauf.flatMap(s =>
        [einzeilig(s.aktion + ' → ' + s.ergebnis), ...(s.sonderfaelle ?? []).map(f=>einzeilig(f.fall+' → '+f.ergebnis))])])] : []),
      ...(gestaltung ? [gestaltungAlsMarkdown(gestaltung, inTusche)] : []),
      ...(offeneFragen.length ? [alsAbschnitt(['Offene Fragen', offeneFragen.map((o) => einzeilig(o.frage))])] : []),
    ].join('\n\n') + '\n'
  );
}

const einzeilig = (text: string) => text.replace(/\s+/g, ' ').trim();

/**
 * Die Seite aus seite/index.html mit allem eingebettet: Stylesheets samt Schriften als data:-URLs, das Bündel der
 * Skripte und der Zustand als JSON. Findet die Seite ihn eingebettet, zeigt sie ihn nur an (seite/studio.js).
 * Lädt index.html etwas, das sich so nicht einbetten lässt, ist das ein Fehler statt einer Datei, die nur mit Server geht.
 */
async function alsHtml(zustand: Zustand): Promise<string> {
  const symbole = await benutzt('symbole', zustand, SYMBOLNAMEN, EIGENE_SYMBOLE);
  const illustrationen = await benutzt('illustrationen', zustand, FIGUREN, []);
  const lizenzen = new Set(['../LICENSE']);
  let html = await readFile(join(SEITE, 'index.html'), 'utf8');
  html = await ersetzen(html, /<link rel="stylesheet" href="([^"]+)">/g, async (href) => `<style>\n${await cssEinbetten(href, lizenzen)}\n</style>`);
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${alsHtmlText(zustand.vorhaben)} – Grill Studio</title>`);
  if (Object.keys(symbole).length) lizenzen.add('symbole/LIZENZ-lucide.txt');
  if (Object.keys(illustrationen).length) lizenzen.add('illustrationen/LIZENZ-open-doodles.txt');
  // Auch eine einzeln weitergegebene HTML-Datei enthält die Hinweise der mitgelieferten Schriften und Grafiken.
  const hinweise = await Promise.all([...lizenzen].map(async (pfad) => {
    const text = (await readFile(join(SEITE, pfad), 'utf8')).trim();
    if (!text) throw new Error(`Lizenztext fehlt in ${pfad}`);
    return alsHtmlText(text);
  }));
  if (!html.includes('</body>')) throw new Error('seite/index.html fehlt das schließende body-Tag');
  html = html.replace('</body>', () =>
    `<details id="lizenzen" style="padding:12px 18px;font-size:13px"><summary style="cursor:pointer">Lizenzen</summary>` +
    `<pre style="white-space:pre-wrap;overflow-wrap:anywhere">${hinweise.join('\n\n')}</pre></details>\n</body>`,
  );
  const teile = html.split('<script type="module" src="studio.js"></script>');
  if (teile.length !== 2 || teile.some((teil) => /<(?:script|link|img)\b[^>]*\b(?:src|href)=/i.test(teil))) {
    throw new Error('seite/index.html lädt Dateien, die blueprint.html nicht einbetten kann');
  }
  const skripte = await readFile(ANSICHT, 'utf8').catch((grund: NodeJS.ErrnoException) => {
    throw grund.code === 'ENOENT' ? new Error(`${ANSICHT} fehlt; npm run build baut es`) : grund;
  });
  return teile.join(
    `<script type="application/json" id="blueprint">${alsJson(zustand)}</script>\n` +
      `<script type="application/json" id="symbole">${alsJson(symbole)}</script>\n` +
      `<script type="application/json" id="illustrationen">${alsJson(illustrationen)}</script>\n` +
      `<script type="module">\n${skripte.replace(/<\/script/gi, '<\\/script')}\n</script>`,
  );
}

const alsJson = (wert: unknown) => JSON.stringify(wert).replace(/</g, '\\u003c');

/**
 * Aus einer Bibliothek der Seite (seite/<bibliothek>/daten.js, ein Objekt in JSON-Form) nur die Einträge, deren Name
 * irgendwo im Zustand als Text steht, dazu die, die die Seite von sich aus zeichnet. So wächst blueprint.html nicht mit
 * der Bibliothek, sondern mit dem, was der Blueprint benutzt.
 */
async function benutzt(bibliothek: string, zustand: Zustand, namen: readonly string[], immer: readonly string[]): Promise<Record<string, unknown>> {
  const bekannt = new Set(namen);
  const gefunden = new Set(immer);
  const suchen = (wert: unknown): void => {
    if (typeof wert === 'string') {
      if (bekannt.has(wert)) gefunden.add(wert);
    } else if (Array.isArray(wert)) wert.forEach(suchen);
    else if (typeof wert === 'object' && wert !== null) Object.values(wert).forEach(suchen);
  };
  suchen(zustand);
  const text = await readFile(join(SEITE, bibliothek, 'daten.js'), 'utf8');
  const daten = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as Record<string, unknown>;
  return Object.fromEntries(Object.entries(daten).filter(([name]) => gefunden.has(name)));
}

/** Ein Stylesheet der Seite; seine Schriften (url(…) relativ zur Datei) werden data:-URLs. */
async function cssEinbetten(href: string, lizenzen: Set<string>): Promise<string> {
  const datei = join(SEITE, href);
  const css = await readFile(datei, 'utf8');
  return ersetzen(css, /url\(([^)'"]+)\)/g, async (pfad) => {
    if (pfad.startsWith('data:')) return `url(${pfad})`;
    const typ = SCHRIFTTYPEN[extname(pfad)];
    if (!typ) throw new Error(`${href} verweist auf ${pfad}, das blueprint.html nicht einbetten kann`);
    // Namensschema aus scripts/schriften-kopieren.mjs. Latin und Latin-Ext teilen sich eine Lizenz.
    const familie = /^([a-z0-9-]+)-latin-/.exec(pfad)?.[1];
    if (!familie) throw new Error(`Keine Schriftlizenz für ${pfad} zugeordnet`);
    lizenzen.add(`schriften/OFL-${familie}.txt`);
    return `url(data:${typ};base64,${(await readFile(join(dirname(datei), pfad))).toString('base64')})`;
  });
}

/** Wie String.replace mit einer asynchronen Ersetzung; sie bekommt die erste Gruppe des Treffers. */
async function ersetzen(text: string, muster: RegExp, ersatz: (gruppe: string) => Promise<string>): Promise<string> {
  let ergebnis = '';
  let bis = 0;
  for (const treffer of text.matchAll(muster)) {
    ergebnis += text.slice(bis, treffer.index) + (await ersatz(treffer[1] ?? ''));
    bis = treffer.index + treffer[0].length;
  }
  return ergebnis + text.slice(bis);
}

const alsHtmlText = (text: string) =>
  text.replace(/[&<>"]/g, (zeichen) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[zeichen] ?? zeichen);

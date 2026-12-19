// Das Plugin bringt Skill und Studio-Server mit: Claude Code startet den Server so, wie plugin.json es angibt.
// Die Server-Konfiguration steht bewusst im Manifest und nicht in einer .mcp.json im Hauptordner:
// Die würde Claude Code auch in jeder Sitzung laden, die in diesem Repo arbeitet, wo ${CLAUDE_PLUGIN_ROOT} fehlt.
// Voraussetzung: `npm run build` (macht `npm test` vorab).
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { getDefaultEnvironment, StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, expect, it, vi } from 'vitest';
import type { Stand } from '../src/stand.js';
import { FIGUREN } from '../seite/illustrationen/namen.js';
import { MOTIVE } from '../seite/insel.js';
import { EIGENE_SYMBOLE, SYMBOLGRUPPEN, SYMBOLNAMEN } from '../seite/symbole/namen.js';
import { ASPEKTE, GESTALTUNGSWERTE } from '../seite/gestaltungswerte.js';
import { BAUSTEINTYPEN, felderVon, FENSTERARTEN, type Bausteintyp } from '../src/bausteine.js';
import { idee, runde3, vorhaben } from './fixtures/team-einladungen.js';
import { abgabe, rundeAngezeigt, textAus } from './testumgebung.js';

const wurzel = fileURLToPath(new URL('..', import.meta.url));
const lesen = (datei: string) => readFileSync(`${wurzel}${datei}`, 'utf8');

const aufraeumen: (() => unknown)[] = [];
afterEach(async () => {
  for (const schritt of aufraeumen.splice(0).reverse()) await schritt();
});

/** Startet den gebündelten Server so, wie Claude Code es nach plugin.json tut. */
async function pluginServerStarten(umgebung?: Record<string, string>) {
  const { mcpServers } = JSON.parse(lesen('.claude-plugin/plugin.json')) as {
    mcpServers: Record<string, { command: string; args: string[] }>;
  };
  const eintrag = mcpServers['grill-studio']!;
  const client = new Client({ name: 'test', version: '0' });
  await client.connect(
    new StdioClientTransport({
      command: eintrag.command === 'node' ? process.execPath : eintrag.command,
      args: eintrag.args.map((a) => a.replace('${CLAUDE_PLUGIN_ROOT}', wurzel.replace(/\/$/, ''))),
      cwd: '/',
      stderr: 'pipe',
      ...(umgebung ? { env: { ...getDefaultEnvironment(), ...umgebung } } : {}),
    }),
  );
  aufraeumen.push(() => client.close());
  return client;
}

const oeffnen = async (client: Client, args: Record<string, unknown>) =>
  JSON.parse(textAus((await client.callTool({ name: 'studio_open', arguments: args })) as CallToolResult)) as { url: string };

it('startet den gebündelten Studio-Server über die MCP-Konfiguration des Plugins', async () => {
  const manifest = JSON.parse(lesen('.claude-plugin/plugin.json')) as { name: string };
  expect(manifest.name).toBe('grill-studio');
  expect(lesen('skills/grill-studio/SKILL.md')).toMatch(/^---\nname: grill-studio\n/);

  const client = await pluginServerStarten();

  const version = JSON.parse(lesen('package.json')).version;
  expect(JSON.parse(lesen('.claude-plugin/plugin.json')).version).toBe(version);
  expect(client.getServerVersion()?.version).toBe(version);
  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name).sort()).toEqual(['studio_open', 'studio_round']);
  // standardbrowser: false, damit der Test kein Browserfenster öffnet.
  const { url } = await oeffnen(client, { vorhaben, idee, standardbrowser: false });
  const seite = await fetch(url);
  expect(seite.status).toBe(200);
  expect(await seite.text()).toContain('grill-studio');
});

it('der Skill nennt Claude jeden Bausteintyp mit genau den Feldern, die das Studio annimmt', () => {
  const skill = lesen('skills/grill-studio/SKILL.md');
  expect(skill).toContain('`bausteine.md`');
  const uebersicht = lesen('skills/grill-studio/bausteine.md');

  // Je Typ eine Zeile: - `typ` (**pflichtfeld**, feld, …): Beschreibung
  const typenteil = uebersicht.slice(uebersicht.indexOf('## Aufbau der Blätter'), uebersicht.indexOf('## Feste Werte'));
  const genannt = [...typenteil.matchAll(/^- `([a-z]+)`(?: \(([^)]*)\))?: /gm)].map(([, typ, felder]) => {
    const liste = felder ? felder.split(', ') : [];
    return { typ, felder: liste.map((f) => f.replaceAll('*', '')), pflicht: liste.filter((f) => f.startsWith('**')).map((f) => f.replaceAll('*', '')) };
  });
  const typen = Object.keys(BAUSTEINTYPEN) as Bausteintyp[];
  expect(genannt).toEqual(
    typen.map((typ) => ({ typ, felder: felderVon(typ), pflicht: [...((BAUSTEINTYPEN[typ] as { pflicht?: readonly string[] }).pflicht ?? [])] })),
  );

  const aufzaehlung = (anfang: string) => [...(uebersicht.match(new RegExp(`^- ${anfang}[^:]*: (.*)\\.$`, 'm'))?.[1] ?? '').matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  // Die Symbole stehen nach Gruppen da, je Gruppe eine Zeile.
  for (const [gruppe, namen] of Object.entries(SYMBOLGRUPPEN)) expect(aufzaehlung(gruppe), gruppe).toEqual(namen);
  expect(aufzaehlung('Motive')).toEqual([...MOTIVE]);
  expect(aufzaehlung('Illustrationen')).toEqual([...FIGUREN]);
  for (const art of FENSTERARTEN) expect(uebersicht).toContain(`\`${art}\``);
});

it('die Symbol-Bibliothek liegt der Seite bei: jeder Name mit Zeichnung, die bisherigen Namen gelten weiter, die Lizenz liegt dabei', async () => {
  const { SYMBOLDATEN } = (await import('../seite/symbole/daten.js')) as { SYMBOLDATEN: Record<string, string> };
  expect(Object.keys(SYMBOLDATEN)).toEqual(SYMBOLNAMEN);
  for (const [name, pfad] of Object.entries(SYMBOLDATEN)) expect(pfad, name).toMatch(/^M[\d\sa-zA-Z.,-]+$/);
  expect(new Set(SYMBOLNAMEN).size).toBe(SYMBOLNAMEN.length);
  // Die 56 Namen aus der Zeit vor der Bibliothek, in ihrer Reihenfolge.
  expect(SYMBOLGRUPPEN.Grundstock).toEqual(
    'link hochladen herunterladen chat video schloss schluessel stern kasten haken kreuz plus minus mehr auge welt pinsel stift neu bild datei ordner liste uhr kalender zusammen trennen text zurueck weiter pause abspielen mikrofon stumm bot ebenen datenbank server wolke code person personen haus suche filter zahnrad glocke mail teilen papierkorb warnung info euro zahlung handy blitz'.split(' '),
  );
  expect(lesen('seite/symbole/LIZENZ-lucide.txt')).toContain('ISC License');
  // Was der Baukasten von sich aus zeichnet, bettet der Export immer ein: Jeder Name, den die Seite fest nennt, steht in der Liste.
  const fest = new Set<string>();
  for (const datei of ['baukasten.js', 'insel.js', 'skizze.js', 'gestaltung.js']) {
    for (const [, name] of lesen(`seite/${datei}`).matchAll(/symbol(?:pfad)?\((?:[^()']*\?\? )?'([a-z]+)'/g)) fest.add(name!);
  }
  expect(fest.size).toBeGreaterThan(5);
  expect([...fest].filter((name) => !EIGENE_SYMBOLE.includes(name))).toEqual([]);
});

it('die Illustrations-Bibliothek liegt der Seite bei: jede Figur aus Flächen in den Rollen Tinte und Akzent, ohne eigene Farben, mit Lizenz', async () => {
  const { ILLUSTRATIONSDATEN } = (await import('../seite/illustrationen/daten.js')) as unknown as { ILLUSTRATIONSDATEN: Record<string, [string, [string, string][]]> };
  expect(Object.keys(ILLUSTRATIONSDATEN)).toEqual([...FIGUREN]);
  expect(FIGUREN.length).toBeGreaterThanOrEqual(16);
  for (const [name, [ausschnitt, flaechen]] of Object.entries(ILLUSTRATIONSDATEN)) {
    expect(ausschnitt, name).toMatch(/^-?\d+ -?\d+ \d+ \d+$/);
    expect(flaechen.length, name).toBeGreaterThan(1);
    expect(new Set(flaechen.map(([rolle]) => rolle)), name).toEqual(new Set(['a', 'i']));
    for (const [, pfad] of flaechen) expect(pfad, name).toMatch(/^m[\d\sa-z-]+$/);
  }
  const lizenz = lesen('seite/illustrationen/LIZENZ-open-doodles.txt');
  expect(lizenz).toContain('MIT License');
  expect(lizenz).toContain('CC0');
  expect(lizenz).toContain('Open Doodles');
  // Die Daten bleiben klein genug, um sie mitzuliefern.
  expect(lesen('seite/illustrationen/daten.js').length).toBeLessThan(200_000);
});

it('der Skill nennt Claude das Vokabular der Gestaltung mit genau den Werten, die das Studio annimmt', () => {
  const skill = lesen('skills/grill-studio/SKILL.md');
  const abschnitt = skill.slice(skill.indexOf('\n## Gestaltung\n'), skill.indexOf('\n## Steckbrief\n'));
  expect(abschnitt).toContain('Das Vokabular:');
  // Je Gestaltungswert eine Zeile: - `name`: `wert`, `wert`, … Stimmung und Farbe sind frei und nennen keine festen Werte.
  const vokabular = abschnitt.slice(abschnitt.indexOf('Das Vokabular:'));
  const genannt = [...vokabular.matchAll(/^- `([a-z]+)`: ([^.]*)\./gm)].map(([, aspekt, werte]) => [aspekt, [...(werte ?? '').matchAll(/`([a-z]+)`/g)].map((m) => m[1])]);
  const fest: Record<string, readonly string[]> = GESTALTUNGSWERTE;
  expect(genannt).toEqual(ASPEKTE.map((aspekt) => [aspekt, [...(fest[aspekt] ?? [])]]));
  // Das Blatt gibt es nur für Vorhaben mit Oberfläche, und die Gestaltung wird gemeinsam gewählt.
  expect(abschnitt).toContain('Ein Vorhaben ohne Blatt `screens` hat keine Gestaltung');
  expect(abschnitt).toContain('genau eine gemeinsame Entscheidung');
});

it.skipIf(process.platform === 'win32')('öffnet die Seite mit dem Standardbrowser-Befehl des Systems', { timeout: 30_000 }, async () => {
  // Statt open (macOS) bzw. xdg-open (Linux) liegt ein Skript im PATH, das nur seinen Aufruf notiert.
  // Der Server startet es, ohne darauf zu warten; unter Last braucht das Skript länger als die übliche Sekunde.
  const ordner = mkdtempSync(join(tmpdir(), 'grill-studio-browser-'));
  aufraeumen.push(() => rmSync(ordner, { recursive: true, force: true }));
  const protokoll = join(ordner, 'aufrufe.txt');
  for (const befehl of ['open', 'xdg-open']) {
    writeFileSync(join(ordner, befehl), `#!/bin/sh\necho "$(basename "$0") $*" >> "${protokoll}"\n`, { mode: 0o755 });
  }
  const client = await pluginServerStarten({ PATH: `${ordner}:${process.env.PATH ?? ''}` });

  const { url } = await oeffnen(client, { vorhaben, idee });

  await vi.waitFor(() => expect(readFileSync(protokoll, 'utf8')).toMatch(new RegExp(`^(open|xdg-open) ${url}\\n$`)), {
    timeout: 15_000,
  });
});

it('legt den Stand im Projektordner ab, den Claude Code in CLAUDE_PROJECT_DIR nennt', async () => {
  const projekt = mkdtempSync(join(tmpdir(), 'grill-studio-'));
  aufraeumen.push(() => rmSync(projekt, { recursive: true, force: true }));
  const client = await pluginServerStarten({ CLAUDE_PROJECT_DIR: projekt });
  const { url } = await oeffnen(client, { vorhaben, idee, standardbrowser: false });

  const ergebnis = client.callTool({ name: 'studio_round', arguments: runde3 });
  await rundeAngezeigt(url, 3);
  await fetch(new URL('/abschicken', url), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(abgabe(3, { d7: 'list' })),
  });
  await ergebnis;

  const stand = JSON.parse(readFileSync(join(projekt, 'docs/blueprints/team-einladungen/blueprint.json'), 'utf8')) as Stand;
  expect(stand.runden.map((r) => r.ergebnis)).toMatchObject([{ antworten: [{ entscheidung: 'd7', option: 'list' }] }]);
});

it('liefert die Referenzen für die Fragerunden mit den Urheberhinweisen mit', () => {
  const skill = lesen('skills/grill-studio/SKILL.md');
  const pfad = 'skills/grill-studio/references/';
  for (const datei of ['grilling.md', 'domain-modeling.md', 'GLOSSARY-FORMAT.md', 'ADR-FORMAT.md']) {
    expect(skill).toContain('references/' + datei);
    expect(lesen(pfad + datei).length).toBeGreaterThan(0);
  }
  expect(lesen(pfad + 'LICENSE-mattpocock-skills.txt')).toContain('Copyright (c) 2026 Matt Pocock');
  expect(lesen('THIRD_PARTY.md')).toContain('Matt Pocock');
  expect(lesen('LICENSE')).toContain('Copyright (c) 2026 Alexis Papathanassopoulos');
});

it('bindet das portable Plugin an das Arbeitsprojekt und schützt den Installationsordner', async () => {
  const konfig = JSON.parse(lesen('mcp.json')).mcpServers['grill-studio'];
  const client = new Client({ name: 'codex-test', version: '1' });
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: konfig.args.map((a: string) => a.replace('${PLUGIN_ROOT}', wurzel.replace(/\/$/, ''))),
    cwd: wurzel,
  }));
  const projekt = mkdtempSync(join(tmpdir(), 'studio-projekt-'));
  aufraeumen.push(async () => {
    await client.close();
    rmSync(projekt, { recursive: true, force: true });
  });
  const start = (projektordner?: string) => client.callTool({
    name: 'studio_open', arguments: { vorhaben, idee, standardbrowser: false, projektordner },
  });
  for (const pfad of [undefined, '.', wurzel, join(wurzel, 'dist')]) {
    expect((await start(pfad)).isError).toBe(true);
  }
  expect((await start(projekt)).isError).toBeFalsy();
  expect((await start(tmpdir())).isError).toBe(true);
});

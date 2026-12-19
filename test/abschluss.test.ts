// Nahtstelle 1, Ticket #11: Ist die Frontier leer, stellt Claude eine Abschluss-Runde. Die Seite zeigt den Blueprint
// ganz in Tusche (Offene Fragen ausgenommen) und „Passt so“; erst danach schreibt das Studio blueprint.html und
// steckbrief.md in den Ordner des Vorhabens.
import { mkdir, readdir, readFile, rm, rmdir } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { einladungsweg, entwurf, idee, limit, offeneEinladungen, runde1, runde2, runde3, vorhaben } from './fixtures/team-einladungen.js';
import { EIGENE_SYMBOLE, SYMBOLNAMEN } from '../seite/symbole/namen.js';
import type { Rundendaten } from '../src/rundendaten.js';
import { abgabe, leererOrdner, seiteVerbinden, spaeter, studioStarten } from './testumgebung.js';

const aufraeumen: (() => unknown)[] = [];
afterEach(async () => {
  for (const schritt of aufraeumen.splice(0).reverse()) await schritt();
});

type Studio = Awaited<ReturnType<typeof studioStarten>>;

async function studio(optionen?: { repo?: string }) {
  const s = await studioStarten(optionen);
  aufraeumen.push(s.schliessen);
  return s;
}

/** Die leere Runde mit Abschluss-Markierung, die Claude stellt, sobald die Frontier leer ist. */
const abschlussrunde = (runde: number): Rundendaten => ({ runde, entscheidungen: [], entwurf, abschluss: true });

/** Runde 3 mit „Limit“ noch einmal, weil es in Runde 2 zurückgestellt wurde. */
const runde3MitLimit: Rundendaten = { ...runde3, entscheidungen: [offeneEinladungen, limit] };

/**
 * Das Grilling „Team-Einladungen“ bis zur leeren Frontier: alles mit der Empfehlung beantwortet, nur „Limit“ (d8)
 * zweimal zurückgestellt, also eine Offene Frage.
 */
async function bisZumAbschluss(s: Studio) {
  const { url } = await s.oeffnen({ vorhaben, idee });
  const seite = await seiteVerbinden(url);
  aufraeumen.push(seite.schliessen);
  const beantworten = async (daten: Rundendaten, wahl: Parameters<typeof abgabe>[1]) => {
    const ergebnis = s.runde(daten);
    while ((await seite.naechsterZustand()).runde?.runde !== daten.runde);
    expect((await seite.abschicken(abgabe(daten.runde, wahl))).status).toBe(204);
    return ergebnis;
  };
  await beantworten(runde1, { d1: 'admins', d2: 'mail', d5: 'welcome' });
  await beantworten(runde2, { d3: 'pick', d4: '7d', d6: 'notif', d8: spaeter });
  await beantworten(runde3MitLimit, { d7: 'list', d8: spaeter });
  return { url, seite };
}

describe('Abschluss-Runde', () => {
  it('zeigt der Seite den Blueprint ganz in Tusche, nur die Offene Frage bleibt Entwurf', async () => {
    const s = await studio();
    const { seite } = await bisZumAbschluss(s);

    s.abschluss(abschlussrunde(4)).catch(() => {}); // bleibt bis zum Aufräumen offen
    let zustand = await seite.naechsterZustand();
    while (zustand.runde?.runde !== 4) zustand = await seite.naechsterZustand();

    expect(zustand.runde.abschluss).toBe(true);
    expect(zustand.runde.entscheidungen).toEqual([]);
    expect([...(zustand.skizze?.inTusche ?? [])].sort()).toEqual(['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7']);
    expect(zustand.offeneFragen).toEqual([{ entscheidung: 'd8', frage: limit.frage }]);
  });
});

describe('Passt so', () => {
  it('beendet den wartenden Aufruf mit passtSo; erst dann liegen blueprint.html und steckbrief.md im Ordner des Vorhabens', async () => {
    const s = await studio();
    const { url, seite } = await bisZumAbschluss(s);
    const ordner = join(s.repo, 'docs', 'blueprints', 'team-einladungen');

    const ergebnis = s.abschluss(abschlussrunde(4));
    while ((await seite.naechsterZustand()).runde?.runde !== 4);
    expect(await readdir(ordner)).toEqual(['blueprint.json']);

    expect((await passtSo(url, 4)).status).toBe(204);

    expect(await ergebnis).toEqual({
      art: 'passtSo',
      dateien: ['docs/blueprints/team-einladungen/blueprint.html', 'docs/blueprints/team-einladungen/steckbrief.md'],
    });
    expect((await readdir(ordner)).sort()).toEqual(['blueprint.html', 'blueprint.json', 'steckbrief.md']);
    expect(await readFile(join(ordner, 'steckbrief.md'), 'utf8')).toBe(
      [
        '# Team-Einladungen',
        '',
        'Neue Leute sollen ohne Support ins Team kommen.',
        '',
        '## Problem',
        '',
        '- Neue Leute kommen nur über den Support ins Team.',
        '',
        '## Nutzer:in',
        '',
        '- Team-Admins laden ein, Eingeladene treten bei.',
        '',
        '## Kernablauf',
        '',
        '- Einladung per E-Mail mit persönlichem Link.',
        '- Zuerst ein Willkommen mit Teamname und Absender.',
        '',
        '## Umfang',
        '',
        '- Die Rolle wird beim Einladen gewählt.',
        '- Einladungen gelten 7 Tage.',
        '- Versand über den bestehenden Notification-Service.',
        '- Offene Einladungen stehen im Team-Screen.',
        '',
        '## Nicht-Ziele',
        '',
        '- Teams zusammenlegen.',
        '',
        '## Offene Fragen',
        '',
        '- Gibt es ein Limit für Einladungen?',
        '',
      ].join('\n'),
    );
  });

  it('schreibt blueprint.html als eigenständige Seite: Darstellung der Seite, Schriften und Blueprint eingebettet', async () => {
    const s = await studio();
    const { url, seite } = await bisZumAbschluss(s);
    const ergebnis = s.abschluss(abschlussrunde(4));
    while ((await seite.naechsterZustand()).runde?.runde !== 4);
    await passtSo(url, 4);
    await ergebnis;

    const html = await readFile(join(s.repo, 'docs', 'blueprints', 'team-einladungen', 'blueprint.html'), 'utf8');

    expect(html).toMatch(/^<!doctype html>/i);
    expect(html).toContain('<title>Team-Einladungen – Grill Studio</title>');
    // Nichts lädt nach: keine Dateien, keine Schriften von außen.
    expect(html).not.toMatch(/<(?:script|link|img)\b[^>]*\b(?:src|href)=/i);
    expect(html).not.toMatch(/url\((?!data:)/);
    expect(html.match(/url\(data:font\/woff2;base64,/g)).toHaveLength(10);
    expect(html).toMatch(/<script type="module">[^]{1000,}<\/script>/);
    // Der Blueprint so, wie die Seite ihn nach „Passt so“ zeigt.
    const eingebettet = /<script type="application\/json" id="blueprint">([^]*?)<\/script>/.exec(html)?.[1];
    expect(JSON.parse(eingebettet ?? 'null')).toMatchObject({
      vorhaben,
      idee,
      runde: null,
      skizze: { entwurf, eigeneAntworten: [] },
      offeneFragen: [{ entscheidung: 'd8', frage: limit.frage }],
    });
    // Von der Symbol-Bibliothek nur, was dieser Blueprint benutzt und was der Baukasten von sich aus zeichnet.
    const symbole = Object.keys(JSON.parse(/<script type="application\/json" id="symbole">([^]*?)<\/script>/.exec(html)?.[1] ?? '{}') as object);
    expect(symbole).toEqual(expect.arrayContaining([...EIGENE_SYMBOLE, 'person', 'mail']));
    expect(symbole.length).toBeLessThan(SYMBOLNAMEN.length / 4);
    // Dieser Blueprint benutzt keine Illustration: Die Bibliothek bleibt draußen.
    expect(/<script type="application\/json" id="illustrationen">([^]*?)<\/script>/.exec(html)?.[1]).toBe('{}');
  });
});

describe('Abschluss-Runde und Passt so: Grenzen', () => {
  it('übernimmt den Namen des Vorhabens wörtlich in Titel und Steckbrief, auch mit Zeichen, die HTML oder Ersetzungsmuster bedeuten', async () => {
    const s = await studio();
    const name = 'Preise <B> & $& Co';
    const { url } = await s.oeffnen({ vorhaben: name, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    const ergebnis1 = s.runde(runde1);
    while ((await seite.naechsterZustand()).runde?.runde !== 1);
    await seite.abschicken(abgabe(1, { d1: 'admins', d2: 'mail', d5: 'welcome' }));
    await ergebnis1;
    const ergebnis = s.abschluss(abschlussrunde(2));
    while ((await seite.naechsterZustand()).runde?.runde !== 2);
    await passtSo(url, 2);
    await ergebnis;

    const ordner = join(s.repo, 'docs', 'blueprints', 'preise-b-co');
    expect(await readFile(join(ordner, 'blueprint.html'), 'utf8')).toContain('<title>Preise &lt;B&gt; &amp; $&amp; Co – Grill Studio</title>');
    expect(await readFile(join(ordner, 'steckbrief.md'), 'utf8')).toMatch(/^# Preise <B> & \$& Co\n/);
  });

  it('lehnt eine Abschluss-Runde mit Entscheidungen ab, ebenso eine Runde ohne Entscheidungen und ohne Abschluss', async () => {
    const s = await studio();
    await s.oeffnen({ vorhaben, idee });

    const mitEntscheidungen = await s.aufrufen('studio_round', { ...abschlussrunde(1), entscheidungen: [einladungsweg] });
    expect(mitEntscheidungen.fehler).toBe(true);
    expect(mitEntscheidungen.text).toContain('Die Abschluss-Runde hat keine Entscheidungen');

    const leer = await s.aufrufen('studio_round', { runde: 1, entscheidungen: [], entwurf });
    expect(leer.fehler).toBe(true);
    expect(leer.text).toContain('abschluss: true');
  });

  it('nimmt „Passt so“ nur in der Abschluss-Runde an, Antworten nur außerhalb; Wiederöffnen nur für Gestelltes außerhalb der laufenden Runde', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);

    const runde1Ergebnis = s.runde(runde1);
    while ((await seite.naechsterZustand()).runde?.runde !== 1);
    expect((await passtSo(url, 1)).status).toBe(409);
    expect((await wiederoeffnen(url, 1, 'd1')).status).toBe(409);
    await seite.abschicken(abgabe(1, { d1: 'admins', d2: 'mail', d5: 'welcome' }));
    await runde1Ergebnis;

    const ergebnis = s.abschluss(abschlussrunde(2));
    while ((await seite.naechsterZustand()).runde?.runde !== 2);
    expect((await seite.abschicken({ runde: 2, antworten: [] })).status).toBe(409);
    expect((await passtSo(url, 1)).status).toBe(409);
    expect((await passtSo(url, Number.NaN)).status).toBe(400);
    expect((await wiederoeffnen(url, 2, 'd7')).status).toBe(400); // nie gestellt
    expect((await passtSo(url, 2)).status).toBe(204);
    expect(await ergebnis).toMatchObject({ art: 'passtSo' });
  });

  it('wartet weiter, wenn der Blueprint nicht geschrieben werden kann; ein zweites „Passt so“ schreibt ihn', async () => {
    const s = await studio();
    const { url, seite } = await bisZumAbschluss(s);
    const ordner = join(s.repo, 'docs', 'blueprints', 'team-einladungen');
    await mkdir(join(ordner, 'blueprint.html')); // versperrt den Platz der Datei

    const ergebnis = s.abschluss(abschlussrunde(4));
    while ((await seite.naechsterZustand()).runde?.runde !== 4);
    const gescheitert = await passtSo(url, 4);
    expect(gescheitert.status).toBe(500);
    expect(await gescheitert.text()).toMatch(/^Blueprint nicht geschrieben: /);
    expect((await readdir(ordner)).sort()).toEqual(['blueprint.html', 'blueprint.json']); // keine Hilfsdateien übrig

    await rmdir(join(ordner, 'blueprint.html'));
    expect((await passtSo(url, 4)).status).toBe(204);
    expect(await ergebnis).toMatchObject({ art: 'passtSo' });
    expect((await readdir(ordner)).sort()).toEqual(['blueprint.html', 'blueprint.json', 'steckbrief.md']);
  });

  it('zeigt das Vorhaben nach „Passt so“ als abgeschlossen, auch nach einem Neustart des Servers', async () => {
    const repo = await leererOrdner();
    aufraeumen.push(() => rm(repo, { recursive: true, force: true }));
    const vorher = await studioStarten({ repo });
    let dateien: string[] = [];
    try {
      const { url, seite } = await bisZumAbschluss(vorher);
      const ergebnis = vorher.abschluss(abschlussrunde(4));
      while ((await seite.naechsterZustand()).runde?.runde !== 4);
      await passtSo(url, 4);
      const passt = await ergebnis;
      if (passt.art === 'passtSo') dateien = passt.dateien;
      const zustand = await seite.naechsterZustand();
      expect(zustand.runde).toBeNull();
      expect(zustand.runden.at(-1)?.ergebnis).toEqual({ art: 'passtSo', dateien });
    } finally {
      await vorher.schliessen();
    }

    const nachher = await studio({ repo });
    const geoeffnet = await nachher.oeffnen({ vorhaben, idee });
    expect(geoeffnet.fortgesetzt).toBe(true);
    expect(geoeffnet.stand?.runden.at(-1)).toEqual({ daten: abschlussrunde(4), ergebnis: { art: 'passtSo', dateien } });
  });
});

describe('Wiederöffnen statt „Passt so“', () => {
  it('beendet die Abschluss-Runde sofort mit der wieder geöffneten Entscheidung, ohne Export; die nächste Runde stellt sie neu', async () => {
    const s = await studio();
    const { url, seite } = await bisZumAbschluss(s);
    const ordner = join(s.repo, 'docs', 'blueprints', 'team-einladungen');

    const ergebnis = s.abschluss(abschlussrunde(4));
    while ((await seite.naechsterZustand()).runde?.runde !== 4);
    expect((await wiederoeffnen(url, 4, 'd2')).status).toBe(204);

    // Was vom Einladungsweg abhängt, ist Zu prüfen: Gültigkeit und Mail-Versand direkt, Offene Einladungen über die Gültigkeit.
    expect(await ergebnis).toEqual({ art: 'antworten', antworten: [], wiedergeoeffnet: ['d2'], zuPruefen: ['d4', 'd6', 'd7'], offeneFragen: ['d8'] });
    expect(await readdir(ordner)).toEqual(['blueprint.json']);

    const runde5 = s.runde({ runde: 5, entscheidungen: [einladungsweg], entwurf });
    while ((await seite.naechsterZustand()).runde?.runde !== 5);
    expect((await seite.abschicken(abgabe(5, { d2: 'code' }))).status).toBe(204);
    expect((await runde5).antworten).toEqual([{ entscheidung: 'd2', option: 'code' }]);
  });
});

/** Was die Seite meldet, wenn die Nutzer:in in der Abschluss-Runde eine Entscheidung wieder öffnet. */
const wiederoeffnen = (url: string, runde: number, entscheidung: string) =>
  fetch(new URL('/wiederoeffnen', url), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ runde, entscheidung }),
  });

/** Was die Seite meldet, wenn die Nutzer:in in der Abschluss-Runde „Passt so“ klickt. */
const passtSo = (url: string, runde: number) =>
  fetch(new URL('/passt-so', url), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ runde }),
  });

it('Studio 2 exportiert Übergabe und Testablauf in beide lokalen Formate',async()=>{
  const s=await studio();
  const {url,seite}=await bisZumAbschluss(s);
  const final=structuredClone(abschlussrunde(4));
  final.entwurf.uebergabe={anforderungen:['Beitritt mit Einladung'],datenmodell:['Team hat Mitglieder'],abnahme:['Wenn abgelaufen, dann ablehnen']};
  final.entwurf.testlauf=[{aktion:'Einladen',ergebnis:'Einladung verschickt',sonderfaelle:[{fall:'Offline',ergebnis:'Eingabe behalten'}]}];
  const result=s.abschluss(final);
  while((await seite.naechsterZustand()).runde?.runde!==4);
  expect((await passtSo(url,4)).status).toBe(204);
  await result;
  for(const file of ['blueprint.html','steckbrief.md']){
    const content=await readFile(join(s.repo,'docs','blueprints','team-einladungen',file),'utf8');
    for(const text of ['Team hat Mitglieder','Wenn abgelaufen, dann ablehnen','Eingabe behalten'])expect(content).toContain(text);
  }
});

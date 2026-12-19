// Nahtstelle 1, Ticket #5: Der Stand jedes Vorhabens liegt nach jeder Runde in docs/blueprints/<vorhaben>/blueprint.json
// des Repos, in dem gegrillt wird, und kommt mit studio_open zurück.
import { mkdir, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { adrMailVersand, bausteinIn, einladung, einladungsweg, entwurf, ersterScreen, idee, runde1, runde2, runde3, teamAdmin, vorhaben } from './fixtures/team-einladungen.js';
import { alterStand } from './fixtures/alter-stand.js';
import type { Rundendaten } from '../src/rundendaten.js';
import type { Stand } from '../src/stand.js';
import { abgabe, leererOrdner, rundeAngezeigt, seiteVerbinden, spaeter, studioStarten } from './testumgebung.js';

const aufraeumen: (() => unknown)[] = [];
afterEach(async () => {
  for (const schritt of aufraeumen.splice(0).reverse()) await schritt();
});

async function studio(optionen?: { repo?: string }) {
  const s = await studioStarten(optionen);
  aufraeumen.push(s.schliessen);
  return s;
}

/** Stellt eine Runde, beantwortet sie auf der Seite und liefert das Rundenergebnis. */
async function beantworten(s: Awaited<ReturnType<typeof studio>>, url: string, daten: Rundendaten, wahl: Parameters<typeof abgabe>[1]) {
  const ergebnis = s.runde(daten);
  await rundeAngezeigt(url, daten.runde);
  const antwort = await fetch(new URL('/abschicken', url), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(abgabe(daten.runde, wahl)),
  });
  expect(antwort.status).toBe(204);
  return ergebnis;
}

const blueprintLesen = async (repo: string, pfad: string) => JSON.parse(await readFile(join(repo, pfad), 'utf8')) as unknown;

/** Ein zweites Vorhaben im selben Repo; seine Entscheidung heißt absichtlich wie eine der Team-Einladungen. */
const rechnungsrunde: Rundendaten = {
  runde: 1,
  entscheidungen: [
    {
      id: 'd1',
      kurz: 'Format',
      frage: 'In welchem Format werden Rechnungen exportiert?',
      voraussetzungen: [],
      optionen: [
        { key: 'csv', name: 'CSV' },
        {
          key: 'xlsx',
          name: 'Excel',
          aenderung: {
            geaendert: [{ typ: 'knoten', id: 'export', titel: 'Excel-Export' }],
            steckbrief: [{ abschnitt: 'Umfang', text: 'Rechnungen lassen sich als Excel-Datei exportieren.' }],
          },
        },
      ],
      empfehlung: 'csv',
      mehr: 'CSV öffnet jedes Programm.',
      blatt: 'architektur',
    },
  ],
  entwurf: {
    blaetter: ['architektur'],
    bausteine: [{ typ: 'stufe', id: 'abruf', zeit: 'auf Klick', kinder: [{ typ: 'knoten', id: 'export', titel: 'CSV-Export', entscheidung: 'd1' }] }],
    steckbrief: [{ abschnitt: 'Umfang', text: 'Rechnungen lassen sich als CSV exportieren.', entscheidung: 'd1' }],
  },
};

describe('blueprint.json', () => {
  it('liegt nach jeder Runde mit dem Stand des Vorhabens in docs/blueprints/<vorhaben>/', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });

    await beantworten(s, url, runde1, { d1: 'admins', d2: 'mail', d5: 'welcome' });

    const nachRunde1 = {
      vorhaben,
      idee,
      runden: [
        {
          daten: runde1,
          ergebnis: {
            art: 'antworten',
            antworten: [
              { entscheidung: 'd1', option: 'admins' },
              { entscheidung: 'd2', option: 'mail' },
              { entscheidung: 'd5', option: 'welcome' },
            ],
          },
        },
      ],
    };
    expect(await blueprintLesen(s.repo, 'docs/blueprints/team-einladungen/blueprint.json')).toMatchObject(nachRunde1);

    await beantworten(s, url, runde2, { d3: 'pick', d4: '48h', d6: 'notif', d8: 'none' });

    expect(await blueprintLesen(s.repo, 'docs/blueprints/team-einladungen/blueprint.json')).toMatchObject({
      ...nachRunde1,
      runden: [
        ...nachRunde1.runden,
        {
          daten: runde2,
          ergebnis: {
            art: 'antworten',
            antworten: [
              { entscheidung: 'd3', option: 'pick' },
              { entscheidung: 'd4', option: '48h' },
              { entscheidung: 'd6', option: 'notif' },
              { entscheidung: 'd8', option: 'none' },
            ],
          },
        },
      ],
    });
  });

  it('behält beim Fortsetzen Felder, die dieser Stand des Studios noch nicht kennt', async () => {
    const s = await studio();
    const datei = join(s.repo, 'docs/blueprints/team-einladungen/blueprint.json');
    const ergebnis3 = { art: 'antworten', antworten: [{ entscheidung: 'd7', option: 'list' }], vermerk: 'neues Feld' };
    const ausNeuererVersion = {
      vorhaben,
      idee,
      runden: [{ daten: { ...runde3, entwurf: { bausteine: [] } }, ergebnis: ergebnis3 }],
      zurueckgestellt: { d4: 1 },
    };
    await mkdir(dirname(datei), { recursive: true });
    await writeFile(datei, JSON.stringify(ausNeuererVersion));

    const { url, stand } = await s.oeffnen({ vorhaben, idee });
    expect(stand).toEqual(ausNeuererVersion);
    await beantworten(s, url, { ...runde3, runde: 4 }, { d7: 'page' });

    expect(await blueprintLesen(s.repo, 'docs/blueprints/team-einladungen/blueprint.json')).toMatchObject({
      ...ausNeuererVersion,
      runden: [ausNeuererVersion.runden[0], { daten: { runde: 4 } }],
    });
  });

  it('liefert die Antworten auch, wenn der Stand nicht gespeichert werden kann, und holt das Speichern nach', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const blockade = join(s.repo, 'docs');
    await writeFile(blockade, 'eine Datei, wo der Ordner hingehört');

    const ergebnis1 = await beantworten(s, url, runde1, { d1: 'admins', d2: 'mail', d5: 'welcome' });

    expect(ergebnis1).toMatchObject({ art: 'antworten', antworten: [{ entscheidung: 'd1', option: 'admins' }, {}, {}] });
    expect((ergebnis1 as { speicherfehler?: string }).speicherfehler).toContain('blueprint.json');

    // Auch über einen Wechsel zu einem anderen Vorhaben hinweg bleibt die Runde erhalten.
    await rm(blockade);
    await s.oeffnen({ vorhaben: 'Rechnungsexport', idee: 'Rechnungen als CSV herunterladen.' });
    expect((await s.oeffnen({ vorhaben, idee })).stand?.runden).toHaveLength(1);
    await beantworten(s, url, runde2, { d3: 'pick', d4: '7d', d6: 'notif', d8: 'none' });

    const gespeichert = (await blueprintLesen(s.repo, 'docs/blueprints/team-einladungen/blueprint.json')) as Stand;
    expect(gespeichert.runden.map((r) => r.daten.runde)).toEqual([1, 2]);
  });
});

describe('Ordner des Vorhabens', () => {
  it('liegt immer unter docs/blueprints/ und heißt nur aus Buchstaben, Ziffern und Bindestrichen', async () => {
    const s = await studio();
    const groesse = await s.oeffnen({ vorhaben: '../../Größe & Übergänge', idee });
    await beantworten(s, groesse.url, runde3, { d7: 'list' });
    const cafe = await s.oeffnen({ vorhaben: 'Café/Bestellung 2', idee });
    await beantworten(s, cafe.url, runde3, { d7: 'page' });

    expect(await readdir(s.repo)).toEqual(['docs']);
    expect((await readdir(join(s.repo, 'docs/blueprints'))).sort()).toEqual(['cafe-bestellung-2', 'groesse-uebergaenge']);
    expect(await blueprintLesen(s.repo, 'docs/blueprints/groesse-uebergaenge/blueprint.json')).toMatchObject({
      vorhaben: '../../Größe & Übergänge',
    });

    // Derselbe Name in zerlegter Unicode-Form, wie macOS ihn manchmal liefert, führt zum selben Vorhaben.
    const zerlegt = await s.oeffnen({ vorhaben: '../../Größe & Übergänge'.normalize('NFD'), idee });
    expect(zerlegt.fortgesetzt).toBe(true);
  });

  it('setzt kein anderes Vorhaben fort, dessen Name nur denselben Ordner ergibt', async () => {
    const s = await studio();
    const cpp = await s.oeffnen({ vorhaben: 'C++-Parser', idee });
    await beantworten(s, cpp.url, runde3, { d7: 'list' });

    const imSelbenServer = await s.aufrufen('studio_open', { vorhaben: 'C-Parser', idee });
    const nachNeustart = await (await studio({ repo: s.repo })).aufrufen('studio_open', { vorhaben: 'C-Parser', idee });

    for (const antwort of [imSelbenServer, nachNeustart]) {
      expect(antwort.fehler).toBe(true);
      expect(antwort.text).toContain('„C++-Parser“');
    }
    expect((await s.oeffnen({ vorhaben: 'c++-parser', idee })).fortgesetzt).toBe(true);
  });

  it('lehnt einen Namen ohne Buchstaben und Ziffern ab', async () => {
    const s = await studio();

    const antwort = await s.aufrufen('studio_open', { vorhaben: '../..', idee });

    expect(antwort.fehler).toBe(true);
    expect(antwort.text).toContain('Buchstaben oder Ziffern');
  });
});

describe('studio_open', () => {
  it('stellt nach einem Neustart des Servers den gespeicherten Stand wieder her und zeigt ihn der Seite', async () => {
    const repo = await leererOrdner();
    aufraeumen.push(() => rm(repo, { recursive: true, force: true }));
    const vorher = await studioStarten({ repo });
    let ergebnis1;
    try {
      const { url } = await vorher.oeffnen({ vorhaben, idee });
      ergebnis1 = await beantworten(vorher, url, runde1, { d1: 'all', d2: 'code', d5: 'welcome' });
    } finally {
      await vorher.schliessen();
    }

    const nachher = await studio({ repo });
    const geoeffnet = await nachher.oeffnen({ vorhaben, idee: 'Weiter mit den Einladungen.' });

    const stand = { vorhaben, idee, runden: [{ daten: runde1, ergebnis: ergebnis1 }] };
    expect(geoeffnet).toEqual({ url: expect.stringMatching(/^http:\/\/127\.0\.0\.1:\d+\/$/), fortgesetzt: true, stand });
    expect(ergebnis1.antworten).toEqual([
      { entscheidung: 'd1', option: 'all' },
      { entscheidung: 'd2', option: 'code' },
      { entscheidung: 'd5', option: 'welcome' },
    ]);
    const seite = await seiteVerbinden(geoeffnet.url);
    aufraeumen.push(seite.schliessen);
    // Auch die Skizze ist wieder da: jede gewählte Option in Tusche, eine andere als die Empfehlung mit ihrer Änderung.
    // Die Gliederung zeigt den Baum der letzten Runde mit den Antworten; Mail-Versand ist mit dem Einladungscode gegenstandslos.
    const { skizze, ...zustand } = await seite.naechsterZustand();
    const offen = (id: string, kurz: string, tiefe: number) => ({ id, kurz, tiefe, zustand: 'offen' });
    expect(zustand).toEqual({
      ...stand,
      speicherort: join(await realpath(repo), 'docs/blueprints/team-einladungen'),
      runde: null,
      zurueckgestellt: [],
      gliederung: [
        { id: 'd1', kurz: 'Wer lädt ein', tiefe: 0, zustand: 'entschieden', antwort: 'Alle Mitglieder' },
        { id: 'd2', kurz: 'Einladungsweg', tiefe: 0, zustand: 'entschieden', antwort: 'Einladungscode' },
        { id: 'd5', kurz: 'Erster Screen', tiefe: 0, zustand: 'entschieden', antwort: 'Willkommen mit Teamname' },
        offen('d3', 'Rolle', 1),
        offen('d4', 'Gültigkeit', 1),
        offen('d8', 'Limit', 1),
        { ...offen('d7', 'Offene Einladungen', 2), wartetAuf: ['Gültigkeit'] },
      ],
      offeneFragen: [],
      begriffe: [],
      adrs: [],
    });
    expect(skizze?.inTusche).toEqual(['d1', 'd2', 'd5']);
    expect(bausteinIn(skizze?.entwurf, 's2')?.titel).toBe('Code erzeugen');
    expect(skizze?.entwurf.steckbrief).toContainEqual({ abschnitt: 'Kernablauf', text: 'Einladung per Code, den man weitergibt.', entscheidung: 'd2' });
  });

  it('setzt einen älteren Stand ohne Entscheidungsbaum fort; die Gliederung zeigt dann die gestellten Entscheidungen', async () => {
    const s = await studio();
    const datei = join(s.repo, 'docs/blueprints/team-einladungen/blueprint.json');
    await mkdir(dirname(datei), { recursive: true });
    const { baum: _, ...ohneBaum } = runde1;
    const antworten = [
      { entscheidung: 'd1', option: 'admins' },
      { entscheidung: 'd2', option: 'mail' },
      { entscheidung: 'd5', option: 'welcome' },
    ];
    await writeFile(datei, JSON.stringify({ vorhaben, idee, runden: [{ daten: ohneBaum, ergebnis: { art: 'antworten', antworten } }] }));
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    const entschieden = (id: string, kurz: string, antwort: string) => ({ id, kurz, tiefe: 0, zustand: 'entschieden', antwort });
    const bisher = [
      entschieden('d1', 'Wer lädt ein', 'Nur Admins'),
      entschieden('d2', 'Einladungsweg', 'E-Mail mit Link'),
      entschieden('d5', 'Erster Screen', 'Willkommen mit Teamname'),
    ];
    expect((await seite.naechsterZustand()).gliederung).toEqual(bisher);

    const { baum: __, ...runde2OhneBaum } = runde2;
    s.runde(runde2OhneBaum).catch(() => {}); // bleibt bis zum Aufräumen offen

    const frontier = (id: string, kurz: string) => ({ id, kurz, tiefe: 1, zustand: 'anDerFrontier' });
    expect((await seite.naechsterZustand()).gliederung).toEqual([
      ...bisher,
      frontier('d3', 'Rolle'),
      frontier('d4', 'Gültigkeit'),
      frontier('d6', 'Mail-Versand'),
      frontier('d8', 'Limit'),
    ]);
  });

  it('bringt Zurückgestellt und Offene Fragen nach einem Neustart des Servers zurück', async () => {
    const repo = await leererOrdner();
    aufraeumen.push(() => rm(repo, { recursive: true, force: true }));
    const vorher = await studioStarten({ repo });
    try {
      const { url } = await vorher.oeffnen({ vorhaben, idee });
      await beantworten(vorher, url, runde1, { d1: 'admins', d2: spaeter, d5: spaeter });
      expect((await beantworten(vorher, url, { runde: 2, entscheidungen: [ersterScreen], entwurf }, { d5: spaeter })).offeneFragen).toEqual(['d5']);
    } finally {
      await vorher.schliessen();
    }

    const nachher = await studio({ repo });
    const { url } = await nachher.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    expect(await seite.naechsterZustand()).toMatchObject({ zurueckgestellt: ['d2'] });

    // d2 war vor dem Neustart einmal zurückgestellt: Ein weiteres „Später“ macht sie zur Offenen Frage, neben d5.
    const ergebnis = await beantworten(nachher, url, { runde: 3, entscheidungen: [einladungsweg], entwurf }, { d2: spaeter });
    expect(ergebnis.offeneFragen).toEqual(['d2', 'd5']);
  });

  it('bringt Steckbrief, eigene Antworten, Offene Fragen, Begriffe und ADRs nach einem Neustart des Servers zurück', async () => {
    const repo = await leererOrdner();
    aufraeumen.push(() => rm(repo, { recursive: true, force: true }));
    const vorher = await studioStarten({ repo });
    try {
      const { url } = await vorher.oeffnen({ vorhaben, idee });
      await beantworten(vorher, url, runde1, { d1: 'admins', d2: 'mail', d5: spaeter });
      const zweite = { ...runde2, entscheidungen: [...runde2.entscheidungen, ersterScreen], neu: { begriffe: [einladung, teamAdmin], adrs: [adrMailVersand] } };
      await beantworten(vorher, url, zweite, { d3: 'pick', d4: '7d', d6: { eigeneAntwort: 'Über den Mail-Dienst der Firma' }, d8: 'none', d5: spaeter });
    } finally {
      await vorher.schliessen();
    }

    const nachher = await studio({ repo });
    const { url } = await nachher.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);

    expect(await seite.naechsterZustand()).toMatchObject({
      skizze: {
        entwurf: { steckbrief: entwurf.steckbrief },
        inTusche: ['d1', 'd2', 'd3', 'd4', 'd8'],
        eigeneAntworten: [{ entscheidung: 'd6', eigeneAntwort: 'Über den Mail-Dienst der Firma' }],
      },
      offeneFragen: [{ entscheidung: 'd5', frage: 'Was sieht die eingeladene Person zuerst?' }],
      begriffe: [einladung, teamAdmin],
      adrs: [adrMailVersand],
    });
  });

  it('setzt einen älteren Stand ohne Steckbrief, Begriffe und ADRs fort', async () => {
    const s = await studio();
    const datei = join(s.repo, 'docs/blueprints/team-einladungen/blueprint.json');
    await mkdir(dirname(datei), { recursive: true });
    const { steckbrief: _, ...skizzeOhneSteckbrief } = entwurf;
    const antworten = [
      { entscheidung: 'd1', option: 'admins' },
      { entscheidung: 'd2', option: 'mail' },
      { entscheidung: 'd5', option: 'welcome' },
    ];
    const daten = { ...runde1, entwurf: skizzeOhneSteckbrief };
    await writeFile(datei, JSON.stringify({ vorhaben, idee, runden: [{ daten, ergebnis: { art: 'antworten', antworten } }] }));

    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);

    const zustand = await seite.naechsterZustand();
    expect(zustand.skizze?.entwurf).toEqual({ ...skizzeOhneSteckbrief, steckbrief: [] });
    expect(zustand).toMatchObject({ offeneFragen: [], begriffe: [], adrs: [] });
  });

  it('setzt auch einen Stand fort, dessen Rundenergebnis keine Antworten enthält', async () => {
    const s = await studio();
    const datei = join(s.repo, 'docs/blueprints/team-einladungen/blueprint.json');
    await mkdir(dirname(datei), { recursive: true });
    await writeFile(datei, JSON.stringify({ vorhaben, idee, runden: [{ daten: runde3, ergebnis: { art: 'passtSo' } }] }));

    const geoeffnet = await s.oeffnen({ vorhaben, idee });

    expect(geoeffnet.fortgesetzt).toBe(true);
    const seite = await seiteVerbinden(geoeffnet.url);
    aufraeumen.push(seite.schliessen);
    expect(await seite.naechsterZustand()).toMatchObject({ zurueckgestellt: [] });
  });

  it('setzt einen älteren Stand ohne Entwurf fort; die Skizze erscheint mit der nächsten Runde', async () => {
    const s = await studio();
    const datei = join(s.repo, 'docs/blueprints/team-einladungen/blueprint.json');
    await mkdir(dirname(datei), { recursive: true });
    const { entwurf: _, ...ohneEntwurf } = runde1;
    const antworten = [
      { entscheidung: 'd1', option: 'admins' },
      { entscheidung: 'd2', option: 'code' },
      { entscheidung: 'd5', option: 'welcome' },
    ];
    await writeFile(datei, JSON.stringify({ vorhaben, idee, runden: [{ daten: ohneEntwurf, ergebnis: { art: 'antworten', antworten } }] }));

    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    expect((await seite.naechsterZustand()).skizze).toBeUndefined();

    s.runde(runde2).catch(() => {}); // bleibt bis zum Aufräumen offen
    expect((await seite.naechsterZustand()).skizze).toEqual({ entwurf, inTusche: ['d1', 'd2', 'd5'], eigeneAntworten: [] });
  });

  it('öffnet einen Stand aus der Zeit vor dem Storyboard weiter: Die Skizze mit Koordinaten gilt als alteFassung, alles andere bleibt, und die nächste Runde zeichnet neu', async () => {
    const s = await studio();
    const datei = join(s.repo, 'docs/blueprints/team-einladungen/blueprint.json');
    await mkdir(dirname(datei), { recursive: true });
    await writeFile(datei, JSON.stringify(alterStand));

    const { url, fortgesetzt, stand } = await s.oeffnen({ vorhaben, idee });

    // Claude bekommt den Stand unverändert zurück und baut die Skizze daraus neu auf.
    expect(fortgesetzt).toBe(true);
    expect(stand).toEqual(alterStand);
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    const alt = await seite.naechsterZustand();
    expect(alt.skizze).toMatchObject({ alteFassung: true, inTusche: ['d1'], entwurf: { blaetter: ['screens', 'architektur'], bausteine: [] } });
    // Die gewählte Option gilt im Steckbrief weiter, nur ihre Bausteine zeichnet niemand mehr.
    expect(alt.skizze?.entwurf.steckbrief).toEqual([
      { abschnitt: 'Problem', text: 'Neue Leute kommen nur über den Support ins Team.' },
      { abschnitt: 'Nutzer:in', text: 'Alle Mitglieder laden ein, Eingeladene treten bei.', entscheidung: 'd1' },
    ]);
    expect(alt.gliederung).toEqual([{ id: 'd1', kurz: 'Wer lädt ein', tiefe: 0, zustand: 'entschieden', antwort: 'Alle Mitglieder' }]);

    const ergebnis = s.runde(runde2);
    const neu = await seite.naechsterZustand();
    expect(neu.skizze?.alteFassung).toBeUndefined();
    expect(neu.skizze?.entwurf.bausteine).toEqual(entwurf.bausteine);
    await seite.abschicken(abgabe(2, { d3: 'pick', d4: '7d', d6: 'notif', d8: 'none' }));
    expect((await ergebnis).antworten).toHaveLength(4);
    expect((await blueprintLesen(s.repo, 'docs/blueprints/team-einladungen/blueprint.json')) as Stand).toMatchObject({ runden: [alterStand.runden[0], { daten: { runde: 2 } }] });
  });

  it('setzt einen älteren Stand ohne Änderungen je Option fort; eine andere Option als die Empfehlung zeichnet erst die nächste Runde ein', async () => {
    const s = await studio();
    const datei = join(s.repo, 'docs/blueprints/team-einladungen/blueprint.json');
    await mkdir(dirname(datei), { recursive: true });
    const ohneAenderungen = {
      ...runde1,
      entscheidungen: runde1.entscheidungen.map((e) => ({ ...e, optionen: e.optionen.map(({ key, name }) => ({ key, name })) })),
    };
    const antworten = [
      { entscheidung: 'd1', option: 'admins' },
      { entscheidung: 'd2', option: 'code' },
      { entscheidung: 'd5', option: 'welcome' },
    ];
    await writeFile(datei, JSON.stringify({ vorhaben, idee, runden: [{ daten: ohneAenderungen, ergebnis: { art: 'antworten', antworten } }] }));

    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    expect((await seite.naechsterZustand()).skizze).toEqual({ entwurf, inTusche: ['d1', 'd5'], eigeneAntworten: [] });

    s.runde(runde2).catch(() => {}); // bleibt bis zum Aufräumen offen
    expect((await seite.naechsterZustand()).skizze?.inTusche).toEqual(['d1', 'd2', 'd5']);
  });

  it('hält mehrere Vorhaben im selben Repo in getrennten Ordnern auseinander', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const einladungen1 = await beantworten(s, url, runde1, { d1: 'admins', d2: 'mail', d5: 'welcome' });

    const rechnungen = await s.oeffnen({ vorhaben: 'Rechnungsexport', idee: 'Rechnungen als CSV herunterladen.' });
    expect(rechnungen.fortgesetzt).toBe(false);
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    expect(await seite.naechsterZustand()).toEqual({
      speicherort: join(await realpath(s.repo), 'docs/blueprints/rechnungsexport'),
      vorhaben: 'Rechnungsexport',
      idee: 'Rechnungen als CSV herunterladen.',
      runden: [],
      runde: null,
      zurueckgestellt: [],
      gliederung: [],
      offeneFragen: [],
      begriffe: [],
      adrs: [],
    });
    const rechnungen1 = await beantworten(s, url, rechnungsrunde, { d1: 'xlsx' });

    const zurueck = await s.oeffnen({ vorhaben, idee });

    const einladungen = { vorhaben, idee, runden: [{ daten: runde1, ergebnis: einladungen1 }] };
    expect(zurueck.stand).toEqual(einladungen);
    expect(await blueprintLesen(s.repo, 'docs/blueprints/team-einladungen/blueprint.json')).toEqual(einladungen);
    expect(await blueprintLesen(s.repo, 'docs/blueprints/rechnungsexport/blueprint.json')).toEqual({
      vorhaben: 'Rechnungsexport',
      idee: 'Rechnungen als CSV herunterladen.',
      runden: [{ daten: rechnungsrunde, ergebnis: rechnungen1 }],
    });
  });

  it('öffnet kein anderes Vorhaben, solange eine Runde auf der Seite wartet', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    const laufend = s.runde(runde3);
    await rundeAngezeigt(url, 3);

    const anderes = await s.aufrufen('studio_open', { vorhaben: 'Rechnungsexport', idee: 'Rechnungen als CSV herunterladen.' });

    expect(anderes.fehler).toBe(true);
    expect(anderes.text).toContain('Runde 3');
    expect(anderes.text).toContain(vorhaben);
    expect((await seite.abschicken(abgabe(3, { d7: 'list' }))).status).toBe(204);
    await laufend;
    const stand = (await blueprintLesen(s.repo, 'docs/blueprints/team-einladungen/blueprint.json')) as { runden: unknown[] };
    expect(stand.runden).toHaveLength(1);
    await expect(readdir(join(s.repo, 'docs/blueprints'))).resolves.toEqual(['team-einladungen']);
  });

  it('meldet einen unlesbaren blueprint.json, statt ihn zu überschreiben', async () => {
    const s = await studio();
    const datei = join(s.repo, 'docs/blueprints/team-einladungen/blueprint.json');
    await mkdir(dirname(datei), { recursive: true });
    const kaputt = [
      '{"vorhaben": "Team-Einl',
      '[]',
      JSON.stringify({ vorhaben, idee, runden: 'keine' }),
      JSON.stringify({ vorhaben, idee, runden: [{ daten: { runde: 1, entscheidungen: [{ id: 'd1' }] }, ergebnis: { art: 'antworten' } }] }),
    ];

    for (const inhalt of kaputt) {
      await writeFile(datei, inhalt);
      const antwort = await s.aufrufen('studio_open', { vorhaben, idee });

      expect(antwort.fehler, inhalt).toBe(true);
      expect(antwort.text).toContain(datei);
      expect(await readFile(datei, 'utf8')).toBe(inhalt);
    }
  });

  it('beginnt ein Vorhaben ohne gespeicherten Stand neu', async () => {
    const s = await studio();

    const geoeffnet = await s.oeffnen({ vorhaben, idee });

    expect(geoeffnet).toEqual({ url: expect.any(String), fortgesetzt: false });
    const seite = await seiteVerbinden(geoeffnet.url);
    aufraeumen.push(seite.schliessen);
    expect(await seite.naechsterZustand()).toEqual({
      speicherort: join(await realpath(s.repo), 'docs/blueprints/team-einladungen'),
      vorhaben, idee, runden: [], runde: null, zurueckgestellt: [], gliederung: [], offeneFragen: [], begriffe: [], adrs: [],
    });
  });
});

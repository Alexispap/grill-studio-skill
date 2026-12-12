// Nahtstelle 1: der Studio-Server, angesprochen wie von Claude (MCP) und wie von der Seite (HTTP).
import { request } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { alle } from '../seite/bausteine.js';
import type { Zustand } from '../src/seite.js';
import {
  adrMailVersand,
  baum,
  bausteinIn,
  einladung,
  einladungsweg,
  entwurf,
  ersterScreen,
  idee,
  mailVersand,
  runde1,
  runde2,
  runde2MitCode,
  runde3,
  teamAdmin,
  vorhaben,
  werLaedtEin,
} from './fixtures/team-einladungen.js';
import { abgabe, rundeAngezeigt, seiteVerbinden, spaeter, studioStarten } from './testumgebung.js';

const aufraeumen: (() => unknown)[] = [];
afterEach(async () => {
  for (const schritt of aufraeumen.splice(0).reverse()) await schritt();
});

async function studio() {
  const s = await studioStarten();
  aufraeumen.push(s.schliessen);
  return s;
}

describe('studio_open', () => {
  it('startet die Seite auf 127.0.0.1 an einem freien Port und gibt ihre URL zurück', async () => {
    const s = await studio();

    const { url, fortgesetzt } = await s.oeffnen({ vorhaben, idee });

    expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/$/);
    expect(fortgesetzt).toBe(false);
    const seite = await fetch(url);
    expect(seite.status).toBe(200);
    expect(seite.headers.get('content-type')).toMatch(/^text\/html/);
    expect(await seite.text()).toContain('grill-studio');
  });

  it('bleibt bei derselben Seite und zeigt dort den Namen eines neuen Vorhabens', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();

    const zweites = await s.oeffnen({ vorhaben: 'Rechnungsexport', idee: 'Rechnungen als CSV herunterladen.' });

    expect(zweites.url).toBe(url);
    expect(await seite.naechsterZustand()).toMatchObject({ vorhaben: 'Rechnungsexport', runde: null, zurueckgestellt: [] });
  });
});

describe('studio_round', () => {
  it('zeigt die Runde auf der Seite, wartet auf das Abschicken und liefert die gewählten Optionen', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    expect(await seite.naechsterZustand()).toMatchObject({ vorhaben, runde: null, zurueckgestellt: [] });

    const ergebnis = s.runde(runde1);
    expect(await seite.naechsterZustand()).toMatchObject({ vorhaben, runde: runde1, zurueckgestellt: [] });

    const abgeschickt = await seite.abschicken(abgabe(1, { d5: 'board', d1: 'all', d2: 'mail' }));
    expect(abgeschickt.status).toBe(204);

    expect(await ergebnis).toEqual({
      art: 'antworten',
      antworten: [
        { entscheidung: 'd1', option: 'all' },
        { entscheidung: 'd2', option: 'mail' },
        { entscheidung: 'd5', option: 'board' },
      ],
      wiedergeoeffnet: [],
      zuPruefen: [],
      offeneFragen: [],
    });
    expect(await seite.naechsterZustand()).toMatchObject({ vorhaben, runde: null, zurueckgestellt: [] });
  });

  it('meldet eine eigene Antwort als Freitext im Rundenergebnis', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    const ergebnis = s.runde(runde1);
    await rundeAngezeigt(url, 1);

    const leer = await seite.abschicken({
      runde: 1,
      antworten: [
        { entscheidung: 'd1', option: 'admins' },
        { entscheidung: 'd2', eigeneAntwort: '   ' },
        { entscheidung: 'd5', option: 'welcome' },
      ],
    });
    expect(leer.status).toBe(400);

    const abgeschickt = await seite.abschicken({
      runde: 1,
      antworten: [
        { entscheidung: 'd1', option: 'admins' },
        { entscheidung: 'd2', eigeneAntwort: '  Per Slack-Nachricht an die Person ' },
        { entscheidung: 'd5', option: 'welcome' },
      ],
    });
    expect(abgeschickt.status).toBe(204);

    expect((await ergebnis).antworten).toEqual([
      { entscheidung: 'd1', option: 'admins' },
      { entscheidung: 'd2', eigeneAntwort: 'Per Slack-Nachricht an die Person' },
      { entscheidung: 'd5', option: 'welcome' },
    ]);
  });

  it('stellt eine Entscheidung mit „Später“ zurück: das Rundenergebnis meldet sie, die Seite sieht sie als zurückgestellt', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();
    const ergebnis = s.runde(runde1);
    await seite.naechsterZustand();

    const abgeschickt = await seite.abschicken({
      runde: 1,
      antworten: [
        { entscheidung: 'd1', option: 'admins' },
        { entscheidung: 'd2', option: 'mail' },
        { entscheidung: 'd5', spaeter: true },
      ],
    });
    expect(abgeschickt.status).toBe(204);

    expect(await ergebnis).toEqual({
      art: 'antworten',
      antworten: [
        { entscheidung: 'd1', option: 'admins' },
        { entscheidung: 'd2', option: 'mail' },
        { entscheidung: 'd5', spaeter: true },
      ],
      wiedergeoeffnet: [],
      zuPruefen: [],
      offeneFragen: [],
    });
    expect(await seite.naechsterZustand()).toMatchObject({ vorhaben, runde: null, zurueckgestellt: ['d5'] });
  });

  it('macht eine zum zweiten Mal zurückgestellte Entscheidung zur Offenen Frage', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();

    const erste = s.runde(runde1);
    await seite.naechsterZustand();
    await seite.abschicken(abgabe(1, { d1: 'admins', d2: 'mail', d5: spaeter }));
    expect((await erste).offeneFragen).toEqual([]);
    await seite.naechsterZustand();

    // Die zurückgestellte Entscheidung kommt wieder, die Seite weiß, dass sie schon einmal verschoben wurde.
    const zweite = s.runde({ runde: 2, entscheidungen: [ersterScreen], entwurf });
    expect(await seite.naechsterZustand()).toMatchObject({ runde: { runde: 2 }, zurueckgestellt: ['d5'] });
    await seite.abschicken(abgabe(2, { d5: spaeter }));

    expect(await zweite).toEqual({
      art: 'antworten',
      antworten: [{ entscheidung: 'd5', spaeter: true }],
      wiedergeoeffnet: [],
      zuPruefen: [],
      offeneFragen: ['d5'],
    });
    expect(await seite.naechsterZustand()).toMatchObject({ vorhaben, runde: null, zurueckgestellt: [] });

    // Auch spätere Rundenergebnisse nennen alle Offenen Fragen des Vorhabens.
    const dritte = s.runde(runde3);
    await seite.naechsterZustand();
    await seite.abschicken(abgabe(3, { d7: 'list' }));
    expect((await dritte).offeneFragen).toEqual(['d5']);
  });

  it('zählt „Später“ wieder von vorn, sobald die zurückgestellte Entscheidung beantwortet ist', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const nurErsterScreen = (runde: number) => ({ runde, entscheidungen: [ersterScreen], entwurf });
    const stellen = async (runde: number, wahl: Parameters<typeof abgabe>[1]) => {
      const seite = await seiteVerbinden(url);
      try {
        const ergebnis = s.runde(nurErsterScreen(runde));
        while ((await seite.naechsterZustand()).runde?.runde !== runde);
        await seite.abschicken(abgabe(runde, wahl));
        const { offeneFragen } = await ergebnis;
        const { zurueckgestellt } = await seite.naechsterZustand();
        return { zurueckgestellt, offeneFragen };
      } finally {
        seite.schliessen();
      }
    };

    expect(await stellen(1, { d5: spaeter })).toEqual({ zurueckgestellt: ['d5'], offeneFragen: [] });
    expect(await stellen(2, { d5: { eigeneAntwort: 'Erst eine kurze Tour' } })).toEqual({ zurueckgestellt: [], offeneFragen: [] });
    expect(await stellen(3, { d5: spaeter })).toEqual({ zurueckgestellt: ['d5'], offeneFragen: [] });
  });

  it('führt Zurückgestellt je Vorhaben', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const ergebnis = s.runde(runde1);
    await rundeAngezeigt(url, 1);
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();
    await seite.abschicken(abgabe(1, { d1: 'admins', d2: 'mail', d5: spaeter }));
    await ergebnis;
    await seite.naechsterZustand();

    await s.oeffnen({ vorhaben: 'Rechnungsexport', idee: 'Rechnungen als CSV herunterladen.' });

    expect(await seite.naechsterZustand()).toMatchObject({
      vorhaben: 'Rechnungsexport',
      runde: null,
      zurueckgestellt: [],
    });
  });

  it('zeigt eine laufende Runde auch einer Seite, die erst danach geöffnet wird', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    s.runde(runde3).catch(() => {}); // bleibt bis zum Aufräumen offen
    await rundeAngezeigt(url, 3);

    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);

    expect(await seite.naechsterZustand()).toMatchObject({ vorhaben, runde: runde3, zurueckgestellt: [] });
  });

  it('nimmt eine Runde nur vollständig und mit Optionen der Fragekarte an und wartet sonst weiter', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    let fertig = false;
    const ergebnis = s.runde(runde1).finally(() => (fertig = true));
    await rundeAngezeigt(url, 1);

    const unvollstaendig = await seite.abschicken(abgabe(1, { d1: 'all' }));
    const fremdeOption = await seite.abschicken(abgabe(1, { d1: 'all', d2: 'brieftaube', d5: 'board' }));
    const fremdeEntscheidung = await seite.abschicken(abgabe(1, { d1: 'all', d2: 'mail', d5: 'board', d7: 'list' }));
    const doppelt = await seite.abschicken({
      runde: 1,
      antworten: [
        { entscheidung: 'd1', option: 'all' },
        { entscheidung: 'd1', option: 'admins' },
        { entscheidung: 'd2', option: 'mail' },
        { entscheidung: 'd5', option: 'board' },
      ],
    });
    const keineAbgabe = await seite.abschicken('Nur Admins');

    expect([unvollstaendig, fremdeOption, fremdeEntscheidung, doppelt, keineAbgabe].map((a) => a.status)).toEqual([
      400, 400, 400, 400, 400,
    ]);
    expect(await unvollstaendig.text()).toContain('d2');
    expect(fertig).toBe(false);

    const gueltig = await seite.abschicken(abgabe(1, { d1: 'admins', d2: 'code', d5: 'welcome' }));
    expect(gueltig.status).toBe(204);
    expect((await ergebnis).antworten).toEqual([
      { entscheidung: 'd1', option: 'admins' },
      { entscheidung: 'd2', option: 'code' },
      { entscheidung: 'd5', option: 'welcome' },
    ]);
  });

  it('weist das Abschicken ohne laufende Runde und für eine andere als die laufende Runde ab', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    const antwortenRunde3 = abgabe(3, { d7: 'list' });

    const ohneRunde = await seite.abschicken(antwortenRunde3);
    expect(ohneRunde.status).toBe(409);

    const ergebnis = s.runde(runde3);
    await rundeAngezeigt(url, 3);
    const andereRunde = await seite.abschicken({ ...antwortenRunde3, runde: 2 });
    expect(andereRunde.status).toBe(409);

    expect((await seite.abschicken(antwortenRunde3)).status).toBe(204);
    await ergebnis;
    const nochmal = await seite.abschicken(antwortenRunde3);
    expect(nochmal.status).toBe(409);
  });

  it('meldet einen Fehler, solange das Studio nicht geöffnet ist', async () => {
    const s = await studio();

    const antwort = await s.aufrufen('studio_round', runde1);

    expect(antwort.fehler).toBe(true);
    expect(antwort.text).toContain('studio_open');
  });

  it('lehnt Rundendaten ab, deren Fragekarten nicht 2–4 Optionen mit der Empfehlung darunter haben', async () => {
    const s = await studio();
    await s.oeffnen({ vorhaben, idee });
    const [d1] = runde1.entscheidungen;
    const mitOptionen = (optionen: { key: string; name: string }[], empfehlung = 'a') => ({
      runde: 1,
      entscheidungen: [{ ...d1, optionen, empfehlung }],
      entwurf,
    });
    const o = (key: string) => ({ key, name: key.toUpperCase() });

    const ungueltig = [
      mitOptionen([o('a')]),
      mitOptionen([o('a'), o('b'), o('c'), o('d'), o('e')]),
      mitOptionen([o('a'), o('b')], 'c'),
      mitOptionen([o('a'), o('a')]),
      { runde: 1, entscheidungen: [], entwurf },
      { runde: 1, entscheidungen: [d1, d1], entwurf },
    ];

    for (const daten of ungueltig) {
      const antwort = await s.aufrufen('studio_round', daten);
      expect(antwort.fehler, JSON.stringify(daten)).toBe(true);
    }
    const ohneEmpfehlung = await s.aufrufen('studio_round', mitOptionen([o('a'), o('b')], 'c'));
    expect(ohneEmpfehlung.text).toContain('Empfehlung');
  });

  it('nimmt die Runde von der Seite, wenn Claude den wartenden Aufruf abbricht', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();
    const abbruch = new AbortController();
    const ergebnis = s.runde(runde1, { signal: abbruch.signal });
    expect((await seite.naechsterZustand()).runde).toEqual(runde1);

    abbruch.abort();

    await expect(ergebnis).rejects.toThrow();
    expect(await seite.naechsterZustand()).toMatchObject({ vorhaben, runde: null, zurueckgestellt: [] });
    const spaet = await seite.abschicken(abgabe(1, { d1: 'admins', d2: 'mail', d5: 'welcome' }));
    expect(spaet.status).toBe(409);
  });

  it('lehnt eine zweite Runde ab, solange die erste noch auf der Seite wartet', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    const erste = s.runde(runde3);
    await rundeAngezeigt(url, 3);

    const zweite = await s.aufrufen('studio_round', runde1);

    expect(zweite.fehler).toBe(true);
    expect(zweite.text).toContain('Runde 3');
    await seite.abschicken(abgabe(3, { d7: 'page' }));
    expect((await erste).antworten).toEqual([{ entscheidung: 'd7', option: 'page' }]);
  });
});

describe('Produktskizze', () => {
  it('zeigt der Seite den Entwurf aus den Rundendaten unverändert', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();

    s.runde(runde1).catch(() => {}); // bleibt bis zum Aufräumen offen

    expect((await seite.naechsterZustand()).skizze).toEqual({ entwurf, inTusche: [], eigeneAntworten: [] });
  });

  it('lässt eine eigene Antwort in Bleistift, bis Claude sie in der nächsten Runde eingezeichnet hat; „Später“ entscheidet nichts', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();
    const erste = s.runde(runde1);
    await seite.naechsterZustand();

    await seite.abschicken(abgabe(1, { d1: 'admins', d2: { eigeneAntwort: 'Per Slack-Nachricht' }, d5: spaeter }));

    expect((await seite.naechsterZustand()).skizze?.inTusche).toEqual(['d1']);
    await erste;
    s.runde(runde2).catch(() => {}); // bleibt bis zum Aufräumen offen
    expect((await seite.naechsterZustand()).skizze?.inTusche).toEqual(['d1', 'd2']);
  });

  it('zeigt eine Entscheidung, die wieder als Fragekarte kommt, in Bleistift, bis sie neu beantwortet ist', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();
    const erste = s.runde(runde1);
    await seite.naechsterZustand();
    await seite.abschicken(abgabe(1, { d1: 'admins', d2: 'mail', d5: 'welcome' }));
    expect((await seite.naechsterZustand()).skizze?.inTusche).toEqual(['d1', 'd2', 'd5']);
    await erste;

    const zweite = s.runde({ runde: 2, entscheidungen: [werLaedtEin], entwurf });

    expect((await seite.naechsterZustand()).skizze?.inTusche).toEqual(['d2', 'd5']);
    await seite.abschicken(abgabe(2, { d1: 'all' }));
    expect((await seite.naechsterZustand()).skizze?.inTusche).toEqual(['d1', 'd2', 'd5']);
    await zweite;
  });

  it('zeigt die Skizze eines Vorhabens nicht unter dem Namen eines anderen', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();
    const ergebnis = s.runde(runde3);
    await seite.naechsterZustand();
    await seite.abschicken(abgabe(3, { d7: 'list' }));
    await seite.naechsterZustand();
    await ergebnis;

    await s.oeffnen({ vorhaben: 'Rechnungsexport', idee: 'Rechnungen als CSV herunterladen.' });

    const zustand = await seite.naechsterZustand();
    expect(zustand).toMatchObject({ vorhaben: 'Rechnungsexport', runde: null });
    expect(zustand.skizze).toBeUndefined();
  });

  it('gibt der Seite den Entwurf als Baum aus Bausteinen; wer keine Kennung nennt, bekommt eine aus seinem Platz', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();
    const ohneKennungen = {
      typ: 'schritt',
      titel: 'Hinweis im Chat',
      text: 'Alle sehen, was gespeichert wird.',
      kinder: [
        {
          typ: 'fenster',
          art: 'meeting',
          titel: 'Weekly',
          kinder: [{ typ: 'text', text: ['Gespeichert wird ', { text: 'nur das Bild', entscheidung: 'd1' }, '.'] }, { typ: 'text', text: 'Zweiter Absatz' }],
        },
      ],
    };

    s.runde({ ...runde1, entwurf: { ...entwurf, bausteine: [...entwurf.bausteine, ohneKennungen] } } as never).catch(() => {});

    const { skizze } = await seite.naechsterZustand();
    expect(skizze?.entwurf.bausteine.slice(0, -1)).toEqual(entwurf.bausteine);
    expect(skizze?.entwurf.bausteine.at(-1)).toEqual({
      ...ohneKennungen,
      id: '~schritt1',
      kinder: [
        {
          typ: 'fenster',
          id: '~schritt1/fenster1',
          art: 'meeting',
          titel: 'Weekly',
          kinder: [
            {
              typ: 'text',
              id: '~schritt1/fenster1/text1',
              text: ['Gespeichert wird ', { text: 'nur das Bild', entscheidung: 'd1', id: '~schritt1/fenster1/text1/teil1' }, '.'],
            },
            { typ: 'text', id: '~schritt1/fenster1/text2', text: 'Zweiter Absatz' },
          ],
        },
      ],
    });
  });

  it('lehnt einen Entwurf ab, der kein Baum aus bekannten Bausteinen ist oder Positionen nennt', async () => {
    const s = await studio();
    await s.oeffnen({ vorhaben, idee });
    const fenster = bausteinIn(entwurf, 's1');
    const schritt = (...kinder: unknown[]) => ({ typ: 'schritt', titel: 'Start', text: 'Ein Satz.', kinder });
    const mitBausteinen = (bausteine: unknown[], blaetter: string[] = entwurf.blaetter) => ({
      ...runde1,
      entwurf: { blaetter, bausteine, steckbrief: [] },
    });
    const { entwurf: _, ...ohneEntwurf } = runde1;

    const ungueltig: [unknown, string][] = [
      [ohneEntwurf, 'entwurf'],
      [{ ...runde1, entwurf: '<svg><rect width="10" height="10"/></svg>' }, 'entwurf'],
      [mitBausteinen([schritt({ typ: 'kreis' })]), 'Baustein (ohne id) (kreis): unbekannter typ'],
      [mitBausteinen([schritt({ typ: 'feld', id: 'f', wert: 'a', geometrie: { x: 0, y: 0, breite: 10, hoehe: 10 } })]), 'Baustein f (feld): „geometrie“ gibt es nicht: Bausteine haben keine Positionen'],
      [mitBausteinen([schritt({ typ: 'feld', id: 'f', wert: 'a', label: 'b' })]), 'kennt das Feld „label“ nicht. Seine Felder: beschriftung, wert'],
      [mitBausteinen([schritt({ typ: 'feld', id: 'f', wert: 'a', symbol: 'einhorn' })]), '„symbol“ erwartet den Namen eines Symbols; alle stehen in bausteine.md unter „Symbole“'],
      [mitBausteinen([{ typ: 'schritt', id: 'x', titel: 'Start', kinder: [fenster] }]), 'Baustein x (schritt): braucht „text“'],
      [mitBausteinen([schritt()]), 'braucht kinder'],
      [mitBausteinen([fenster]), 'Baustein s1 (fenster): steht nicht oben im Blatt'],
      [mitBausteinen([schritt({ typ: 'eintrag', titel: 'Mara' })]), 'hängt unter schritt; eintrag steht nur unter liste'],
      [mitBausteinen([schritt({ typ: 'liste', kinder: [{ typ: 'meta', text: 'Mara' }] })]), 'hängt unter liste; dort stehen nur: eintrag'],
      [mitBausteinen([schritt({ typ: 'meta', text: 'a', kinder: [] })]), 'hat keine kinder'],
      [mitBausteinen([schritt({ typ: 'meta', id: 'm', text: 'a', entscheidung: 'd1', bestand: true })]), 'entweder bestand oder entscheidung'],
      [mitBausteinen([schritt({ typ: 'meta', id: 'm', text: 'a', entscheidung: 'd99' })]), 'Baustein m nennt Entscheidung d99, die im baum fehlt'],
      [mitBausteinen([schritt({ typ: 'meta', id: 'm', text: 'a' }, { typ: 'meta', id: 'm', text: 'b' })]), 'Baustein-IDs sind nicht eindeutig: m'],
      [mitBausteinen([schritt(fenster), { typ: 'stufe', id: 'x', kinder: [{ typ: 'knoten', titel: 'API' }] }], ['screens']), 'Baustein x (stufe): Blatt „architektur“ fehlt in blaetter'],
      [mitBausteinen([], ['architektur']), 'Entscheidung d1: Blatt'],
      // Die Bausteine der Erweiterung: Navigation, Grafiken, Bedienteile, größere Ansichten.
      [mitBausteinen([schritt({ typ: 'diagramm', id: 'g', form: 'torte', zahlen: [1, 2] })]), 'Baustein g (diagramm): „form“ erwartet eines von: balken, linie, kreis'],
      [mitBausteinen([schritt({ typ: 'diagramm', id: 'g', form: 'balken', zahlen: [1, 2, 3], beschriftungen: ['a', 'b'] })]), 'braucht 3 beschriftungen, wie zahlen'],
      [mitBausteinen([schritt({ typ: 'diagramm', id: 'g', form: 'kreis', zahlen: [1, 2, 3, 4, 5, 6, 7] })]), 'zeigt als kreis höchstens sechs zahlen'],
      [mitBausteinen([schritt({ typ: 'diagramm', id: 'g', form: 'linie', zahlen: [1, -2] })]), '„zahlen“ erwartet zwei bis zwölf Zahlen ab 0'],
      [mitBausteinen([schritt({ typ: 'landkarte', id: 'k', orte: ['Berlin'], aktiv: 'Wien' })]), '„aktiv“ ist keiner seiner orte'],
      [mitBausteinen([schritt({ typ: 'auswahl', id: 'a', wert: 'Rot', werte: ['Blau', 'Grün'] })]), '„wert“ ist keiner seiner werte'],
      [mitBausteinen([schritt({ typ: 'datumswahl', id: 'd', monat: 'Oktober' })]), '„monat“ erwartet einen Monat in der Form 2026-10'],
      [mitBausteinen([schritt({ typ: 'datumswahl', id: 'd', monat: '2026-02', tag: 30 })]), '„tag“ 30 gibt es im Monat 2026-02 nicht'],
      [mitBausteinen([schritt({ typ: 'kalender', id: 'k', monat: '2026-11', kinder: [{ typ: 'termin', tag: 31, titel: 'Abgabe' }] })]), 'der Termin am 31. liegt nicht im Monat 2026-11'],
      [mitBausteinen([schritt({ typ: 'hinweis', id: 'h', text: 'Gespeichert', status: 'gruen' })]), '„status“ erwartet eines von: info, erfolg, warnung, fehler'],
      [mitBausteinen([schritt({ typ: 'ziel', text: 'Start' })]), 'hängt unter schritt; ziel steht nur unter navigation oder unter gruppe oder unter fussleiste'],
      [mitBausteinen([schritt({ typ: 'kanban', kinder: [{ typ: 'zettel', titel: 'Aufgabe' }] })]), 'hängt unter kanban; dort stehen nur: bahn'],
      // Die freie Grafik: Das Studio lehnt ab, was der Leser nicht kennt, und nennt den Grund (mehr in test/grafik.test.ts).
      [mitBausteinen([schritt({ typ: 'grafik', id: 'g' })]), 'Baustein g (grafik): braucht „zeichnung“'],
      [mitBausteinen([schritt({ typ: 'grafik', id: 'g', zeichnung: { tag: 'svg' } })]), '„zeichnung“ erwartet eine Zeichnung als SVG-Text'],
      [mitBausteinen([schritt({ typ: 'grafik', id: 'g', zeichnung: '<svg viewBox="0 0 10 10"><script>alert(1)</script></svg>' })]), 'Baustein g (grafik): „zeichnung“: <script> ist nicht erlaubt: Eine freie Grafik enthält keine Skripte'],
      [mitBausteinen([schritt({ typ: 'grafik', id: 'g', zeichnung: '<svg viewBox="0 0 10 10"><rect width="5" height="5" onclick="alert(1)"/></svg>' })]), '„onclick“ ist nicht erlaubt'],
      [mitBausteinen([schritt({ typ: 'grafik', id: 'g', zeichnung: '<svg viewBox="0 0 10 10"><image href="https://example.com/a.png"/></svg>' })]), '<image> ist nicht erlaubt'],
      [mitBausteinen([schritt({ typ: 'grafik', id: 'g', zeichnung: '<svg viewBox="0 0 10 10"><rect width="5" height="5" fill="#f00"/></svg>' })]), 'erwartet eine Farbrolle (strich, leise, flaeche, mulde, ton, akzent) oder none, keine feste Farbe'],
      [mitBausteinen([schritt({ typ: 'grafik', id: 'g', format: 'riesig', zeichnung: '<svg viewBox="0 0 10 10"><circle r="1"/></svg>' })]), '„format“ erwartet eines von: quer, hoch, quadrat, breit'],
      [mitBausteinen([schritt({ typ: 'foto', id: 'f', aufnahme: 'weltall' })]), '„aufnahme“ erwartet eines von: landschaft, portraet, produkt, stadt, essen, raum'],
    ];

    for (const [daten, hinweis] of ungueltig) {
      const antwort = await s.aufrufen('studio_round', daten);
      expect(antwort.fehler, JSON.stringify(daten).slice(0, 300)).toBe(true);
      expect(antwort.text).toContain(hinweis);
    }
  });
});

describe('Änderung je Option', () => {
  it('gibt der Seite mit jeder Option ihre Änderung gegenüber dem Entwurf, damit sie die Vorschau selbst zeigt', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();

    s.runde(runde1).catch(() => {}); // bleibt bis zum Aufräumen offen

    const optionen = (await seite.naechsterZustand()).runde?.entscheidungen.find((e) => e.id === 'd2')?.optionen;
    expect(optionen?.find((o) => o.key === 'mail')?.aenderung).toBeUndefined(); // die Empfehlung zeigt der Entwurf schon
    expect(optionen?.find((o) => o.key === 'code')?.aenderung).toEqual(einladungsweg.optionen[1]?.aenderung);
  });

  it('zieht nach dem Abschicken jede gewählte Option sofort mit ihrer Änderung in Tusche nach, nicht nur die Empfehlung', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();
    const ergebnis = s.runde(runde1);
    await seite.naechsterZustand();

    await seite.abschicken(abgabe(1, { d1: 'all', d2: 'code', d5: 'welcome' }));

    const { runde, skizze } = await seite.naechsterZustand();
    expect(runde).toBeNull();
    expect(skizze?.inTusche).toEqual(['d1', 'd2', 'd5']);
    const baustein = (id: string) => bausteinIn(skizze?.entwurf, id);
    expect(baustein('s1note')).toMatchObject({ text: 'Einladen: alle', entscheidung: 'd1' });
    // Ein geänderter Baustein ohne eigene kinder behält, was unter ihm hängt.
    expect(baustein('s2')).toMatchObject({ titel: 'Code erzeugen', entscheidung: 'd2', kinder: [{ id: 's2i' }] });
    // Das gilt auch für einen Schritt, der ohne sein Fenster nichts zeigte: neuer Titel, dasselbe Fenster.
    expect(baustein('st3')).toMatchObject({ titel: 'Der Code kommt an', kinder: [{ id: 's3' }] });
    // Ein neuer Baustein steht an dem Platz, den er nennt; ohne Entscheidung gehört er zur Entscheidung seiner Option.
    expect(baustein('s3f')).toEqual({ typ: 'feld', id: 's3f', wert: '_ _ _ – _ _ _', entscheidung: 'd2' });
    expect(baustein('s3i')?.kinder?.map((k) => k.id)).toEqual(['s3t', 's3f', 's3b']); // s3n fällt mit dem Code weg
    expect(baustein('kinv2not')).toBeUndefined(); // Mail-Versand (d6) wird mit dem Code gegenstandslos
    expect(baustein('s4')).toMatchObject({ titel: 'Willkommen', entscheidung: 'd5' });
    // Die Zeilen einer Option ersetzen die ihrer Entscheidung an deren Stelle; ein neuer Abschnitt kommt ans Ende.
    // Die Zeile des Mail-Versands fällt weg.
    expect(skizze?.entwurf.steckbrief).toEqual([
      { abschnitt: 'Problem', text: 'Neue Leute kommen nur über den Support ins Team.' },
      { abschnitt: 'Nutzer:in', text: 'Alle Mitglieder laden ein, Eingeladene treten bei.', entscheidung: 'd1' },
      { abschnitt: 'Kernablauf', text: 'Einladung per Code, den man weitergibt.', entscheidung: 'd2' },
      { abschnitt: 'Kernablauf', text: 'Zuerst ein Willkommen mit Teamname und Absender.', entscheidung: 'd5' },
      { abschnitt: 'Umfang', text: 'Die Rolle wird beim Einladen gewählt.', entscheidung: 'd3' },
      { abschnitt: 'Umfang', text: 'Einladungen gelten 7 Tage.', entscheidung: 'd4' },
      { abschnitt: 'Umfang', text: 'Offene Einladungen stehen im Team-Screen.', entscheidung: 'd7' },
      { abschnitt: 'Nicht-Ziele', text: 'Teams zusammenlegen.' },
      { abschnitt: 'Nicht-Ziele', text: 'Ein Limit für Einladungen.', entscheidung: 'd8' },
      { abschnitt: 'Offene Risiken', text: 'Spam durch Masseneinladungen.', entscheidung: 'd1' },
    ]);
    await ergebnis;
  });

  it('setzt eine Zeile, die mit der Option in einen anderen Abschnitt wandert, ans Ende dieses Abschnitts; geänderte Bausteine behalten ihre Entscheidung', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();
    const ergebnis = s.runde(runde2);
    await seite.naechsterZustand();

    await seite.abschicken(abgabe(2, { d3: 'member', d4: '48h', d6: 'notif', d8: '20' }));

    const { skizze } = await seite.naechsterZustand();
    expect(skizze?.entwurf.steckbrief.map((z) => z.text)).toEqual([
      'Neue Leute kommen nur über den Support ins Team.',
      'Team-Admins laden ein, Eingeladene treten bei.',
      'Einladung per E-Mail mit persönlichem Link.',
      'Zuerst ein Willkommen mit Teamname und Absender.',
      'Eingeladene sind immer Mitglied.',
      'Einladungen gelten 48 Stunden.',
      'Versand über den bestehenden Notification-Service.',
      'Offene Einladungen stehen im Team-Screen.',
      'Höchstens 20 offene Einladungen pro Team.',
      'Teams zusammenlegen.',
    ]);
    const baustein = (id: string) => bausteinIn(skizze?.entwurf, id);
    expect(baustein('s1oi1')).toMatchObject({ titel: 'Nina · 31 Std.', entscheidung: 'd7' });
    expect(baustein('s2r')).toBeUndefined();
    expect(baustein('kinv')?.kinder?.at(-1)).toEqual({ typ: 'zeile', id: 'klim', text: 'max. 20 offene', entscheidung: 'd8' });
    expect(skizze?.inTusche).toEqual(['d3', 'd4', 'd6', 'd8']);
    await ergebnis;
  });

  it('verlangt die Änderung bei jeder Option außer der Empfehlung und lehnt Änderungen ab, die nicht zum Entwurf passen', async () => {
    const s = await studio();
    await s.oeffnen({ vorhaben, idee });
    const notiz = bausteinIn(entwurf, 's1note');
    const steckbrief = [{ abschnitt: 'Nutzer:in', text: 'Alle laden ein.' }];
    const mitAenderung = (aenderung: unknown) => ({
      ...runde1,
      entscheidungen: [{ ...werLaedtEin, optionen: [werLaedtEin.optionen[0], { key: 'all', name: 'Alle Mitglieder', aenderung }] }],
    });

    const nurScreens = { ...entwurf, blaetter: ['screens'], bausteine: entwurf.bausteine.filter((b) => b.typ === 'schritt') };
    const neueStufe = { typ: 'stufe', id: 'x', zeit: 'später', kinder: [{ typ: 'knoten', id: 'xk', titel: 'Freigabe' }] };

    const [nurAdmins, alle] = werLaedtEin.optionen;
    const optionen = (...liste: unknown[]) => ({ ...runde1, entscheidungen: [{ ...werLaedtEin, optionen: liste }] });

    const ungueltig: [unknown, string][] = [
      [optionen(nurAdmins, { key: 'all', name: 'Alle Mitglieder' }), 'Option all: aenderung fehlt'],
      [optionen({ ...nurAdmins, aenderung: alle?.aenderung }, alle), 'Option admins: Die Empfehlung zeigt der Entwurf schon'],
      [mitAenderung({ geaendert: [{ ...notiz, id: 'gibts-nicht' }], steckbrief }), 'Option all: geänderter Baustein gibts-nicht fehlt im Entwurf'],
      [mitAenderung({ entfernt: ['gibts-nicht'], steckbrief }), 'entfernter Baustein gibts-nicht fehlt im Entwurf'],
      [mitAenderung({ neu: [{ ...notiz, in: 's1i' }], steckbrief }), 'neuer Baustein s1note steht schon im Entwurf'],
      [{ ...mitAenderung({ neu: [neueStufe], steckbrief }), entwurf: nurScreens }, 'Baustein x: Blatt „architektur“ fehlt in entwurf.blaetter'],
      [mitAenderung({ geaendert: [notiz], entfernt: ['s1note'], steckbrief }), 'mehrfach'],
      [mitAenderung({ entfernt: ['s1note'] }), 'steckbrief'],
      [mitAenderung({ gegenstandslos: ['d1'], steckbrief }), 'nicht ihre eigene Entscheidung gegenstandslos'],
      [mitAenderung({ neu: [{ typ: 'kreis', id: 'x', in: 's1i' }], steckbrief }), 'unbekannter typ'],
      // Ein neuer Baustein nennt seinen Platz im Baum, nie Koordinaten.
      [mitAenderung({ neu: [{ typ: 'meta', id: 'x', text: 'neu' }], steckbrief }), 'neuer Baustein x (meta) steht nicht oben im Blatt'],
      [mitAenderung({ neu: [{ typ: 'meta', id: 'x', text: 'neu', in: 'gibts-nicht' }], steckbrief }), 'neuer Baustein x: in „gibts-nicht“ fehlt im Entwurf'],
      [mitAenderung({ neu: [{ typ: 'meta', id: 'x', text: 'neu', in: 's1i', vor: 's2f' }], steckbrief }), 'neuer Baustein x: vor „s2f“ steht nicht unter s1i'],
      [mitAenderung({ neu: [{ typ: 'meta', id: 'x', text: 'neu', in: 's1l' }], steckbrief }), 'hängt unter liste; dort stehen nur: eintrag'],
      [mitAenderung({ neu: [{ typ: 'meta', text: 'neu', in: 's1i' }], steckbrief }), 'id'],
      [mitAenderung({ neu: [{ typ: 'meta', id: 'x', text: 'neu', in: 's1i', geometrie: { x: 1, y: 2 } }], steckbrief }), 'keine Positionen'],
      [mitAenderung({ geaendert: [{ typ: 'meta', id: 's1i', text: 'statt Stapel' }], steckbrief }), 'behält seine kinder, aber s1l (liste) hängt unter meta'],
      // Jede Option muss wieder einen gültigen Entwurf ergeben.
      [mitAenderung({ geaendert: [{ typ: 'stapel', id: 's1i', kinder: [{ typ: 'meta', id: 's2n', text: 'doppelt' }] }], steckbrief }), 'Nach dieser Änderung sind Baustein-IDs nicht eindeutig: s2n'],
      [mitAenderung({ entfernt: ['s1r1', 's1r2', 's1r3'], steckbrief }), 'Nach dieser Änderung: Baustein s1l (liste): braucht kinder'],
      [mitAenderung({ neu: [{ typ: 'meta', id: 'x', text: 'neu', in: 's1i' }], entfernt: ['s1i'], steckbrief }), 'neuer Baustein x: in „s1i“ fällt mit derselben Änderung weg'],
    ];

    for (const [daten, hinweis] of ungueltig) {
      const antwort = await s.aufrufen('studio_round', daten);
      expect(antwort.fehler, JSON.stringify(daten).slice(0, 300)).toBe(true);
      expect(antwort.text).toContain(hinweis);
    }
  });
});

describe('Seitenleiste', () => {
  it('zeigt der Seite die Steckbrief-Zeilen des Entwurfs, jede mit ihrer Entscheidung', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();

    s.runde(runde1).catch(() => {}); // bleibt bis zum Aufräumen offen

    const { skizze } = await seite.naechsterZustand();
    expect(skizze?.entwurf.steckbrief).toEqual(entwurf.steckbrief);
    expect(skizze?.entwurf.steckbrief).toContainEqual({ abschnitt: 'Kernablauf', text: 'Einladung per E-Mail mit persönlichem Link.', entscheidung: 'd2' });
  });

  it('meldet eine eigene Antwort für den Steckbrief, bis Claude sie in der nächsten Runde eingezeichnet hat', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();
    const erste = s.runde(runde1);
    expect((await seite.naechsterZustand()).skizze?.eigeneAntworten).toEqual([]);

    await seite.abschicken(abgabe(1, { d1: 'admins', d2: { eigeneAntwort: 'Per Slack-Nachricht' }, d5: spaeter }));

    expect((await seite.naechsterZustand()).skizze?.eigeneAntworten).toEqual([
      { entscheidung: 'd2', eigeneAntwort: 'Per Slack-Nachricht' },
    ]);
    await erste;
    s.runde(runde2).catch(() => {}); // bleibt bis zum Aufräumen offen
    expect((await seite.naechsterZustand()).skizze?.eigeneAntworten).toEqual([]);
  });

  it('lehnt Rundendaten ohne Steckbrief, mit leeren Zeilen oder mit eigenem Abschnitt „Offene Fragen“ ab', async () => {
    const s = await studio();
    await s.oeffnen({ vorhaben, idee });
    const { steckbrief: _, ...ohneSteckbrief } = entwurf;
    const mitZeile = (zeile: unknown) => ({ ...runde1, entwurf: { ...entwurf, steckbrief: [zeile] } });

    const ungueltig: [unknown, string][] = [
      [{ ...runde1, entwurf: ohneSteckbrief }, 'steckbrief'],
      [mitZeile({ abschnitt: 'Umfang', text: '  ' }), 'text'],
      [mitZeile({ abschnitt: 'offene fragen', text: 'Wie lange gilt eine Einladung?' }), 'ergänzt das Studio selbst'],
      [{ ...runde1, neu: { begriffe: [{ name: 'Einladung' }] } }, 'definition'],
      [{ ...runde1, neu: { adrs: [{ nummer: '', titel: 'Mail-Versand' }] } }, 'nummer'],
    ];

    for (const [daten, hinweis] of ungueltig) {
      const antwort = await s.aufrufen('studio_round', daten);
      expect(antwort.fehler, JSON.stringify(daten)).toBe(true);
      expect(antwort.text).toContain(hinweis);
    }
  });

  it('zeigt eine zweimal zurückgestellte Entscheidung mit ihrer Frage unter den Offenen Fragen', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    expect(await seite.naechsterZustand()).toMatchObject({ offeneFragen: [] });
    const erste = s.runde(runde1);
    await seite.naechsterZustand();
    await seite.abschicken(abgabe(1, { d1: 'admins', d2: 'mail', d5: spaeter }));
    expect(await seite.naechsterZustand()).toMatchObject({ zurueckgestellt: ['d5'], offeneFragen: [] });
    await erste;
    const zweite = s.runde({ runde: 2, entscheidungen: [ersterScreen], entwurf });
    await seite.naechsterZustand();

    await seite.abschicken(abgabe(2, { d5: spaeter }));

    expect(await seite.naechsterZustand()).toMatchObject({
      zurueckgestellt: [],
      offeneFragen: [{ entscheidung: 'd5', frage: 'Was sieht die eingeladene Person zuerst?' }],
    });
    await zweite;
  });

  it('zeigt Begriffe und ADRs, sobald eine Runde sie bringt, und behält sie in den folgenden Runden', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    expect(await seite.naechsterZustand()).toMatchObject({ begriffe: [], adrs: [] });

    const erste = s.runde(runde1);
    expect(await seite.naechsterZustand()).toMatchObject({ begriffe: [], adrs: [] });
    await seite.abschicken(abgabe(1, { d1: 'admins', d2: 'mail', d5: 'welcome' }));
    await seite.naechsterZustand();
    await erste;

    const zweite = s.runde(runde2);
    expect(await seite.naechsterZustand()).toMatchObject({
      begriffe: [
        { name: 'Einladung', definition: 'Eine persönliche Aufforderung per E-Mail, einem Team beizutreten.' },
        { name: 'Team-Admin', definition: 'Ein Mitglied, das einladen und Rollen vergeben darf.' },
      ],
      adrs: [],
    });
    await seite.abschicken(abgabe(2, { d3: 'pick', d4: '7d', d6: 'notif', d8: 'none' }));
    expect((await seite.naechsterZustand()).begriffe).toHaveLength(2);
    await zweite;

    s.runde(runde3).catch(() => {}); // bleibt bis zum Aufräumen offen
    const dritte = await seite.naechsterZustand();
    expect(dritte.begriffe.map((b) => b.name)).toEqual(['Einladung', 'Team-Admin', 'Ablauf']);
    expect(dritte.adrs).toEqual([{ nummer: '0001', titel: 'Einladungs-Mails über den bestehenden Notification-Service' }]);
  });

  it('ersetzt einen Begriff oder ADR, den eine spätere Runde unter demselben Namen oder derselben Nummer wieder bringt', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();
    const zweite = s.runde({ ...runde2, neu: { begriffe: [einladung, teamAdmin], adrs: [adrMailVersand] } });
    await seite.naechsterZustand();
    await seite.abschicken(abgabe(2, { d3: 'pick', d4: '7d', d6: 'notif', d8: 'none' }));
    await seite.naechsterZustand();
    await zweite;

    const geschaerft = { name: 'Einladung', definition: 'Eine persönliche Aufforderung, einem Team beizutreten; gilt 7 Tage.' };
    s.runde({ ...runde3, neu: { begriffe: [geschaerft], adrs: [{ nummer: '0001', titel: 'Einladungs-Mails über den Notification-Service' }] } }).catch(() => {});

    const zustand = await seite.naechsterZustand();
    expect(zustand.begriffe).toEqual([geschaerft, teamAdmin]);
    expect(zustand.adrs).toEqual([{ nummer: '0001', titel: 'Einladungs-Mails über den Notification-Service' }]);
  });
});

describe('Gliederung', () => {
  it('zeigt alle Entscheidungen des Baums, eingerückt nach Abhängigkeit; die der laufenden Runde stehen an der Frontier, offene nennen, worauf sie warten', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    expect(await seite.naechsterZustand()).toMatchObject({ gliederung: [] });

    s.runde(runde1).catch(() => {}); // bleibt bis zum Aufräumen offen

    expect((await seite.naechsterZustand()).gliederung).toEqual([
      { id: 'd1', kurz: 'Wer lädt ein', tiefe: 0, zustand: 'anDerFrontier' },
      { id: 'd2', kurz: 'Einladungsweg', tiefe: 0, zustand: 'anDerFrontier' },
      { id: 'd5', kurz: 'Erster Screen', tiefe: 0, zustand: 'anDerFrontier' },
      { id: 'd3', kurz: 'Rolle', tiefe: 1, zustand: 'offen', wartetAuf: ['Wer lädt ein'] },
      { id: 'd4', kurz: 'Gültigkeit', tiefe: 1, zustand: 'offen', wartetAuf: ['Einladungsweg'] },
      { id: 'd6', kurz: 'Mail-Versand', tiefe: 1, zustand: 'offen', wartetAuf: ['Einladungsweg'] },
      { id: 'd8', kurz: 'Limit', tiefe: 1, zustand: 'offen', wartetAuf: ['Wer lädt ein'] },
      { id: 'd7', kurz: 'Offene Einladungen', tiefe: 2, zustand: 'offen', wartetAuf: ['Wer lädt ein', 'Gültigkeit'] },
    ]);
  });

  it('zeigt nach dem Abschicken, was entschieden ist (mit der Antwort), was zurückgestellt und was eine Offene Frage ist', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();
    const erste = s.runde(runde1);
    await seite.naechsterZustand();

    await seite.abschicken(abgabe(1, { d1: 'all', d2: { eigeneAntwort: 'Per Slack-Nachricht' }, d5: spaeter }));

    expect((await seite.naechsterZustand()).gliederung.slice(0, 4)).toEqual([
      { id: 'd1', kurz: 'Wer lädt ein', tiefe: 0, zustand: 'entschieden', antwort: 'Alle Mitglieder' },
      { id: 'd2', kurz: 'Einladungsweg', tiefe: 0, zustand: 'entschieden', antwort: 'Per Slack-Nachricht' },
      { id: 'd5', kurz: 'Erster Screen', tiefe: 0, zustand: 'zurueckgestellt' },
      { id: 'd3', kurz: 'Rolle', tiefe: 1, zustand: 'offen' },
    ]);
    await erste;
    const zweite = s.runde({ runde: 2, entscheidungen: [ersterScreen], baum: baum(), entwurf });
    const d5 = async () => (await seite.naechsterZustand()).gliederung.find((e) => e.id === 'd5');
    expect(await d5()).toMatchObject({ zustand: 'anDerFrontier' });

    await seite.abschicken(abgabe(2, { d5: spaeter }));

    expect(await d5()).toMatchObject({ zustand: 'offeneFrage' });
    await zweite;
  });

  it('blendet eine gegenstandslose Entscheidung samt ihren Teilen in Skizze und Steckbrief aus, bis sie wieder gilt', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();
    const erste = s.runde(runde1);
    await seite.naechsterZustand();
    const teileVon = (id: string, z: Zustand) =>
      [...[...alle(z.skizze?.entwurf.bausteine ?? [])].map((stelle) => stelle.baustein), ...(z.skizze?.entwurf.steckbrief ?? [])].filter(
        (t) => t.entscheidung === id,
      );

    await seite.abschicken(abgabe(1, { d1: 'admins', d2: 'code', d5: 'welcome' }));

    // Schon bevor Claude die nächste Runde stellt: Die Option „Einladungscode“ macht Mail-Versand gegenstandslos.
    const abgeschickt = await seite.naechsterZustand();
    expect(abgeschickt.gliederung.map((e) => e.id)).toEqual(['d1', 'd2', 'd5', 'd3', 'd4', 'd8', 'd7']);
    expect(teileVon('d6', abgeschickt)).toEqual([]);
    await erste;

    const zweite = s.runde(runde2MitCode); // Claude führt Mail-Versand im Baum als gegenstandslos

    const ohne = await seite.naechsterZustand();
    expect(ohne.gliederung.map((e) => e.id)).toEqual(['d1', 'd2', 'd5', 'd3', 'd4', 'd8', 'd7']);
    expect(teileVon('d6', ohne)).toEqual([]);
    expect(teileVon('d4', ohne)).toHaveLength(4); // die übrigen Teile bleiben
    await seite.abschicken(abgabe(2, { d3: 'pick', d4: '7d', d8: 'none' }));
    await seite.naechsterZustand();
    await zweite;

    s.runde({ runde: 3, entscheidungen: [mailVersand], baum: baum(), entwurf }).catch(() => {}); // gilt wieder

    const mit = await seite.naechsterZustand();
    expect(mit.gliederung.find((e) => e.id === 'd6')).toEqual({ id: 'd6', kurz: 'Mail-Versand', tiefe: 1, zustand: 'anDerFrontier' });
    expect(teileVon('d6', mit)).toEqual([
      expect.objectContaining({ id: 'kinv2not' }),
      { abschnitt: 'Umfang', text: 'Versand über den bestehenden Notification-Service.', entscheidung: 'd6' },
    ]);
  });

  it('nimmt eine Offene Frage aus dem Steckbrief, solange ihre Entscheidung gegenstandslos ist', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    await seite.naechsterZustand();
    for (const runde of [1, 2]) {
      const gestellt = s.runde({ runde, entscheidungen: [mailVersand], baum: baum(), entwurf });
      await seite.naechsterZustand();
      await seite.abschicken(abgabe(runde, { d6: spaeter }));
      await seite.naechsterZustand();
      await gestellt;
    }

    s.runde({ runde: 3, entscheidungen: [werLaedtEin], baum: baum('d6'), entwurf }).catch(() => {});

    expect(await seite.naechsterZustand()).toMatchObject({ offeneFragen: [] });
  });

  it('lehnt einen Baum ab, der eine Entscheidung der Runde nicht als aktiv führt, IDs doppelt nennt oder Unbekanntes voraussetzt', async () => {
    const s = await studio();
    await s.oeffnen({ vorhaben, idee });
    const mitBaum = (eintraege: unknown[]) => ({ ...runde1, baum: eintraege });

    const ungueltig: [unknown, string][] = [
      [mitBaum(baum().filter((e) => e.id !== 'd5')), 'd5'],
      [mitBaum(baum('d2')), 'd2'],
      [mitBaum([...baum(), { ...baum()[0], kurz: 'Noch einmal' }]), 'd1'],
      [mitBaum(baum().map((e) => (e.id === 'd7' ? { ...e, voraussetzungen: ['d1', 'd9'] } : e))), 'd9'],
    ];

    for (const [daten, genannt] of ungueltig) {
      const antwort = await s.aufrufen('studio_round', daten);
      expect(antwort.fehler, JSON.stringify(daten)).toBe(true);
      expect(antwort.text).toContain(genannt);
    }
  });
});

describe('Seite', () => {
  it('antwortet nur Anfragen, die an 127.0.0.1 oder localhost gerichtet sind und von dort kommen', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const port = new URL(url).port;
    const ergebnis = s.runde(runde3);
    await rundeAngezeigt(url, 3);
    const body = JSON.stringify(abgabe(3, { d7: 'none' }));

    expect(await anfrage(url, { host: `angreifer.example:${port}` })).toBe(403);
    expect(await anfrage(url, { host: `localhost:${port}` })).toBe(200);
    expect(await anfrage(url, { pfad: '/ereignisse', host: `angreifer.example:${port}` })).toBe(403);
    expect(await anfrage(url, { methode: 'POST', pfad: '/abschicken', origin: 'http://angreifer.example', body })).toBe(403);
    expect(await anfrage(url, { methode: 'POST', pfad: '/abschicken', typ: 'text/plain', body })).toBe(415);
    expect(await anfrage(url, { methode: 'POST', pfad: '/abschicken', origin: url.slice(0, -1), body })).toBe(204);
    expect((await ergebnis).antworten).toEqual([{ entscheidung: 'd7', option: 'none' }]);
  });
});

/** Rohe HTTP-Anfrage, weil fetch den Host-Header nicht setzen lässt. Liefert den Statuscode. */
function anfrage(
  url: string,
  { methode = 'GET', pfad = '/', host, origin, typ = 'application/json', body }: {
    methode?: string; pfad?: string; host?: string; origin?: string; typ?: string; body?: string;
  },
): Promise<number> {
  const ziel = new URL(pfad, url);
  return new Promise((erfuellen, ablehnen) => {
    const req = request(
      {
        hostname: ziel.hostname,
        port: ziel.port,
        path: ziel.pathname,
        method: methode,
        headers: {
          ...(host ? { host } : {}),
          ...(origin ? { origin } : {}),
          ...(body ? { 'content-type': typ } : {}),
        },
      },
      (res) => {
        erfuellen(res.statusCode ?? 0);
        res.destroy();
      },
    );
    req.on('error', ablehnen);
    req.end(body);
  });
}

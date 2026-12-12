// Nahtstelle 1, Ticket #28: die Gestaltung eines Vorhabens. Claude schickt sieben Gestaltungswerte aus einem festen
// Vokabular; das Studio prüft sie, führt sie durch Antworten, Wiederöffnen und Fortsetzen mit und schreibt sie nach
// „Passt so“ in blueprint.html und steckbrief.md.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { entwurfMit } from '../seite/aenderung.js';
import { GESTALTUNGSWERTE, stilwerte, variablen } from '../seite/gestaltungswerte.js';
import type { Rundendaten } from '../src/rundendaten.js';
import {
  baumMitGestaltung,
  entwurfMitGestaltung,
  gestaltung,
  gestaltungsrunde1,
  gestaltungsrunde2,
  idee,
  runde1,
  stimmung,
  vorhaben,
} from './fixtures/team-einladungen.js';
import { abgabe, leererOrdner, seiteVerbinden, studioStarten } from './testumgebung.js';

const aufraeumen: (() => unknown)[] = [];
afterEach(async () => {
  for (const schritt of aufraeumen.splice(0).reverse()) await schritt();
});

async function studio(optionen?: { repo?: string }) {
  const s = await studioStarten(optionen);
  aufraeumen.push(s.schliessen);
  return s;
}

type Studio = Awaited<ReturnType<typeof studioStarten>>;

/** Öffnet das Vorhaben und verbindet die Seite; `beantworten` stellt eine Runde und schickt sie ab. */
async function grilling(s: Studio) {
  const { url } = await s.oeffnen({ vorhaben, idee });
  const seite = await seiteVerbinden(url);
  aufraeumen.push(seite.schliessen);
  const gestellt = async (nummer: number) => {
    let zustand = await seite.naechsterZustand();
    while (zustand.runde?.runde !== nummer) zustand = await seite.naechsterZustand();
    return zustand;
  };
  const beantworten = async (daten: Rundendaten, wahl: Parameters<typeof abgabe>[1]) => {
    const ergebnis = s.runde(daten);
    await gestellt(daten.runde);
    expect((await seite.abschicken(abgabe(daten.runde, wahl))).status).toBe(204);
    return ergebnis;
  };
  const melden = (pfad: string, daten: unknown) =>
    fetch(new URL(pfad, url), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(daten) });
  return { url, seite, gestellt, beantworten, melden };
}

/** Der Entwurf, nachdem die Stimmung „Warm“ gewählt wurde; so löst Claude ihn in der nächsten Runde auf. */
const entwurfWarm = entwurfMit(entwurfMitGestaltung, [{ entscheidung: stimmung, option: 'warm' }]);

describe('Gestaltung in den Rundendaten', () => {
  it('zeigt der Seite die Gestaltungswerte; eine gewählte Stimmung setzt die übrigen Werte und steht sofort in Tusche', async () => {
    const s = await studio();
    const { seite, gestellt, beantworten } = await grilling(s);

    const ergebnis = s.runde(gestaltungsrunde1);
    const vorher = await gestellt(1);
    expect(vorher.skizze?.entwurf.blaetter).toEqual(['screens', 'architektur', 'gestaltung']);
    expect(vorher.skizze?.entwurf.gestaltung).toEqual(gestaltung);
    expect(vorher.runde?.entscheidungen[0]?.blatt).toBe('gestaltung');

    await seite.abschicken(abgabe(1, { g1: 'warm' }));
    expect((await ergebnis).antworten).toEqual([{ entscheidung: 'g1', option: 'warm' }]);
    let danach = await seite.naechsterZustand();
    while (danach.runde) danach = await seite.naechsterZustand();
    // Jeder Wert, den die Option nennt, ist ersetzt; seine Entscheidung und das gezeigte Fenster bleiben.
    expect(danach.skizze?.entwurf.gestaltung).toEqual({
      ...gestaltung,
      stimmung: { wert: 'Warm', entscheidung: 'g1' },
      farbe: { wert: { name: 'Koralle', wert: '#e8573f' }, entscheidung: 'g2' },
      schrift: { wert: 'freundlich', entscheidung: 'g4' },
      kanten: { wert: 'rund', entscheidung: 'g5' },
      flaechen: { wert: 'schatten', entscheidung: 'g6' },
      dichte: { wert: 'luftig' },
    });
    expect(danach.skizze?.inTusche).toEqual(['g1']);

    // Der Ton hat keinen Gestaltungswert: Seine Option textet Bausteine um.
    await beantworten({ ...gestaltungsrunde2, entwurf: entwurfWarm }, { g2: 'tanne', g3: 'hell', g7: 'locker' });
    let zuletzt = await seite.naechsterZustand();
    while (zuletzt.runde) zuletzt = await seite.naechsterZustand();
    expect(zuletzt.skizze?.entwurf.gestaltung?.farbe).toEqual({ wert: { name: 'Tanne', wert: '#1f6b52' }, entscheidung: 'g2' });
    expect(zuletzt.skizze?.entwurf.gestaltung?.stimmung.wert).toBe('Warm');
    expect(JSON.stringify(zuletzt.skizze?.entwurf.bausteine)).toContain('Leute dazuholen');
    expect(zuletzt.skizze?.inTusche).toEqual(['g1', 'g2', 'g3', 'g7']);
  });

  it('lehnt unbekannte Werte, eine ungültige Farbe, eine unbekannte Entscheidung und ein unbekanntes Fenster mit verständlicher Meldung ab', async () => {
    const s = await studio();
    await s.oeffnen({ vorhaben, idee });
    const mitGestaltung = (anders: Record<string, unknown>, blaetter = entwurfMitGestaltung.blaetter) => ({
      ...gestaltungsrunde1,
      entwurf: { ...entwurfMitGestaltung, blaetter, gestaltung: { ...gestaltung, ...anders } },
    });
    const mitOption = (werte: unknown) => ({
      ...gestaltungsrunde1,
      entscheidungen: [{ ...stimmung, optionen: [stimmung.optionen[0], { key: 'x', name: 'Anders', aenderung: { gestaltung: werte, steckbrief: [] } }] }],
    });
    const { gestaltung: _, ...ohneWerte } = entwurfMitGestaltung;

    const ungueltig: [unknown, string][] = [
      [mitGestaltung({ schrift: { wert: 'comic' } }), 'Gestaltungswert schrift: „comic“ gibt es nicht. Bekannt: sachlich, editorial, technisch, freundlich'],
      [mitGestaltung({ modus: { wert: 'mittel' } }), 'Gestaltungswert modus: „mittel“ gibt es nicht. Bekannt: hell, dunkel'],
      [mitGestaltung({ kanten: { wert: 'spitz' } }), 'Gestaltungswert kanten: „spitz“ gibt es nicht'],
      [mitGestaltung({ flaechen: { wert: 'glas' } }), 'Gestaltungswert flaechen: „glas“ gibt es nicht'],
      [mitGestaltung({ dichte: { wert: 'eng' } }), 'Gestaltungswert dichte: „eng“ gibt es nicht'],
      [mitGestaltung({ farbe: { wert: { name: 'Blau', wert: 'blau' } } }), 'Gestaltungswert farbe: „blau“ ist keine Farbe der Form #rrggbb'],
      [mitGestaltung({ farbe: { wert: '#2f5bea' } }), 'Gestaltungswert farbe: ein Objekt { name, wert }'],
      [mitGestaltung({ stimmung: { wert: '' } }), 'Gestaltungswert stimmung: ein kurzer Name'],
      [mitGestaltung({ farbe: { wert: gestaltung.farbe.wert, entscheidung: 'g99' } }), 'Gestaltungswert farbe nennt Entscheidung g99, die im baum fehlt'],
      [mitGestaltung({ fenster: 'gibtsnicht' }), 'fenster „gibtsnicht“ ist kein Fenster des Blatts Screens. Dort stehen: s1, s2, s3, s4'],
      [mitGestaltung({ fenster: 's1btn' }), 'fenster „s1btn“ ist kein Fenster des Blatts Screens'],
      [mitGestaltung({}, ['screens', 'architektur']), 'entwurf.gestaltung braucht das Blatt „gestaltung“ in blaetter'],
      [{ ...gestaltungsrunde1, entwurf: ohneWerte }, 'Blatt „gestaltung“ braucht entwurf.gestaltung mit allen sieben Gestaltungswerten'],
      [mitOption({ kanten: 'spitz' }), 'Gestaltungswert kanten: „spitz“ gibt es nicht. Bekannt: eckig, sanft, rund'],
      [mitOption({ farbe: { name: 'Rot', wert: '#f00' } }), '„#f00“ ist keine Farbe der Form #rrggbb'],
      [
        { ...runde1, entscheidungen: [{ ...runde1.entscheidungen[0], optionen: [runde1.entscheidungen[0]!.optionen[0], { key: 'x', name: 'Anders', aenderung: { gestaltung: { modus: 'dunkel' }, steckbrief: [] } }] }] },
        'aenderung.gestaltung braucht entwurf.gestaltung',
      ],
    ];
    for (const [daten, hinweis] of ungueltig) {
      const antwort = await s.aufrufen('studio_round', daten);
      expect(antwort.fehler, hinweis).toBe(true);
      expect(antwort.text).toContain(hinweis);
    }

    // Ein Vorhaben ohne Oberfläche hat kein Blatt Gestaltung.
    const architektur = entwurfMitGestaltung.bausteine.filter((b) => b.typ !== 'schritt');
    const ohneScreens = await s.aufrufen('studio_round', {
      runde: 1,
      entscheidungen: [],
      abschluss: true,
      entwurf: { blaetter: ['architektur', 'gestaltung'], bausteine: architektur, steckbrief: [], gestaltung: { ...gestaltung, fenster: undefined } },
    });
    expect(ohneScreens.fehler).toBe(true);
    expect(ohneScreens.text).toContain('Blatt „gestaltung“ gibt es nur zusammen mit Blatt „screens“');
  });

  it('rechnet aus den sieben Werten die CSS-Variablen: Jeder Wert des Vokabulars ändert sie', () => {
    const basis = stilwerte(gestaltung);
    const anders = (werte: Partial<typeof basis>) => JSON.stringify(variablen({ ...basis, ...werte }));
    const bilder = new Set([anders({}), anders({ farbe: { name: 'Tanne', wert: '#1f6b52' } })]);
    for (const [aspekt, werte] of Object.entries(GESTALTUNGSWERTE)) for (const wert of werte) bilder.add(anders({ [aspekt]: wert }));
    // Je Gestaltungswert ist einer seiner Werte der des Entwurfs: 2 + 1 + 3 + 2 + 2 + 2 weitere Bilder.
    expect(bilder.size).toBe(12);

    // Auf einer hellen Farbe steht dunkle Schrift, auf einer dunklen weiße; dunkel hellt die Farbe auf.
    expect(variablen({ ...basis, farbe: { name: 'Gelb', wert: '#F5D020' } })['akzent-text']).toBe('#14161a');
    expect(variablen(basis)).toMatchObject({ akzent: '#2f5bea', 'akzent-text': '#ffffff', radius: '12px', luft: '12px', schriftgroesse: '14px' });
    expect(variablen({ ...basis, modus: 'dunkel' }).akzent).toBe('color-mix(in oklab,#2f5bea 68%,white)');
    expect(variablen({ ...basis, schrift: 'editorial' })['schrift-kopf']).toContain('Fraunces');
  });
});

describe('Gestaltung über das Grilling hinweg', () => {
  it('bringt die Gestaltungswerte nach einem Neustart des Servers zurück', async () => {
    const repo = await leererOrdner();
    const erstes = await studioStarten({ repo });
    const { beantworten } = await grilling(erstes);
    await beantworten(gestaltungsrunde1, { g1: 'warm' });
    await erstes.schliessen();

    const s = await studio({ repo });
    const { url, fortgesetzt, stand } = await s.oeffnen({ vorhaben, idee });
    expect(fortgesetzt).toBe(true);
    expect(stand?.runden[0]?.daten.entwurf.gestaltung).toEqual(gestaltung);
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    const zustand = await seite.naechsterZustand();
    expect(zustand.skizze?.entwurf.gestaltung?.stimmung).toEqual({ wert: 'Warm', entscheidung: 'g1' });
    expect(zustand.skizze?.entwurf.gestaltung?.kanten.wert).toBe('rund');
    expect(zustand.skizze?.inTusche).toEqual(['g1']);
  });

  it('nimmt mit dem Wiederöffnen der Stimmung ihren Wert aus der Tusche; was auf ihr aufbaut, ist Zu prüfen', async () => {
    const s = await studio();
    const { seite, gestellt, beantworten, melden } = await grilling(s);
    await beantworten(gestaltungsrunde1, { g1: 'ruhig' });
    await beantworten(gestaltungsrunde2, { g2: 'tanne', g3: 'hell', g7: 'sachlich' });

    const dritte: Rundendaten = { runde: 3, entscheidungen: [runde1.entscheidungen[0]!], baum: baumMitGestaltung, entwurf: entwurfMit(entwurfMitGestaltung, [{ entscheidung: gestaltungsrunde2.entscheidungen[0]!, option: 'tanne' }]) };
    const ergebnis = s.runde(dritte);
    await gestellt(3);
    expect((await melden('/wiederoeffnen', { runde: 3, entscheidung: 'g1' })).status).toBe(204);
    const zustand = await seite.naechsterZustand();

    // Die Werte bleiben stehen, wie sie waren; nur ihre Darstellung folgt den Entscheidungen.
    expect(zustand.skizze?.entwurf.gestaltung?.farbe.wert).toEqual({ name: 'Tanne', wert: '#1f6b52' });
    expect(zustand.skizze?.inTusche).toEqual([]);
    const zustandVon = (id: string) => zustand.gliederung.find((e) => e.id === id)?.zustand;
    expect(['g1', 'g2', 'g3', 'g7'].map(zustandVon)).toEqual(['offen', 'zuPruefen', 'zuPruefen', 'zuPruefen']);

    await seite.abschicken(abgabe(3, { d1: 'admins' }));
    expect(await ergebnis).toMatchObject({ wiedergeoeffnet: ['g1'], zuPruefen: ['g2', 'g3', 'g7'] });
  });

  it('schreibt nach „Passt so“ die Gestaltung in blueprint.html und als Abschnitt mit CSS-Variablen in steckbrief.md', async () => {
    const s = await studio();
    const { gestellt, beantworten, melden } = await grilling(s);
    await beantworten(gestaltungsrunde1, { g1: 'warm' });

    const ergebnis = s.abschluss({ runde: 2, entscheidungen: [], baum: baumMitGestaltung, entwurf: entwurfWarm, abschluss: true });
    await gestellt(2);
    expect((await melden('/passt-so', { runde: 2 })).status).toBe(204);
    expect(await ergebnis).toMatchObject({ art: 'passtSo' });

    const ordner = join(s.repo, 'docs', 'blueprints', 'team-einladungen');
    const steckbrief = await readFile(join(ordner, 'steckbrief.md'), 'utf8');
    // Die Stimmung ist bestätigt, die Dichte stand von Anfang an fest; der Rest beruht noch auf der Stimmung.
    expect(steckbrief).toContain(
      [
        '## Gestaltung',
        '',
        '- Stimmung: Warm',
        '- Farbe: Koralle (#e8573f) (Entwurf)',
        '- Hell / Dunkel: Hell (Entwurf)',
        '- Schrift: Freundlich (Entwurf)',
        '- Kanten: Rund (Entwurf)',
        '- Flächen: Schatten (Entwurf)',
        '- Dichte: Luftig',
        '',
        '```css',
        ':root {',
        '  --akzent: #e8573f;',
      ].join('\n'),
    );
    expect(steckbrief).toContain('  --radius-knopf: 999px;\n');
    expect(steckbrief).toContain("  --schrift-kopf: 'Nunito',ui-rounded,system-ui,sans-serif;\n");
    expect(steckbrief).toContain('  --grund: color-mix(in oklab,#e8573f 5%,#fbfaf6);\n');

    const html = await readFile(join(ordner, 'blueprint.html'), 'utf8');
    const eingebettet = JSON.parse(html.match(/<script type="application\/json" id="blueprint">(.*?)<\/script>/s)?.[1] ?? '{}');
    expect(eingebettet.skizze.entwurf.gestaltung.stimmung).toEqual({ wert: 'Warm', entscheidung: 'g1' });
    expect(eingebettet.skizze.entwurf.blaetter).toContain('gestaltung');
    // Das Aussehen des Blatts und die Schrift „freundlich“ sind eingebettet: Die Datei lädt nichts nach.
    expect(html).toContain('.gestaltet .k-button.betont');
    expect(html).toMatch(/font-family:'Nunito'[^}]*url\(data:font\/woff2;base64,/);
  });
});

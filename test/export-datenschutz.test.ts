import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { blueprintExportieren } from '../src/export.js';
import type { Zustand } from '../src/seite.js';
import { baum, entwurf, ersterScreen, idee, runde1, runde2, vorhaben } from './fixtures/team-einladungen.js';
import { abgabe, leererOrdner, rundeAngezeigt, spaeter, studioStarten } from './testumgebung.js';

const ansicht = (html: string): Zustand =>
  JSON.parse(html.match(/<script type="application\/json" id="blueprint">(.*?)<\/script>/s)![1]!);

it('behält Freitext, Wahlmöglichkeiten und revidierte Antworten nur im lokalen Arbeitsstand', async () => {
  const s = await studioStarten();
  try {
    const { url } = await s.oeffnen({ vorhaben, idee });
    const senden = async (weg: string, daten: object) => {
      const antwort = await fetch(new URL(weg, url), {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(daten),
      });
      expect(antwort.status).toBe(204);
    };
    const erste = s.runde({ ...runde1, neu: { begriffe: [{ name: 'Team', definition: 'Veraltete Definition' }] } });
    await rundeAngezeigt(url, 1);
    await senden('/abschicken', abgabe(1, {
      d1: { eigeneAntwort: 'Private Begründung zur Berechtigung' }, d2: 'mail', d5: { eigeneAntwort: 'Verworfener Wunsch' },
    }));
    await erste;
    const zweite = s.runde({ ...runde2, neu: undefined });
    await rundeAngezeigt(url, 2);
    await senden('/abschicken', abgabe(2, { d3: 'pick', d4: '7d', d6: 'notif', d8: spaeter }));
    await zweite;
    // Eine beantwortete (d6) und eine zurückgestellte Entscheidung (d8) werden hinfällig.
    const abschluss = { entscheidungen: [], abschluss: true as const, entwurf, baum: baum('d6', 'd8') };
    const erneut = s.abschluss({ ...abschluss, runde: 3 });
    await rundeAngezeigt(url, 3);
    await senden('/wiederoeffnen', { runde: 3, entscheidung: 'd5' });
    expect(await erneut).toMatchObject({ wiedergeoeffnet: ['d5'] });
    const vierte = s.runde({ runde: 4, entscheidungen: [ersterScreen], entwurf });
    await rundeAngezeigt(url, 4);
    await senden('/abschicken', abgabe(4, { d5: 'welcome' }));
    await vierte;
    const begriffe = [{ name: 'Team', definition: 'Die Personen in einem Projekt.' }];
    const fertig = s.abschluss({ ...abschluss, runde: 5, neu: { begriffe } });
    await rundeAngezeigt(url, 5);
    await senden('/passt-so', { runde: 5 });
    expect(await fertig).toMatchObject({ art: 'passtSo' });

    const ordner = join(s.repo, 'docs', 'blueprints', 'team-einladungen');
    const lesen = (datei: string) => readFile(join(ordner, datei), 'utf8');
    const stand = await lesen('blueprint.json');
    const html = await lesen('blueprint.html');
    const text = await lesen('steckbrief.md');
    for (const privat of ['Private Begründung zur Berechtigung', 'Verworfener Wunsch', 'Veraltete Definition', '7KQ-29X', ersterScreen.mehr]) {
      expect(stand.includes(privat)).toBe(true);
      expect(html.includes(privat)).toBe(false);
      expect(text.includes(privat)).toBe(false);
    }
    expect((await s.oeffnen({ vorhaben, idee })).stand).toEqual(JSON.parse(stand));
    const sichtbar = ansicht(html);
    expect(sichtbar.runden).toEqual([]);
    expect(sichtbar.begriffe).toEqual(begriffe);
    expect(sichtbar.gliederung.find((e) => e.id === 'd1')).toEqual({ id: 'd1', kurz: 'Wer lädt ein', tiefe: 0, zustand: 'entschieden' });
    expect(sichtbar.zurueckgestellt).toEqual([]);
    expect(sichtbar.skizze?.inTusche.sort()).toEqual(['d1', 'd2', 'd3', 'd4', 'd5']);
    expect(JSON.stringify(sichtbar)).not.toMatch(/"d6"|"d8"|Versand über den bestehenden|Limit für Einladungen/);
  } finally {
    await s.schliessen();
  }
});

it('entfernt auch indirekte Verweise auf ausgeblendete Teile, ohne den Stand zu verändern', async () => {
  const ordner = await leererOrdner();
  try {
    const stand: Zustand = {
      vorhaben, idee, runde: null, runden: [], zurueckgestellt: ['intern'], rundenId: 'intern',
      gliederung: [{ id: 'd1', kurz: 'Wer lädt ein', tiefe: 0, zustand: 'entschieden', antwort: 'auspacken' }],
      offeneFragen: [], begriffe: [], adrs: [],
      skizze: {
        inTusche: ['d1', 'inaktiv'], eigeneAntworten: [{ entscheidung: 'intern', eigeneAntwort: 'Private Antwort' }],
        entwurf: {
          blaetter: ['screens'], steckbrief: [],
          // Ein ausgeblendetes Fenster hinterlässt einen leeren, in der Ansicht unsichtbaren Schritt.
          bausteine: [{ typ: 'schritt', id: 'alt', titel: 'Interne Notiz', text: 'Ausgeblendet', kinder: [] }],
        },
      },
    };
    const vorher = structuredClone(stand);
    await blueprintExportieren(ordner, stand);
    expect(stand).toEqual(vorher);
    const html = await readFile(join(ordner, 'blueprint.html'), 'utf8');
    expect(ansicht(html)).toEqual({
      vorhaben, idee, runde: null, runden: [], zurueckgestellt: [],
      gliederung: [{ id: 'd1', kurz: 'Wer lädt ein', tiefe: 0, zustand: 'entschieden' }],
      offeneFragen: [], begriffe: [], adrs: [],
      skizze: { inTusche: ['d1'], eigeneAntworten: [], entwurf: { blaetter: ['screens'], bausteine: [], steckbrief: [] } },
    });
    expect(html).toContain('<script type="application/json" id="illustrationen">{}</script>');
  } finally {
    await rm(ordner, { recursive: true, force: true });
  }
});

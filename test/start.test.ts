// Nahtstelle 1 für Ticket #6: Start in jeder Umgebung, Rückfall auf Text, lange Wartezeiten.
// Der Studio-Server wird wie von Claude (MCP) und wie von der Seite (HTTP) angesprochen.
import type { Progress } from '@modelcontextprotocol/sdk/types.js';
import { createServer, type Server } from 'node:net';
import { setTimeout as warten } from 'node:timers/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { idee, runde3, vorhaben } from './fixtures/team-einladungen.js';
import { abgabe, rundeAngezeigt, seiteVerbinden, studioStarten } from './testumgebung.js';

const aufraeumen: (() => unknown)[] = [];
afterEach(async () => {
  for (const schritt of aufraeumen.splice(0).reverse()) await schritt();
});

async function studio(optionen?: Parameters<typeof studioStarten>[0]) {
  const s = await studioStarten(optionen);
  aufraeumen.push(s.schliessen);
  return s;
}

/** Belegt einen freien Port auf 127.0.0.1, wie es ein anderes Programm täte. */
async function portBelegen(): Promise<{ port: number; freigeben(): Promise<void> }> {
  const belegt: Server = createServer();
  await new Promise<void>((bereit) => belegt.listen(0, '127.0.0.1', bereit));
  const adresse = belegt.address();
  if (adresse === null || typeof adresse === 'string') throw new Error('Port nicht ermittelbar');
  return { port: adresse.port, freigeben: () => new Promise((fertig) => belegt.close(() => fertig())) };
}

describe('studio_open öffnet die Seite', () => {
  it('im Standardbrowser, solange keine Seite das Studio zeigt', async () => {
    const s = await studio();

    const { url } = await s.oeffnen({ vorhaben, idee });
    expect(s.geoeffnet).toEqual([url]);

    const seite = await seiteVerbinden(url);
    await seite.naechsterZustand();
    await s.oeffnen({ vorhaben: 'Rechnungsexport', idee: 'Rechnungen als CSV herunterladen.' });
    expect(s.geoeffnet).toEqual([url]);

    // Hat die Nutzer:in die Seite geschlossen, öffnet der nächste Aufruf sie wieder. Bis der Server das
    // Schließen bemerkt, öffnet studio_open nichts; darum wiederholen, bis genau ein weiteres Öffnen kommt.
    seite.schliessen();
    await vi.waitFor(async () => {
      await s.oeffnen({ vorhaben, idee });
      expect(s.geoeffnet).toEqual([url, url]);
    });
  });

  it('nicht im Standardbrowser, wenn Claude sie selbst im Browser-Bereich der Desktop-App öffnet', async () => {
    const s = await studio();

    const { url } = await s.oeffnen({ vorhaben, idee, standardbrowser: false });

    expect(s.geoeffnet).toEqual([]);
    expect((await fetch(url)).status).toBe(200);
  });
});

describe('studio_round beim Warten', () => {
  it('sendet Fortschrittsmeldungen, damit ein Client mit Leerlauf-Frist nicht abbricht', async () => {
    const s = await studio({ fortschrittAlleMs: 50 });
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    const meldungen: Progress[] = [];

    // Wie Claude Code: Kommt für die Frist weder Antwort noch Fortschritt, bricht der Client ab. Die Frist läuft schon ab
    // dem Absenden, also auch, während der Server die Rundendaten prüft und bevor er die erste Meldung schickt; unter
    // Last dauerte dieser Anlauf in einem frischen Prozess bis zu 0,2 s (sonst gut 20 ms). Darum hat die Frist 1 s
    // Spielraum, und gewartet wird doppelt so lang: Ohne Fortschrittsmeldungen bräche der Aufruf ab.
    const ergebnis = s.runde(runde3, { timeout: 1_000, resetTimeoutOnProgress: true, onprogress: (m) => meldungen.push(m) });
    await rundeAngezeigt(url, 3);
    await warten(2_000);
    expect((await seite.abschicken(abgabe(3, { d7: 'list' }))).status).toBe(204);

    expect((await ergebnis).antworten).toEqual([{ entscheidung: 'd7', option: 'list' }]);
    expect(meldungen.length).toBeGreaterThanOrEqual(3);
    expect(meldungen.every((m, i) => i === 0 || m.progress > meldungen[i - 1]!.progress)).toBe(true);
    expect(meldungen[0]?.message).toBe('Runde 3 wartet auf Antworten im Studio');
  });

  it('hört mit den Fortschrittsmeldungen auf, sobald die Runde abgeschickt oder abgebrochen ist', async () => {
    const s = await studio({ fortschrittAlleMs: 10 });
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    let meldungen = 0;
    const zaehlen = () => void meldungen++;

    const abgeschickt = s.runde(runde3, { onprogress: zaehlen });
    await rundeAngezeigt(url, 3);
    await vi.waitFor(() => expect(meldungen).toBeGreaterThan(0));
    await seite.abschicken(abgabe(3, { d7: 'list' }));
    await abgeschickt;

    const abbruch = new AbortController();
    const abgebrochen = s.runde(runde3, { onprogress: zaehlen, signal: abbruch.signal });
    await rundeAngezeigt(url, 3);
    abbruch.abort();
    await expect(abgebrochen).rejects.toThrow();

    // Meldungen zu einem beendeten Aufruf kämen beim Client als Fehler „unbekannter Fortschritt“ an.
    await warten(60);
    expect(s.clientFehler).toEqual([]);
  });
});

describe('studio_open bei einem Startfehler', () => {
  it('meldet, dass das Studio nicht startet, damit das Grilling als Text weiterläuft, und startet beim nächsten Versuch', async () => {
    const belegt = await portBelegen();
    let freigegeben = false;
    aufraeumen.push(() => (freigegeben ? undefined : belegt.freigeben()));
    const s = await studio({ port: belegt.port });

    const antwort = await s.aufrufen('studio_open', { vorhaben, idee });

    expect(antwort.fehler).toBe(true);
    expect(antwort.text).toContain(`Port ${belegt.port} ist belegt`);
    expect(antwort.text).toContain('als Text');
    expect(s.geoeffnet).toEqual([]);

    await belegt.freigeben();
    freigegeben = true;
    const { url } = await s.oeffnen({ vorhaben, idee });
    expect(url).toBe(`http://127.0.0.1:${belegt.port}/`);
    expect((await fetch(url)).status).toBe(200);
  });
});

// Nahtstelle 1, Ticket #10: Jede Entscheidung lässt sich wieder öffnen. Was davon abhängt, wird Zu prüfen und kommt
// geordnet zurück: erst, wenn seine Voraussetzungen wieder entschieden und selbst nicht Zu prüfen sind.
import { rm } from 'node:fs/promises';
import { afterEach, describe, expect, it } from 'vitest';
import {
  baum,
  einladungsweg,
  entwurf,
  entwurfMit48h,
  ersterScreen,
  gueltigkeit,
  gueltigkeitMit48h,
  idee,
  mailVersand,
  offeneEinladungen,
  rolle,
  runde1,
  runde2,
  runde3,
  vorhaben,
} from './fixtures/team-einladungen.js';
import type { Entscheidung, Rundendaten } from '../src/rundendaten.js';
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

/** Runde 1 und 2 des Grillings „Team-Einladungen“, alles mit der Empfehlung beantwortet. */
async function nachZweiRunden(s: Studio) {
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
  await beantworten(runde2, { d3: 'pick', d4: '7d', d6: 'notif', d8: 'none' });
  return { url, seite, beantworten };
}

/** Wie lange ein Aufruf offen bleiben muss, damit er als „wartet noch“ gilt. */
const KURZ_MS = 200;
const wartetNoch = (aufruf: Promise<unknown>) =>
  Promise.race([aufruf.then(() => 'beendet'), new Promise((warten) => setTimeout(() => warten('wartet'), KURZ_MS))]);

describe('Wiederöffnen während einer Runde', () => {
  it('sammelt die wieder geöffnete Entscheidung und meldet sie mit dem Abschicken; ihre entschiedenen Nachfolger sind dann Zu prüfen', async () => {
    const s = await studio();
    const { url, seite } = await nachZweiRunden(s);
    const ergebnis = s.runde(runde3);
    while ((await seite.naechsterZustand()).runde?.runde !== 3);

    expect((await wiederoeffnen(url, 3, 'd2')).status).toBe(204);

    expect(await wartetNoch(ergebnis)).toBe('wartet');
    expect((await seite.abschicken(abgabe(3, { d7: 'list' }))).status).toBe(204);
    // Offene Einladungen hängt über die Gültigkeit am Einladungsweg; ihre Antwort fiel in derselben Runde und ist deshalb auch Zu prüfen.
    expect(await ergebnis).toEqual({
      art: 'antworten',
      antworten: [{ entscheidung: 'd7', option: 'list' }],
      wiedergeoeffnet: ['d2'],
      zuPruefen: ['d4', 'd6', 'd7'],
      offeneFragen: [],
    });
  });

  it('zeigt der Seite sofort die wieder geöffnete Entscheidung offen und nicht mehr in Tusche, ihre entschiedenen Nachfolger Zu prüfen', async () => {
    const s = await studio();
    const { url, seite } = await nachZweiRunden(s);
    s.runde(runde3).catch(() => {}); // bleibt bis zum Aufräumen offen
    while ((await seite.naechsterZustand()).runde?.runde !== 3);

    await wiederoeffnen(url, 3, 'd2');

    const { gliederung, skizze } = await seite.naechsterZustand();
    const eintrag = (id: string) => gliederung.find((e) => e.id === id);
    // Was Zu prüfen ist, behält seine alte Antwort und nennt, worauf es wartet, bis es wieder bereit ist.
    expect(eintrag('d2')).toEqual({ id: 'd2', kurz: 'Einladungsweg', tiefe: 0, zustand: 'offen' });
    expect(eintrag('d4')).toEqual({ id: 'd4', kurz: 'Gültigkeit', tiefe: 1, zustand: 'zuPruefen', antwort: '7 Tage', wartetAuf: ['Einladungsweg'] });
    expect(eintrag('d6')).toMatchObject({ zustand: 'zuPruefen', antwort: 'Bestehender Notification-Service', wartetAuf: ['Einladungsweg'] });
    expect(eintrag('d7')).toEqual({ id: 'd7', kurz: 'Offene Einladungen', tiefe: 2, zustand: 'anDerFrontier' }); // noch nie beantwortet
    expect(skizze?.inTusche).toEqual(['d1', 'd5', 'd3', 'd8']);
  });

  it('macht aus einer Offenen Frage wieder eine offene Entscheidung', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    const vorher: [Rundendaten, Parameters<typeof abgabe>[1]][] = [
      [runde1, { d1: 'admins', d2: 'mail', d5: spaeter }],
      [{ runde: 2, entscheidungen: [ersterScreen], baum: baum(), entwurf }, { d5: spaeter }],
    ];
    for (const [daten, wahl] of vorher) {
      const ergebnis = s.runde(daten);
      while ((await seite.naechsterZustand()).runde?.runde !== daten.runde);
      await seite.abschicken(abgabe(daten.runde, wahl));
      await ergebnis;
    }
    const ergebnis = s.runde({ runde: 3, entscheidungen: [rolle], baum: baum(), entwurf });
    while ((await seite.naechsterZustand()).runde?.runde !== 3);

    expect((await wiederoeffnen(url, 3, 'd5')).status).toBe(204);

    const { gliederung, offeneFragen } = await seite.naechsterZustand();
    expect(gliederung.find((e) => e.id === 'd5')).toMatchObject({ zustand: 'offen' });
    expect(offeneFragen).toEqual([]);
    await seite.abschicken(abgabe(3, { d3: 'pick' }));
    expect(await ergebnis).toMatchObject({ wiedergeoeffnet: ['d5'], offeneFragen: [] });
  });

  it('öffnet nur Entschiedenes wieder: nicht, was gerade gefragt wird, offen oder zurückgestellt ist', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    const erste = s.runde(runde1);
    while ((await seite.naechsterZustand()).runde?.runde !== 1);
    await seite.abschicken(abgabe(1, { d1: 'admins', d2: spaeter, d5: 'welcome' }));
    await erste;
    s.runde({ runde: 2, entscheidungen: [rolle], baum: baum(), entwurf }).catch(() => {}); // bleibt bis zum Aufräumen offen
    while ((await seite.naechsterZustand()).runde?.runde !== 2);

    const versuch = async (entscheidung: string) => {
      const antwort = await wiederoeffnen(url, 2, entscheidung);
      return [antwort.status, await antwort.text()];
    };
    expect(await versuch('d3')).toEqual([409, 'Entscheidung d3 wird gerade gefragt']);
    expect(await versuch('d2')).toEqual([409, 'Entscheidung d2 ist nicht entschieden']); // zurückgestellt
    expect(await versuch('d4')).toEqual([400, 'Entscheidung d4 wurde in diesem Vorhaben nie gestellt']);
    expect(await versuch('d1')).toEqual([204, '']);
    expect(await versuch('d1')).toEqual([409, 'Entscheidung d1 ist nicht entschieden']); // schon wieder offen
  });
});

describe('Zu prüfen', () => {
  it('gilt erst als bereit, wenn die Voraussetzungen wieder entschieden und selbst nicht Zu prüfen sind; sonst lehnt das Studio die Runde ab', async () => {
    const s = await studio();
    const { url, seite, beantworten } = await nachZweiRunden(s);
    const ergebnis3 = s.runde(runde3);
    while ((await seite.naechsterZustand()).runde?.runde !== 3);
    await wiederoeffnen(url, 3, 'd2');
    await seite.abschicken(abgabe(3, { d7: 'list' }));
    expect((await ergebnis3).zuPruefen).toEqual(['d4', 'd6', 'd7']);
    const runde = (nummer: number, ...entscheidungen: Entscheidung[]): Rundendaten => ({ runde: nummer, entscheidungen, baum: baum(), entwurf });

    // Die Gültigkeit wartet auf den wieder geöffneten Einladungsweg, auch wenn beide in derselben Runde kämen.
    const zuFrueh = await s.aufrufen('studio_round', runde(4, einladungsweg, gueltigkeit));
    expect(zuFrueh.fehler).toBe(true);
    expect(zuFrueh.text).toContain('Entscheidung d4 ist Zu prüfen und wartet noch auf d2 (Einladungsweg)');
    expect((await beantworten(runde(4, einladungsweg), { d2: 'mail' })).zuPruefen).toEqual(['d4', 'd6', 'd7']);

    // Offene Einladungen wartet auf die Gültigkeit, solange die selbst Zu prüfen ist.
    const auchZuFrueh = await s.aufrufen('studio_round', runde(5, gueltigkeit, mailVersand, offeneEinladungen));
    expect(auchZuFrueh.fehler).toBe(true);
    expect(auchZuFrueh.text).toContain('Entscheidung d7 ist Zu prüfen und wartet noch auf d4 (Gültigkeit)');
    expect((await beantworten(runde(5, gueltigkeit, mailVersand), { d4: '7d', d6: 'notif' })).zuPruefen).toEqual(['d7']);
    expect((await beantworten(runde(6, offeneEinladungen), { d7: 'list' })).zuPruefen).toEqual([]);
  });

  it('kommt mit der alten Antwort vormarkiert zurück; der Entwurf zeigt sie, die Empfehlung bringt ihre Änderung mit', async () => {
    const s = await studio();
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await seiteVerbinden(url);
    aufraeumen.push(seite.schliessen);
    const beantworten = async (daten: Rundendaten, wahl: Parameters<typeof abgabe>[1], wieder?: string) => {
      const ergebnis = s.runde(daten);
      while ((await seite.naechsterZustand()).runde?.runde !== daten.runde);
      if (wieder) await wiederoeffnen(url, daten.runde, wieder);
      await seite.abschicken(abgabe(daten.runde, wahl));
      return ergebnis;
    };
    await beantworten(runde1, { d1: 'admins', d2: 'mail', d5: 'welcome' });
    await beantworten(runde2, { d3: 'pick', d4: '48h', d6: 'notif', d8: 'none' });
    await beantworten(runde3, { d7: 'list' }, 'd2');
    await beantworten({ runde: 4, entscheidungen: [einladungsweg], baum: baum(), entwurf }, { d2: 'mail' });

    const ohneAlteAntwort = await s.aufrufen('studio_round', { runde: 5, entscheidungen: [gueltigkeit], baum: baum(), entwurf });
    expect(ohneAlteAntwort.fehler).toBe(true);
    expect(ohneAlteAntwort.text).toContain('Entscheidung d4 ist Zu prüfen; ihre alte Antwort 48h (48 Stunden) gehört in vormarkiert');

    const runde5: Rundendaten = { runde: 5, entscheidungen: [gueltigkeitMit48h], baum: baum(), entwurf: entwurfMit48h };
    const ergebnis = s.runde(runde5);
    let zustand = await seite.naechsterZustand();
    while (zustand.runde?.runde !== 5) zustand = await seite.naechsterZustand();
    expect(zustand.runde.entscheidungen[0]?.vormarkiert).toBe('48h');
    expect(zustand.gliederung.find((e) => e.id === 'd4')).toMatchObject({ zustand: 'zuPruefen', antwort: '48 Stunden' });

    await seite.abschicken(abgabe(5, { d4: '48h' }));
    expect((await ergebnis).zuPruefen).toEqual(['d6', 'd7']);
    expect((await seite.naechsterZustand()).skizze?.inTusche).toContain('d4');
  });

  it('nennt nicht, was gegenstandslos geworden ist', async () => {
    const s = await studio();
    const { url, seite, beantworten } = await nachZweiRunden(s);
    const ergebnis3 = s.runde(runde3);
    while ((await seite.naechsterZustand()).runde?.runde !== 3);
    await wiederoeffnen(url, 3, 'd2');
    await seite.abschicken(abgabe(3, { d7: 'list' }));
    await ergebnis3;

    // Mit dem Einladungscode ist Mail-Versand gegenstandslos: nicht mehr Zu prüfen, auch nicht in der Gliederung.
    const ergebnis = await beantworten({ runde: 4, entscheidungen: [einladungsweg], baum: baum(), entwurf }, { d2: 'code' });
    expect(ergebnis.zuPruefen).toEqual(['d4', 'd7']);
    expect((await seite.naechsterZustand()).gliederung.map((e) => e.id)).not.toContain('d6');
  });

  it('lässt sich selbst wieder öffnen; dann ist sie offen und nicht mehr Zu prüfen', async () => {
    const s = await studio();
    const { url, seite } = await nachZweiRunden(s);
    const ergebnis3 = s.runde(runde3);
    while ((await seite.naechsterZustand()).runde?.runde !== 3);
    await wiederoeffnen(url, 3, 'd2');
    await seite.abschicken(abgabe(3, { d7: 'list' }));
    await ergebnis3;
    const ergebnis4 = s.runde({ runde: 4, entscheidungen: [einladungsweg], baum: baum(), entwurf });
    while ((await seite.naechsterZustand()).runde?.runde !== 4);

    expect((await wiederoeffnen(url, 4, 'd4')).status).toBe(204);

    expect((await seite.naechsterZustand()).gliederung.find((e) => e.id === 'd4')).toEqual({
      id: 'd4',
      kurz: 'Gültigkeit',
      tiefe: 1,
      zustand: 'offen',
      wartetAuf: ['Einladungsweg'],
    });
    await seite.abschicken(abgabe(4, { d2: 'mail' }));
    expect(await ergebnis4).toMatchObject({ wiedergeoeffnet: ['d4'], zuPruefen: ['d6', 'd7'] });
  });

  it('verlangt eine erneut geöffnete Einzelentscheidung vor dem Abschluss, auch ohne Nachfolger', async () => {
    const s = await studio();
    const { url, seite, beantworten } = await nachZweiRunden(s);
    const abschluss = (runde: number, ...inaktiv: string[]): Rundendaten =>
      ({ runde, entscheidungen: [], entwurf, baum: baum(...inaktiv), abschluss: true });
    const erneut = s.abschluss(abschluss(3));
    while ((await seite.naechsterZustand()).runde?.runde !== 3);
    expect((await wiederoeffnen(url, 3, 'd5')).status).toBe(204);
    expect(await erneut).toMatchObject({ wiedergeoeffnet: ['d5'], zuPruefen: [] });
    const pruefen = async (daten: Rundendaten) => {
      const ergebnis = await s.aufrufen('studio_round', daten, { timeout: 2_000 });
      expect(ergebnis.fehler).toBe(true);
      expect(ergebnis.text).toContain('d5 (Erster Screen)');
    };
    await pruefen(abschluss(4));
    const frage = (runde: number) => ({ runde, entscheidungen: [ersterScreen], baum: baum(), entwurf });
    await beantworten(frage(4), { d5: spaeter });
    await pruefen(abschluss(5));

    // Eine inaktive Entscheidung hält nicht auf. Wird sie wieder aktiv, darf sie zweimal zurückgestellt werden.
    const inaktiv = s.abschluss(abschluss(5, 'd5'));
    while ((await seite.naechsterZustand()).runde?.runde !== 5);
    expect((await wiederoeffnen(url, 5, 'd8')).status).toBe(204);
    await inaktiv;
    await beantworten(frage(6), { d5: spaeter });
    const fertig = s.abschluss(abschluss(7, 'd8'));
    while ((await seite.naechsterZustand()).runde?.runde !== 7);
    const erlaubt = await fetch(new URL('/passt-so', url), {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runde: 7 }),
    });
    expect(erlaubt.status).toBe(204);
    expect(await fertig).toMatchObject({ art: 'passtSo' });
  });

  it('hält die Abschluss-Runde auf, solange etwas Zu prüfen ist', async () => {
    const s = await studio();
    const { url, seite } = await nachZweiRunden(s);
    const ergebnis3 = s.runde(runde3);
    while ((await seite.naechsterZustand()).runde?.runde !== 3);
    await wiederoeffnen(url, 3, 'd2');
    await seite.abschicken(abgabe(3, { d7: 'list' }));
    await ergebnis3;

    const abschluss = await s.aufrufen('studio_round', { runde: 4, entscheidungen: [], entwurf, abschluss: true });

    expect(abschluss.fehler).toBe(true);
    expect(abschluss.text).toContain('Noch Zu prüfen: d4 (Gültigkeit), d6 (Mail-Versand), d7 (Offene Einladungen)');
  });

  it('lehnt ein vormarkiert ab, das nicht zu Zu prüfen gehört, keine Option ist oder eine Änderung trägt; die Empfehlung braucht dann eine', async () => {
    const s = await studio();
    await s.oeffnen({ vorhaben, idee });
    const mit = (e: Entscheidung) => ({ runde: 1, entscheidungen: [e], baum: baum(), entwurf: entwurfMit48h });

    const ungueltig: [unknown, string][] = [
      [mit(gueltigkeitMit48h), 'Entscheidung d4 ist nicht Zu prüfen; vormarkiert gibt es nur dort'],
      [mit({ ...gueltigkeitMit48h, vormarkiert: '24h' }), 'Entscheidung d4: vormarkiert „24h“ ist keine ihrer Optionen'],
      [mit({ ...gueltigkeit, vormarkiert: '48h' }), 'Option 48h: Die vormarkierte alte Antwort zeigt der Entwurf schon'],
      [mit({ ...gueltigkeitMit48h, optionen: [{ key: '7d', name: '7 Tage' }, { key: '48h', name: '48 Stunden' }] }), 'Option 7d: aenderung fehlt'],
    ];

    for (const [daten, hinweis] of ungueltig) {
      const antwort = await s.aufrufen('studio_round', daten);
      expect(antwort.fehler, hinweis).toBe(true);
      expect(antwort.text).toContain(hinweis);
    }
  });
});

describe('Fortsetzen', () => {
  it('bringt Wiederöffnungen und Zu prüfen nach einem Neustart des Servers zurück', async () => {
    const repo = await leererOrdner();
    aufraeumen.push(() => rm(repo, { recursive: true, force: true }));
    const vorher = await studioStarten({ repo });
    let ergebnis3;
    try {
      const { url, seite } = await nachZweiRunden(vorher);
      const ergebnis = vorher.runde(runde3);
      while ((await seite.naechsterZustand()).runde?.runde !== 3);
      await wiederoeffnen(url, 3, 'd2');
      await seite.abschicken(abgabe(3, { d7: 'list' }));
      ergebnis3 = await ergebnis;
    } finally {
      await vorher.schliessen();
    }

    const nachher = await studio({ repo });
    const geoeffnet = await nachher.oeffnen({ vorhaben, idee });

    expect(geoeffnet.stand?.runden.at(-1)?.ergebnis).toEqual(ergebnis3);
    const seite = await seiteVerbinden(geoeffnet.url);
    aufraeumen.push(seite.schliessen);
    const { gliederung, skizze } = await seite.naechsterZustand();
    expect(gliederung.filter((e) => e.zustand === 'zuPruefen').map((e) => e.id)).toEqual(['d4', 'd6', 'd7']);
    expect(gliederung.find((e) => e.id === 'd2')).toMatchObject({ zustand: 'offen' });
    expect(skizze?.inTusche).toEqual(['d1', 'd5', 'd3', 'd8']);
    const zuFrueh = await nachher.aufrufen('studio_round', { runde: 4, entscheidungen: [gueltigkeit], baum: baum(), entwurf });
    expect(zuFrueh.text).toContain('Entscheidung d4 ist Zu prüfen und wartet noch auf d2 (Einladungsweg)');
  });
});

/** Was die Seite meldet, wenn die Nutzer:in eine Entscheidung wieder öffnet. */
const wiederoeffnen = (url: string, runde: number, entscheidung: string) =>
  fetch(new URL('/wiederoeffnen', url), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ runde, entscheidung }),
  });

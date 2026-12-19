// Nahtstelle 2, Ticket #10: Zurückgehen und Zu prüfen auf der echten Seite in einem Browser ohne Fenster, zusammen mit
// dem Studio-Server. Prüft das Zusammenspiel von Seite und Server, nicht die Optik (bis auf das Ocker).
// Braucht ein installiertes Google Chrome (oder Chromium über `npx playwright install chromium`).
import { chromium, type Browser } from 'playwright-core';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  baum,
  einladungsweg,
  entwurfMit48h,
  gueltigkeitMit48h,
  idee,
  mailVersand,
  rolle,
  runde1,
  runde2,
  runde3,
  vorhaben,
} from './fixtures/team-einladungen.js';
import { abgabe, seiteVerbinden, studioStarten } from './testumgebung.js';

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
}, 60_000);
afterAll(async () => {
  await browser?.close();
}, 30_000);

/** Ocker, die Farbe von Zu prüfen (studio.css, --ocker). */
const OCKER = '#b07a12';

it('Zurückgehen: wieder öffnen in Gliederung und Skizze, Zu prüfen in Ocker mit alter Antwort, Entwurf wartet', { timeout: 60_000 }, async () => {
  const s = await studioStarten();
  try {
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await browser.newPage();
    seite.setDefaultTimeout(5_000);
    await seite.goto(url+'?view=storyboard&mode=direct');
    const verbindung = await seiteVerbinden(url);
    const gliederung = seite.getByRole('navigation', { name: 'Entscheidungen' });
    const eintrag = (kurz: string) => gliederung.getByRole('listitem').filter({ hasText: kurz });
    const zustand = (kurz: string) => eintrag(kurz).getByRole('img').getAttribute('aria-label');
    const frage = (text: string) => seite.getByRole('heading', { level: 2, name: text, exact: true }).waitFor();
    const kachel = (name: string) => seite.getByRole('button', { name, exact: false });
    const teil = (id: string) => seite.locator(`[data-baustein="${id}"]`);
    const steckbrief = (entscheidung: string) => seite.locator(`#seitenleiste li[data-entscheidung="${entscheidung}"]`).first();
    const meldung = (text: string) => expect.poll(() => seite.getByRole('status').innerText()).toBe(text);

    // Ein Teil im Entwurf nennt auf Klick, worauf er wartet; vorziehen lässt sich die Entscheidung nicht.
    const ergebnis1 = s.runde(runde1);
    await frage('Wer darf einladen?');
    await teil('s2n').click(); // Gültigkeit
    await meldung('Wartet auf: Einladungsweg');
    await frage('Wer darf einladen?');

    // Runde 1 und 2 über die Schnittstelle der Seite; die Gültigkeit bekommt „48 Stunden“ statt der Empfehlung.
    expect((await verbindung.abschicken(abgabe(1, { d1: 'admins', d2: 'mail', d5: 'welcome' }))).status).toBe(204);
    await ergebnis1;
    const ergebnis2 = s.runde(runde2);
    await frage('Wird die Rolle beim Einladen festgelegt?');
    expect((await verbindung.abschicken(abgabe(2, { d3: 'pick', d4: '48h', d6: 'notif', d8: 'none' }))).status).toBe(204);
    await ergebnis2;
    verbindung.schliessen();

    // Während Runde 3 den Einladungsweg in der Gliederung wieder öffnen: Was davon abhängt, wird Zu prüfen, in Ocker.
    const ergebnis3 = s.runde(runde3);
    await frage('Wo sieht man offene Einladungen?');
    await eintrag('Einladungsweg').click();
    await meldung('Kommt in der nächsten Runde wieder');
    await expect.poll(() => zustand('Einladungsweg')).toBe('Offen');
    expect(await zustand('Gültigkeit')).toBe('Zu prüfen');
    expect(await zustand('Mail-Versand')).toBe('Zu prüfen');
    await seite.locator('[data-baustein="s2n"][data-darstellung="zu-pruefen"]').waitFor();
    expect(await teil('s2n').evaluate((g) => getComputedStyle(g).getPropertyValue('--strich').trim())).toBe(OCKER);
    expect(await steckbrief('d4').getAttribute('data-darstellung')).toBe('zu-pruefen');
    expect(await teil('s2').getAttribute('data-darstellung')).toBe('entwurf'); // wieder offen: Bleistift
    await teil('s2n').hover();
    expect(await seite.getByRole('tooltip').innerText()).toBe('Gültigkeit\nZu prüfen · 48 Stunden · wartet auf Einladungsweg');

    // Auf der Skizze die Rolle wieder öffnen; die Fragekarte der Runde bleibt, gemeldet wird mit dem Abschicken.
    await teil('s2r').click();
    await expect.poll(() => zustand('Rolle')).toBe('Offen');
    await frage('Wo sieht man offene Einladungen?');
    await kachel('Liste im Team-Screen').click();
    expect(await ergebnis3).toMatchObject({ wiedergeoeffnet: ['d2', 'd3'], zuPruefen: ['d4', 'd6', 'd7'] });

    // Auch während Claude die nächste Runde vorbereitet, sagt ein Teil im Entwurf, wann er dran ist.
    await seite.getByText('Runde 4 wird vorbereitet').waitFor();
    await teil('s2b').click(); // „Einladung senden“ des Einladungswegs, wieder offen
    await meldung('Kommt in der nächsten Runde');

    // Runde 4 stellt die wieder geöffneten neu, mit der Empfehlung vormarkiert.
    const ergebnis4 = s.runde({ runde: 4, entscheidungen: [einladungsweg, rolle], baum: baum(), entwurf: entwurfMit48h });
    await frage('Wie kommt die Einladung an?');
    await seite.keyboard.press('Enter');
    await frage('Wird die Rolle beim Einladen festgelegt?');
    await seite.keyboard.press('Enter');
    expect((await ergebnis4).zuPruefen).toEqual(['d4', 'd6', 'd7']);

    // Runde 5: Die Gültigkeit kommt Zu prüfen zurück, ihre alte Antwort ist vormarkiert; Enter übernimmt sie.
    const ergebnis5 = s.runde({ runde: 5, entscheidungen: [gueltigkeitMit48h, mailVersand], baum: baum(), entwurf: entwurfMit48h });
    await frage('Wie lange gilt eine Einladung?');
    const karte = seite.getByRole('article', { name: 'Fragekarte' });
    await karte.getByText('Zu prüfen', { exact: true }).waitFor();
    expect(await kachel('48 Stunden').textContent()).toContain('Bisher');
    expect(await kachel('7 Tage').textContent()).toContain('Empfehlung');
    await seite.keyboard.press('Enter');
    await frage('Wer verschickt die Einladungs-Mails?');
    await karte.getByText('Zu prüfen', { exact: true }).waitFor();
    // Bis zum Abschicken bleibt die Gültigkeit Ocker, auch mit gewählter Antwort (wie im Prototyp).
    expect(await teil('kinv2db').getAttribute('data-darstellung')).toBe('zu-pruefen');
    await seite.keyboard.press('Enter');
    const ergebnis = await ergebnis5;
    expect(ergebnis.antworten).toEqual([
      { entscheidung: 'd4', option: '48h' },
      { entscheidung: 'd6', option: 'notif' },
    ]);
    expect(ergebnis.zuPruefen).toEqual(['d7']);
  } finally {
    await s.schliessen();
  }
});

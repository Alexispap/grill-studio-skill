// Nahtstelle 2, Ticket #28: das Blatt Gestaltung im echten Browser. Es zeigt ein Fenster des Vorhabens gestaltet und
// das Stilblatt; die Fragekarte einer Gestaltungs-Entscheidung zeigt Bildkacheln. Geprüft wird, was sich messen lässt:
// Vorschau und Nachziehen, Bleistift und Tusche im Stilblatt, dass jeder Gestaltungswert sichtbar wirkt, dass hell und
// dunkel der Seite davon getrennt bleiben, und dass jeder Bausteintyp des Blatts Screens gestaltet gezeichnet wird, ohne
// dass Text aus seiner Fläche ragt oder etwas überlappt. Die Optik selbst ist von Hand auf Bildschirmfotos geprüft.
// Braucht ein installiertes Google Chrome.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright-core';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { alle } from '../seite/bausteine.js';
import { fensterDerScreens } from '../seite/gestaltungswerte.js';
import { BAUSTEINTYPEN } from '../src/bausteine.js';
import type { Rundendaten } from '../src/rundendaten.js';
import * as werkstatt from './fixtures/werkstatt.js';
import { baumMitGestaltung, entwurfMitGestaltung, gestaltung, gestaltungsrunde1, gestaltungsrunde2, idee, stimmung, vorhaben } from './fixtures/team-einladungen.js';
import { abgabe, rundeAngezeigt, studioStarten } from './testumgebung.js';

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
}, 60_000);
afterAll(async () => {
  await browser?.close();
}, 30_000);

/** Das Studio mit einer wartenden Runde und die Seite dazu. */
async function mitRunde(daten: Rundendaten, { breite = 1440, farbschema = 'light' as 'light' | 'dark', name = vorhaben, satz = idee } = {}) {
  const s = await studioStarten();
  const { url } = await s.oeffnen({ vorhaben: name, idee: satz });
  const ergebnis = s.runde(daten);
  ergebnis.catch(() => {}); // bleibt in manchen Tests bis zum Aufräumen offen
  await rundeAngezeigt(url, daten.runde);
  const seite = await browser.newPage({ viewport: { width: breite, height: 900 }, reducedMotion: 'reduce', colorScheme: farbschema });
  seite.setDefaultTimeout(30_000);
  const fehler: string[] = [];
  seite.on('pageerror', (e) => fehler.push(e.message));
  await seite.goto(url+'?view=storyboard&mode=direct');
  await seite.locator('.gestaltung .rahmen .gestaltet').waitFor();
  await seite.evaluate(() => document.fonts.ready);
  return { s, url, seite, fehler, ergebnis };
}

/** Wie das gestaltete Fenster gerade aussieht: je Gestaltungswert eine Eigenschaft, an der er sich zeigt. */
const aussehen = (seite: Page) =>
  seite.locator('.gestaltung .rahmen .gestaltet').evaluate((el) => {
    const stil = (auswahl: string) => getComputedStyle(el.querySelector(auswahl) ?? el);
    return {
      farbe: stil('.k-eintragsymbol').color,
      grund: stil('.k-inhalt').backgroundColor,
      schrift: stil('.k-kopftitel').fontFamily,
      kanten: stil('.k-button').borderRadius,
      flaechen: `${stil('.k-button').boxShadow} / ${stil('.k-button').borderColor}`,
      dichte: stil('.k-eintragtitel').fontSize,
    };
  });

const stilwert = (seite: Page, aspekt: string) => seite.locator(`.stilblatt dd[data-aspekt="${aspekt}"]`);
const stilblatt = (seite: Page) =>
  seite.locator('.stilblatt dd').evaluateAll((werte) => werte.map((dd) => `${dd.getAttribute('data-aspekt')}: ${dd.textContent} (${dd.getAttribute('data-darstellung')})`));

it('Blatt Gestaltung: Bildkacheln, Vorschau beim Zeigen, Nachziehen beim Wählen, Stilblatt in Bleistift und Tusche', { timeout: 60_000 }, async () => {
  const { s, seite, fehler, ergebnis } = await mitRunde(gestaltungsrunde1);
  try {
    // Mit der Fragekarte erscheint ihr Blatt: das dritte neben Screens und Architektur.
    const tabs = seite.getByRole('tablist', { name: 'Blätter' });
    expect(await tabs.getByRole('tab').allTextContents()).toEqual(['Screens', 'Architektur', 'Gestaltung']);
    expect(await tabs.getByRole('tab', { name: 'Gestaltung' }).getAttribute('aria-selected')).toBe('true');
    // Gestaltet steht der Team-Screen da, mit denselben Bausteinen wie auf dem Blatt Screens, ohne Zeichen-Sprache.
    const fenster = seite.locator('.gestaltung .rahmen .gestaltet');
    expect(await seite.locator('.gestaltung-fenster .etikett').textContent()).toBe('Im Team einladen');
    expect(await fenster.locator('[data-baustein="s1btn"]').textContent()).toBe('Einladen');
    expect(await fenster.locator('[data-darstellung], [data-entscheidung]').count()).toBe(0);
    expect(await stilblatt(seite)).toEqual([
      'stimmung: Ruhig (entwurf)',
      'farbe: Blau (entwurf)',
      'modus: Hell (entwurf)',
      'schrift: Sachlich (entwurf)',
      'kanten: Sanft (entwurf)',
      'flaechen: Linie (entwurf)',
      'dichte: Ausgewogen (entschieden)',
    ]);
    // Entwurf und bestätigte Werte bleiben in derselben lesbaren Schrift.
    expect(await stilwert(seite, 'kanten').evaluate((dd) => getComputedStyle(dd).fontFamily)).toContain('Inter');
    expect(await stilwert(seite, 'dichte').evaluate((dd) => getComputedStyle(dd).fontFamily)).toContain('Inter');

    // Je Option eine Bildkachel: das gestaltete Fenster mit dieser Option, verkleinert; der Name bleibt der Name des Knopfs.
    const karte = seite.getByRole('article', { name: 'Fragekarte' });
    expect(await karte.locator('.option.kachel .bildkachel .gestaltet .k-fenster').count()).toBe(4);
    expect(await karte.getByRole('button').evaluateAll((knoepfe) => knoepfe.filter((k) => k.matches('.option')).map((k) => k.getAttribute('aria-label') ?? k.querySelector('.name')?.textContent))).toEqual(['Ruhig', 'Warm', 'Mutig', 'Edel']);
    const kachelgrund = (name: string) => karte.getByRole('button', { name }).locator('.gestaltet .k-inhalt').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(new Set([await kachelgrund('Ruhig'), await kachelgrund('Warm'), await kachelgrund('Mutig'), await kachelgrund('Edel')]).size).toBe(4);

    // Zeigen auf eine Kachel: Vorschau im großen Fenster, Rahmen und veränderte Werte in Rotstift.
    const ruhig = await aussehen(seite);
    await karte.getByRole('button', { name: 'Warm' }).hover();
    await seite.locator('.gestaltung[data-vorschau]').waitFor();
    expect(await seite.locator('.gestaltung-fenster .etikett').textContent()).toBe('Vorschau');
    expect(await seite.locator('.gestaltung .rahmen').evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('dashed');
    expect(await stilblatt(seite)).toEqual([
      'stimmung: Warm (vorschau)',
      'farbe: Koralle (vorschau)',
      'modus: Hell (entwurf)',
      'schrift: Freundlich (vorschau)',
      'kanten: Rund (vorschau)',
      'flaechen: Schatten (vorschau)',
      'dichte: Luftig (vorschau)',
    ]);
    const warm = await aussehen(seite);
    await karte.getByRole('button', { name: 'Mutig' }).hover();
    await expect.poll(() => stilwert(seite, 'stimmung').textContent()).toBe('Mutig');
    const mutig = await aussehen(seite);
    // Alle sieben Werte wirken sichtbar: Farbe, Hell/Dunkel, Schrift, Kanten, Flächen und Dichte zeigen sich je anders.
    for (const merkmal of ['farbe', 'grund', 'schrift', 'kanten', 'flaechen', 'dichte'] as const) {
      expect(new Set([ruhig[merkmal], warm[merkmal], mutig[merkmal]]).size, merkmal).toBe(3);
    }
    expect(warm.schrift).toContain('Nunito');
    expect(mutig.schrift).toContain('JetBrains Mono');
    await seite.mouse.move(700, 300);
    await seite.locator('.gestaltung:not([data-vorschau])').waitFor();
    expect(await aussehen(seite)).toEqual(ruhig);

    // Wählen zieht nach: gewählt steht die Stimmung kräftiger da, abgeschickt in Tusche; ihre Werte bleiben Entwurf.
    await karte.getByRole('button', { name: 'Warm' }).click();
    expect(await ergebnis).toMatchObject({ antworten: [{ entscheidung: 'g1', option: 'warm' }] });
    await seite.locator('.stilblatt dd[data-aspekt="stimmung"][data-darstellung="entschieden"]').waitFor();
    expect(await stilblatt(seite)).toEqual([
      'stimmung: Warm (entschieden)',
      'farbe: Koralle (entwurf)',
      'modus: Hell (entwurf)',
      'schrift: Freundlich (entwurf)',
      'kanten: Rund (entwurf)',
      'flaechen: Schatten (entwurf)',
      'dichte: Luftig (entschieden)',
    ]);
    expect(await aussehen(seite)).toEqual(warm);
    expect(fehler).toEqual([]);
  } finally {
    await s.schliessen();
  }
});

it('Ton und Zurückgehen: Eine Option textet das gestaltete Fenster um; ein Klick auf einen festen Wert im Stilblatt öffnet seine Entscheidung wieder', { timeout: 60_000 }, async () => {
  const s = await studioStarten();
  try {
    const { url } = await s.oeffnen({ vorhaben, idee });
    const erste = s.runde(gestaltungsrunde1);
    await rundeAngezeigt(url, 1);
    await fetch(new URL('/abschicken', url), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(abgabe(1, { g1: 'ruhig' })) });
    await erste;
    const zweite = s.runde(gestaltungsrunde2);
    zweite.catch(() => {});
    const seite = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    seite.setDefaultTimeout(30_000);
    const fehler: string[] = [];
    seite.on('pageerror', (e) => fehler.push(e.message));
    await seite.goto(url+'?view=storyboard&mode=direct');
    const karte = seite.getByRole('article', { name: 'Fragekarte' });
    await karte.getByRole('heading', { level: 2, name: 'Welche Farbe trägt die Team-App?' }).waitFor();
    expect(await stilwert(seite, 'stimmung').getAttribute('data-darstellung')).toBe('entschieden');

    // Gewählt steht die Farbe kräftiger da, und jede Kachel der nächsten Frage zeigt sie schon.
    await karte.getByRole('button', { name: 'Tanne' }).click();
    await karte.getByRole('heading', { level: 2, name: 'Hell oder dunkel?' }).waitFor();
    expect(await stilwert(seite, 'farbe').textContent()).toBe('Tanne');
    expect(await stilwert(seite, 'farbe').getAttribute('data-darstellung')).toBe('gewaehlt');
    expect(await karte.getByRole('button', { name: 'Hell Empfehlung' }).locator('.gestaltet').evaluate((el) => (el as HTMLElement).style.getPropertyValue('--p-akzent'))).toBe('#1f6b52');
    await karte.getByRole('button', { name: 'Hell Empfehlung' }).click();

    // Der Ton hat keinen Gestaltungswert: Die Vorschau textet die Bausteine des Fensters um.
    await karte.getByRole('heading', { level: 2, name: 'Wie spricht die Team-App?' }).waitFor();
    const knopf = seite.locator('.gestaltung .rahmen [data-baustein="s1btn"]');
    expect(await knopf.textContent()).toBe('Einladen');
    await karte.getByRole('button', { name: 'Locker' }).hover();
    await seite.locator('.gestaltung[data-vorschau]').waitFor();
    expect(await knopf.textContent()).toBe('Leute dazuholen');
    expect(await stilblatt(seite)).toContain('farbe: Tanne (gewaehlt)');
    await karte.getByRole('button', { name: 'Locker' }).click();
    expect(await zweite).toMatchObject({ antworten: [{ option: 'tanne' }, { option: 'hell' }, { option: 'locker' }] });
    await seite.locator('.stilblatt dd[data-aspekt="farbe"][data-darstellung="entschieden"]').waitFor();
    expect(await knopf.textContent()).toBe('Leute dazuholen');

    // Zurückgehen: Der feste Wert im Stilblatt führt zu seiner Entscheidung; wieder geöffnet steht er in Bleistift.
    const dritte = s.runde({ runde: 3, entscheidungen: [stimmung], baum: baumMitGestaltung, entwurf: entwurfMitGestaltung });
    dritte.catch(() => {});
    await karte.getByRole('heading', { level: 2, name: 'Wie soll sich die Team-App anfühlen?' }).waitFor();
    expect(await stilwert(seite, 'farbe').getAttribute('data-anklickbar')).toBe('');
    await stilwert(seite, 'farbe').click();
    await seite.locator('.stilblatt dd[data-aspekt="farbe"][data-darstellung="entwurf"]').waitFor();
    expect(await seite.getByRole('navigation', { name: 'Entscheidungen' }).locator('li[data-entscheidung="g2"]').getAttribute('data-zustand')).toBe('offen');
    expect(fehler).toEqual([]);
  } finally {
    await s.schliessen();
  }
});

it('hell und dunkel der Seite bleiben vom Modus des Vorhabens unberührt', { timeout: 60_000 }, async () => {
  const farben = async (farbschema: 'light' | 'dark') => {
    const { s, seite } = await mitRunde(gestaltungsrunde1, { farbschema });
    try {
      const messen = async () => ({
        papier: await seite.locator('.papier').evaluate((el) => getComputedStyle(el).backgroundColor),
        rahmen: await seite.locator('.gestaltung .rahmen').evaluate((el) => getComputedStyle(el).outlineColor),
        fenster: await aussehen(seite),
        leiste: await seite.locator('.gestaltung .rahmen .k-leiste').evaluate((el) => getComputedStyle(el).backgroundColor),
        text: await seite.locator('.gestaltung .rahmen .k-eintragtitel').first().evaluate((el) => getComputedStyle(el).color),
      });
      const hellesVorhaben = await messen();
      await seite.getByRole('button', { name: 'Mutig' }).hover();
      await seite.locator('.gestaltung[data-vorschau]').waitFor();
      const dunklesVorhaben = await messen();
      return { hellesVorhaben, dunklesVorhaben };
    } finally {
      await s.schliessen();
    }
  };
  const hell = await farben('light');
  const dunkel = await farben('dark');

  // Die Seite folgt dem System: Papier und Tusche des Rahmens wechseln, gleich welchen Modus das Vorhaben hat.
  expect(hell.hellesVorhaben.papier).not.toBe(dunkel.hellesVorhaben.papier);
  expect(hell.dunklesVorhaben.papier).toBe(hell.hellesVorhaben.papier);
  expect(dunkel.dunklesVorhaben.papier).toBe(dunkel.hellesVorhaben.papier);
  expect(hell.hellesVorhaben.rahmen).not.toBe(dunkel.hellesVorhaben.rahmen);
  // Das Fenster folgt nur dem Vorhaben: Es sieht auf heller und dunkler Seite gleich aus.
  for (const vorhabenModus of ['hellesVorhaben', 'dunklesVorhaben'] as const) {
    const { fenster, leiste, text } = hell[vorhabenModus];
    expect(dunkel[vorhabenModus]).toMatchObject({ fenster, leiste, text });
  }
  expect(hell.hellesVorhaben.fenster.grund).not.toBe(hell.dunklesVorhaben.fenster.grund);
  expect(hell.hellesVorhaben.text).not.toBe(hell.dunklesVorhaben.text);
});

/**
 * Misst das gestaltete Fenster aus: Texte, die aus ihrer Fläche laufen; Stücke, die sich überlappen oder aus ihrem
 * Rahmen ragen; dazu, ob das Blatt selbst (Fenster, Stilblatt) in seine Zeichenfläche passt.
 */
function ausmessen() {
  const blatt = document.querySelector('#skizze .gestaltung');
  const wurzeln = [...(blatt?.querySelectorAll('.rahmen .gestaltet') ?? [])];
  if (!blatt || !wurzeln.length) throw new Error('kein gestaltetes Fenster');
  const beschreibung = (el: Element) => `${el.getAttribute('data-baustein') ?? el.className} »${(el.textContent ?? '').trim().slice(0, 40)}«`;
  const ueberlauf: string[] = [];
  const ueberlappung: string[] = [];
  const ausserhalb: string[] = [];
  for (const el of [...blatt.querySelectorAll('.t, dd, dt, .etikett')].filter((x) => x.getClientRects().length)) {
    const stil = getComputedStyle(el);
    if (stil.display === 'inline' || stil.textOverflow === 'ellipsis') continue;
    if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) ueberlauf.push(`${beschreibung(el)} ${el.scrollWidth}/${el.clientWidth} ${el.scrollHeight}/${el.clientHeight}`);
  }
  const sichtbar = (sel: string) =>
    wurzeln.flatMap((wurzel) => [...wurzel.querySelectorAll(sel)]).map((el) => ({ el, r: el.getBoundingClientRect() })).filter((x) => x.r.width > 0 && x.r.height > 0);
  const schneiden = (a: DOMRect, b: DOMRect) =>
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const stuecke = sichtbar('[data-stueck]');
  for (let i = 0; i < stuecke.length; i++) {
    for (let j = i + 1; j < stuecke.length; j++) {
      const [a, b] = [stuecke[i]!, stuecke[j]!];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (schneiden(a.r, b.r)) ueberlappung.push(`${beschreibung(a.el)} × ${beschreibung(b.el)}`);
    }
  }
  const fensterVon = wurzeln.map((wurzel) => wurzel.getBoundingClientRect());
  for (const { el, r } of stuecke) {
    const rahmen = (el.parentElement?.closest('[data-rahmen]') ?? el.closest('.gestaltet'))!.getBoundingClientRect();
    if (r.left < rahmen.left - 1 || r.right > rahmen.right + 1 || r.top < rahmen.top - 1 || r.bottom > rahmen.bottom + 1) ausserhalb.push(beschreibung(el));
  }
  // Fenster und Stilblatt stehen nebeneinander oder untereinander in der Zeichenfläche, nie übereinander.
  const flaeche = document.getElementById('skizze')!.getBoundingClientRect();
  const stil = blatt.querySelector('.stilblatt')!.getBoundingClientRect();
  const schalter = blatt.querySelector('.geraete-schalter')!.getBoundingClientRect();
  fensterVon.forEach((fenster, i) => {
    if (schneiden(fenster, stil)) ueberlappung.push('Fenster × Stilblatt');
    if (schalter.width && schneiden(fenster, schalter)) ueberlappung.push('Fenster × Geräte-Umschalter');
    if (fensterVon.slice(i + 1).some((anderes) => schneiden(fenster, anderes))) ueberlappung.push('Fenster × Fenster');
  });
  for (const [name, r] of [...fensterVon.map((fenster) => ['Fenster', fenster] as const), ['Stilblatt', stil] as const, ['Geräte-Umschalter', schalter] as const]) {
    if (r.width && (r.left < flaeche.left - 1 || r.right > flaeche.right + 1)) ausserhalb.push(name);
  }
  const typen = [...wurzeln[0]!.querySelectorAll('[data-baustein]')].filter((el) => el.getClientRects().length).map((el) => el.getAttribute('data-baustein'));
  return { stuecke: stuecke.length, typen, ueberlauf, ueberlappung, ausserhalb };
}

/** Wie `ausmessen`, für die Bildkacheln der Fragekarte: Keine ragt aus der Karte, keine überlappt eine andere. */
function kachelnMessen() {
  const kacheln = [...document.querySelectorAll('#dock .option.kachel')].map((el) => el.getBoundingClientRect());
  const karte = document.querySelector('#dock .karte')!.getBoundingClientRect();
  const probleme: string[] = [];
  kacheln.forEach((a, i) => {
    if (a.left < karte.left - 1 || a.right > karte.right + 1) probleme.push(`Kachel ${i + 1} ragt aus der Karte`);
    kacheln.slice(i + 1).forEach((b, j) => {
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) probleme.push(`Kachel ${i + 1} × ${i + j + 2}`);
    });
  });
  for (const name of document.querySelectorAll('#dock .option.kachel .name')) if (name.scrollWidth > name.clientWidth + 1) probleme.push(`Name »${name.textContent}« läuft über`);
  return { anzahl: kacheln.length, probleme };
}

it('zeichnet jeden Bausteintyp des Blatts Screens gestaltet; bei 1440 und 820 px ragt kein Text aus seiner Fläche, und nichts überlappt', { timeout: 240_000 }, async () => {
  // Das Beispiel-Vorhaben „Werkstatt“ enthält jeden Bausteintyp; gestaltet gezeigt wird nacheinander jedes seiner Fenster.
  // Knoten und Beispiel stehen dort nur in der Architektur; das Vokabular erlaubt sie auch in einem Fenster.
  const fenster = fensterDerScreens(werkstatt.entwurf.bausteine).map((x, i) =>
    i
      ? x.fenster
      : {
          ...x.fenster,
          kinder: [
            ...(x.fenster.kinder ?? []),
            {
              typ: 'stapel' as const,
              id: 'g_stapel',
              kinder: [
                { typ: 'knoten' as const, id: 'g_knoten', titel: 'Transkription', symbol: 'mikrofon', kinder: [{ typ: 'zeile' as const, id: 'g_zeile', text: 'erkennt Sprecher:innen' }] },
                { typ: 'beispiel' as const, id: 'g_beispiel', text: 'Mia · 41:02 · „Wir launchen am 14. Oktober.“' },
              ],
            },
          ],
        },
  );
  const mitFenster = (neu: (typeof fenster)[number]) => werkstatt.entwurf.bausteine.map((b) => (b.kinder?.some((k) => k.id === neu.id) ? { ...b, kinder: b.kinder.map((k) => (k.id === neu.id ? neu : k)) } : b));
  const typVon = new Map(fenster.flatMap((f) => [...alle([f])].map(({ baustein }) => [baustein.id, baustein.typ] as const)));
  const aufbau = new Set(['schritt', 'stufe', 'region']);
  expect([...new Set(typVon.values())].sort()).toEqual(Object.keys(BAUSTEINTYPEN).filter((typ) => !aufbau.has(typ)).sort());

  const gezeichnet = new Set<string>();
  const stimmungen = ['Ruhig', 'Warm', 'Mutig', 'Edel'];
  for (const [i, f] of fenster.entries()) {
    const daten: Rundendaten = {
      runde: 1,
      entscheidungen: [stimmung],
      entwurf: { ...werkstatt.entwurf, bausteine: mitFenster(f), blaetter: ['screens', 'architektur', 'gestaltung'], gestaltung: { ...gestaltung, fenster: f.id } },
    };
    const { s, seite, fehler } = await mitRunde(daten, { name: werkstatt.vorhaben, satz: werkstatt.idee });
    try {
      // Jedes Fenster in einer anderen Stimmung, damit alle Werte des Vokabulars vorkommen; die erste ist der Entwurf.
      const name = stimmungen[i % 4]!;
      if (i % 4) {
        await seite.getByRole('button', { name }).hover();
        await seite.locator('.gestaltung[data-vorschau]').waitFor();
      }
      for (const breite of [1440, 820]) {
        await seite.setViewportSize({ width: breite, height: 900 });
        // Beim Verkleinern klappt die Leiste selbst ein, damit die Vorschau frei bleibt.
        if (breite === 820) await seite.getByRole('button', { name: 'Steckbrief', expanded: false }).waitFor();
        await seite.evaluate(() => new Promise((fertig) => requestAnimationFrame(() => requestAnimationFrame(fertig))));
        const messung = await seite.evaluate(ausmessen);
        expect(messung, `${f.id} (${name}) bei ${breite}`).toMatchObject({ ueberlauf: [], ueberlappung: [], ausserhalb: [] });
        expect(messung.stuecke, f.id).toBeGreaterThan(0);
        for (const id of messung.typen) gezeichnet.add(typVon.get(id ?? '') ?? '');
        expect(await seite.evaluate(kachelnMessen), `Bildkacheln von ${f.id} bei ${breite}`).toEqual({ anzahl: 4, probleme: [] });
        // Geräte-Umschalter: dasselbe Fenster für Handy, Desktop und beide; Terminal und Meeting-App haben ihn nicht.
        const schalter = seite.getByRole('group', { name: 'Gerät' });
        if (f.typ !== 'fenster' || f.art === 'terminal' || f.art === 'meeting') {
          expect(await schalter.count(), f.id).toBe(0);
          continue;
        }
        for (const geraet of ['Handy', 'Desktop', 'Beide', 'Wie entworfen']) {
          await schalter.getByRole('button', { name: geraet }).click();
          await seite.evaluate(() => new Promise((fertig) => requestAnimationFrame(() => requestAnimationFrame(fertig))));
          expect(await seite.evaluate(ausmessen), `${f.id} (${name}) als ${geraet} bei ${breite}`).toMatchObject({ ueberlauf: [], ueberlappung: [], ausserhalb: [] });
        }
      }
      expect(fehler).toEqual([]);
    } finally {
      await s.schliessen();
    }
  }
  // Ein Abstand schiebt nur und hat keine eigene Fläche.
  gezeichnet.delete('');
  expect([...new Set([...gezeichnet, 'abstand'])].sort()).toEqual([...new Set([...typVon.values(), 'abstand'])].sort());
});

it('blueprint.html zeigt nach „Passt so“ das Blatt Gestaltung mit, ohne Server', { timeout: 60_000 }, async () => {
  const s = await studioStarten();
  try {
    const { url } = await s.oeffnen({ vorhaben, idee });
    const erste = s.runde(gestaltungsrunde1);
    await rundeAngezeigt(url, 1);
    const melden = (pfad: string, daten: unknown) => fetch(new URL(pfad, url), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(daten) });
    await melden('/abschicken', abgabe(1, { g1: 'ruhig' }));
    await erste;
    const abschluss = s.abschluss({ runde: 2, entscheidungen: [], baum: baumMitGestaltung, entwurf: entwurfMitGestaltung, abschluss: true });
    await rundeAngezeigt(url, 2);
    await melden('/passt-so', { runde: 2 });
    await abschluss;

    const seite = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    seite.setDefaultTimeout(30_000);
    const fehler: string[] = [];
    seite.on('pageerror', (e) => fehler.push(e.message));
    const anfragen: string[] = [];
    seite.on('request', (anfrage) => anfragen.push(anfrage.url()));
    const datei = pathToFileURL(join(s.repo, 'docs', 'blueprints', 'team-einladungen', 'blueprint.html')).href+'?view=storyboard';
    await seite.goto(datei);
    await seite.getByRole('tablist', { name: 'Blätter' }).getByRole('tab', { name: 'Gestaltung' }).click();
    await seite.locator('.gestaltung .rahmen .gestaltet [data-baustein="s1btn"]').waitFor();
    expect(await stilblatt(seite)).toContain('stimmung: Ruhig (entschieden)');
    expect(await seite.locator('.stilblatt .farben i').count()).toBe(4);
    expect((await aussehen(seite)).farbe).toBe('rgb(47, 91, 234)');
    // Auch der Geräte-Umschalter geht ohne Server.
    await seite.getByRole('group', { name: 'Gerät' }).getByRole('button', { name: 'Beide' }).click();
    expect(await seite.locator('.gestaltung .rahmen').evaluateAll((alleRahmen) => alleRahmen.map((r) => r.getAttribute('data-art')))).toEqual(['browser', 'handy']);
    expect(anfragen).toEqual([datei]);
    expect(fehler).toEqual([]);
  } finally {
    await s.schliessen();
  }
});

it('Geräte-Umschalter: zeigt dasselbe Fenster für Handy, Desktop oder beide, ohne den Stand zu berühren; hell wie dunkel', { timeout: 90_000 }, async () => {
  for (const farbschema of ['light', 'dark'] as const) {
    const { s, seite, fehler } = await mitRunde(gestaltungsrunde1, { farbschema });
    try {
      const gemeldet: string[] = [];
      seite.on('request', (anfrage) => anfrage.method() === 'POST' && gemeldet.push(anfrage.url()));
      const schalter = seite.getByRole('group', { name: 'Gerät' });
      const gedrueckt = () => schalter.locator('[aria-pressed=true]').allTextContents();
      const fenster = () =>
        seite.locator('.gestaltung .rahmen').evaluateAll((alleRahmen) =>
          alleRahmen.map((rahmen) => {
            const stueck = rahmen.querySelector('.gestaltet') as HTMLElement;
            return { art: rahmen.getAttribute('data-art'), geraet: stueck.dataset.geraet ?? null, breite: Math.round(stueck.getBoundingClientRect().width), knopf: stueck.querySelector('[data-baustein="s1btn"]')?.textContent };
          }),
        );
      expect(await schalter.getByRole('button').allTextContents()).toEqual(['Wie entworfen', 'Handy', 'Desktop', 'Beide']);
      expect(await gedrueckt()).toEqual(['Wie entworfen']);
      expect(await fenster()).toMatchObject([{ art: 'browser', geraet: null, knopf: 'Einladen' }]);

      // Handy: dieselben Bausteine und Gestaltungswerte im Rahmen eines Handys, schmal angeordnet.
      const entworfen = await aussehen(seite);
      await schalter.getByRole('button', { name: 'Handy' }).click();
      expect(await gedrueckt()).toEqual(['Handy']);
      const handy = await fenster();
      expect(handy).toMatchObject([{ art: 'handy', geraet: 'handy', knopf: 'Einladen' }]);
      expect(handy[0]!.breite).toBeLessThan(360);
      expect(await aussehen(seite)).toMatchObject({ farbe: entworfen.farbe, grund: entworfen.grund, schrift: entworfen.schrift, kanten: entworfen.kanten });
      expect(await seite.evaluate(ausmessen), `Handy, ${farbschema}`).toMatchObject({ ueberlauf: [], ueberlappung: [], ausserhalb: [] });

      // Beide: Desktop und Handy nebeneinander; die Vorschau einer Option wirkt in beiden.
      await schalter.getByRole('button', { name: 'Beide' }).click();
      expect((await fenster()).map((f) => [f.art, f.geraet])).toEqual([['browser', 'desktop'], ['handy', 'handy']]);
      expect(await seite.evaluate(ausmessen), `Beide, ${farbschema}`).toMatchObject({ ueberlauf: [], ueberlappung: [], ausserhalb: [] });
      await seite.getByRole('button', { name: 'Warm' }).hover();
      await seite.locator('.gestaltung[data-vorschau]').waitFor();
      expect(await seite.locator('.gestaltung .rahmen .gestaltet').evaluateAll((stuecke) => stuecke.map((el) => (el as HTMLElement).dataset.kanten))).toEqual(['rund', 'rund']);
      expect(await seite.evaluate(ausmessen), `Beide mit Vorschau, ${farbschema}`).toMatchObject({ ueberlauf: [], ueberlappung: [], ausserhalb: [] });
      await seite.mouse.move(700, 200);

      // Die Bildkacheln zeigen das Fenster weiter wie entworfen, und der Server erfährt vom Umschalten nichts.
      expect(await seite.locator('.bildkachel .gestaltet').evaluateAll((stuecke) => stuecke.map((el) => (el as HTMLElement).dataset.geraet ?? null))).toEqual([null, null, null, null]);
      await schalter.getByRole('button', { name: 'Desktop' }).click();
      expect(await fenster()).toMatchObject([{ art: 'browser', geraet: 'desktop' }]);
      expect(gemeldet).toEqual([]);
      expect(fehler).toEqual([]);
    } finally {
      await s.schliessen();
    }
  }
});

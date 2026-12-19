// Nahtstelle 2, Ticket #25: die Produktskizze als annotiertes Storyboard im echten Browser, mit dem Beispiel-Vorhaben
// „Werkstatt“. Geprüft wird, was sich messen lässt: Jeder Bausteintyp wird gezeichnet, kein Text ragt aus seinem Baustein,
// nichts überlappt, nichts ragt aus seinem Fenster, und keine Leitlinie streicht fremden Text durch. Die Optik selbst
// ist von Hand auf Bildschirmfotos geprüft. Braucht ein installiertes Google Chrome.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { alle, blattVon } from '../seite/bausteine.js';
import { BAUSTEINTYPEN } from '../src/bausteine.js';
import { alterStand } from './fixtures/alter-stand.js';
import { entwurf, idee, runde, vorhaben, vorrunde, vorrundeAntworten } from './fixtures/werkstatt.js';
import { runde2 } from './fixtures/team-einladungen.js';
import { abgabe, leererOrdner, rundeAngezeigt, studioStarten } from './testumgebung.js';

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
}, 60_000);
afterAll(async () => {
  await browser?.close();
}, 30_000);

/** Das Studio mit dem Beispiel-Vorhaben in Runde 2: Die Vorrunde steht in Tusche, die Frontier in Bleistift. */
async function werkstatt(breite: number) {
  const s = await studioStarten();
  const { url } = await s.oeffnen({ vorhaben, idee });
  const erste = s.runde(vorrunde);
  await rundeAngezeigt(url, 1);
  await fetch(new URL('/abschicken', url), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(abgabe(1, vorrundeAntworten)),
  });
  await erste;
  s.runde(runde).catch(() => {}); // bleibt bis zum Aufräumen offen
  const seite = await browser.newPage({ viewport: { width: breite, height: 900 }, reducedMotion: 'reduce' });
  seite.setDefaultTimeout(8_000);
  const fehler: string[] = [];
  seite.on('pageerror', (e) => fehler.push(e.message));
  await seite.goto(url+'?view=storyboard&mode=direct');
  await seite.getByText('Runde 2 ·').waitFor();
  return { s, seite, fehler };
}

/** Wartet, bis das Blatt mit seinen Leitlinien steht, auch nach einer neuen Breite. */
async function blattZeigen(seite: Page, name: 'Screens' | 'Architektur') {
  await seite.getByRole('tablist', { name: 'Blätter' }).getByRole('tab', { name }).click();
  await seite.locator(name === 'Screens' ? '.bogen.storyboard[data-leitlinien]' : '.bogen.zeitleiste[data-leitlinien]').waitFor();
  await seite.evaluate(() => document.fonts.ready);
  await seite.evaluate(() => new Promise((fertig) => requestAnimationFrame(() => requestAnimationFrame(fertig))));
}

/**
 * Misst das sichtbare Blatt aus, wie pruefen.mjs beim Prototyp: Texte, die aus ihrem Kasten laufen; Stücke, die sich
 * überlappen; Stücke außerhalb ihres Rahmens; Leitlinien, die fremden Text durchstreichen.
 */
function ausmessen() {
  const bogen = document.querySelector('#skizze .bogen');
  if (!bogen) throw new Error('kein Blatt');
  const beschreibung = (el: Element) => `${el.getAttribute('data-baustein') ?? el.className} »${(el.textContent ?? '').trim().slice(0, 40)}«`;
  const ueberlauf: string[] = [];
  const ueberlappung: string[] = [];
  const ausserhalb: string[] = [];
  const durchgestrichen: string[] = [];

  const texte = [...bogen.querySelectorAll('.t')].filter((el) => el.getClientRects().length);
  for (const el of texte) {
    const stil = getComputedStyle(el);
    // Ein Satzteil fließt in seinem Absatz; ein gekürzter Text (…) ist gewollt abgeschnitten.
    if (stil.display === 'inline' || stil.textOverflow === 'ellipsis') continue;
    if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) {
      ueberlauf.push(`${beschreibung(el)} ${el.scrollWidth}/${el.clientWidth} ${el.scrollHeight}/${el.clientHeight}`);
    }
  }

  const sichtbar = (sel: string) =>
    [...bogen.querySelectorAll(sel)].map((el) => ({ el, r: el.getBoundingClientRect() })).filter((x) => x.r.width > 0 && x.r.height > 0);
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
  for (const { el, r } of stuecke) {
    const rahmen = el.parentElement?.closest('[data-rahmen]')?.getBoundingClientRect();
    if (rahmen && (r.left < rahmen.left - 1 || r.right > rahmen.right + 1 || r.top < rahmen.top - 1 || r.bottom > rahmen.bottom + 1)) ausserhalb.push(beschreibung(el));
  }
  const rahmen = sichtbar('[data-rahmen]');
  for (let i = 0; i < rahmen.length; i++) {
    for (let j = i + 1; j < rahmen.length; j++) {
      const [a, b] = [rahmen[i]!, rahmen[j]!];
      if (!a.el.contains(b.el) && !b.el.contains(a.el) && schneiden(a.r, b.r)) ueberlappung.push(`Rahmen ${beschreibung(a.el)} × ${beschreibung(b.el)}`);
    }
  }

  // Jede Zeile jedes Textes als Rechteck; eine Linie darf nur durch den Text ihres eigenen Teils und ihrer Notiz laufen.
  const zeilen = texte.flatMap((el) => {
    const bereich = document.createRange();
    bereich.selectNodeContents(el);
    return [...bereich.getClientRects()].filter((r) => r.width > 1 && r.height > 1).map((r) => ({ el, r }));
  });
  let linien = 0;
  for (const linie of bogen.querySelectorAll('.leitlinien path.leitlinie:not(.unterstrich)')) {
    linien++;
    const svg = linie.closest('svg')!.getBoundingClientRect();
    const punkte = [...(linie.getAttribute('d') ?? '').matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [svg.left + Number(m[1]), svg.top + Number(m[2])] as const);
    const ziel = [...bogen.querySelectorAll('[data-baustein]')].find((el) => el.getAttribute('data-baustein') === linie.getAttribute('data-ziel'));
    const getroffen = new Set<Element>();
    for (let i = 0; i < punkte.length - 1; i++) {
      const [[x1, y1], [x2, y2]] = [punkte[i]!, punkte[i + 1]!];
      const schritte = Math.ceil(Math.hypot(x2 - x1, y2 - y1));
      for (let n = 0; n <= schritte; n++) {
        const [x, y] = [x1 + ((x2 - x1) * n) / Math.max(1, schritte), y1 + ((y2 - y1) * n) / Math.max(1, schritte)];
        for (const { el, r } of zeilen) {
          if (x > r.left + 1 && x < r.right - 1 && y > r.top + 1 && y < r.bottom - 1) getroffen.add(el);
        }
      }
    }
    for (const el of getroffen) {
      if (ziel && (ziel.contains(el) || el.contains(ziel))) continue;
      durchgestrichen.push(`Linie von ${linie.getAttribute('data-ziel')} durch ${beschreibung(el)}`);
    }
  }
  return { stuecke: stuecke.length, texte: texte.length, linien, notizen: bogen.querySelectorAll('.notiz').length, ueberlauf, ueberlappung, ausserhalb, durchgestrichen };
}

describe('Produktskizze als Storyboard', () => {
  // 1440 und 820 sind die Breiten aus dem Ticket; bei 1720 ohne Seitenleiste stehen die Schritte in zwei Spalten.
  it.each([
    [1440, false],
    [820, false],
    [1720, true],
  ])('bei %i px Breite ragt kein Text aus seinem Baustein, nichts überlappt, und keine Leitlinie streicht Text durch', { timeout: 90_000 }, async (breite, ohneSeitenleiste) => {
    const { s, seite, fehler } = await werkstatt(breite);
    try {
      if (ohneSeitenleiste) {
        await seite.getByRole('button', { name: 'Steckbrief', expanded: true }).click();
        // Die Seitenleiste fährt in einer Viertelsekunde zu; gemessen wird die Breite danach, keine dazwischen.
        await seite.waitForFunction(() => !document.querySelector('.seitenleiste')?.getAnimations().length);
      }
      for (const blatt of ['Screens', 'Architektur'] as const) {
        await blattZeigen(seite, blatt);
        const messung = await seite.evaluate(ausmessen);
        expect(messung, `${blatt} bei ${breite}`).toMatchObject({ ueberlauf: [], ueberlappung: [], ausserhalb: [], durchgestrichen: [] });
        // Von jedem Teil mit Entscheidung führt eine Linie zu einer Notiz am Rand.
        expect(messung.linien, blatt).toBeGreaterThanOrEqual(messung.notizen);
        expect(messung.notizen, blatt).toBeGreaterThan(10);
      }
      // Auch mit der Vorschau einer Option und mit einer gewählten Option bleibt alles an seinem Platz.
      await blattZeigen(seite, 'Screens');
      await seite.getByRole('button', { name: 'Auch Barcodes scannen' }).hover();
      await seite.locator('[data-baustein="imp_scan"][data-darstellung="vorschau"]').waitFor();
      expect(await seite.evaluate(ausmessen), `Vorschau bei ${breite}`).toMatchObject({ ueberlauf: [], ueberlappung: [], ausserhalb: [], durchgestrichen: [] });
      await seite.getByRole('button', { name: 'Auch Barcodes scannen' }).click();
      await seite.locator('[data-baustein="imp_scan"][data-darstellung="gewaehlt"]').waitFor();
      await seite.mouse.move(breite / 2, 300);
      expect(await seite.evaluate(ausmessen), `Gewählt bei ${breite}`).toMatchObject({ ueberlauf: [], ueberlappung: [], ausserhalb: [], durchgestrichen: [] });
      expect(fehler).toEqual([]);
    } finally {
      await s.schliessen();
    }
  });

  it('holt mit der Fragekarte die Teile ihrer Entscheidung ins Bild und zeigt dort die Vorschau einer Option in Rotstift', { timeout: 60_000 }, async () => {
    const { s, seite, fehler } = await werkstatt(1440);
    try {
      /** Wie viel von einem Teil im sichtbaren Ausschnitt der Skizze liegt, von 0 bis 1. */
      const imBild = (id: string) =>
        seite.evaluate((kennung) => {
          const rahmen = document.getElementById('skizze')!.getBoundingClientRect();
          const r = document.querySelector(`[data-baustein="${kennung}"]`)!.getBoundingClientRect();
          return Math.max(0, Math.min(r.bottom, rahmen.bottom) - Math.max(r.top, rahmen.top)) / r.height;
        }, id);
      // Die erste Fragekarte der Runde betrifft den Materialimport in Schritt 9, weit unten im Storyboard.
      await seite.getByRole('heading', { level: 2, name: 'Material aus CSV einlesen?' }).waitFor();
      await expect.poll(() => imBild('imp_teile')).toBe(1);

      // Die zweite Option bringt einen Knopf im Fenster und einen Kasten in der Architektur dazu.
      await seite.getByRole('button', { name: 'Auch Barcodes scannen' }).hover();
      const knopf = seite.locator('[data-baustein="imp_scan"]');
      await knopf.waitFor();
      expect(await knopf.getAttribute('data-darstellung')).toBe('vorschau');
      expect(await imBild('imp_scan')).toBe(1);
      expect(await seite.locator('.notiz[data-entscheidung="d40"][data-darstellung="vorschau"]').count()).toBe(1);
      expect(await seite.getByRole('tab', { name: 'Architektur' }).getAttribute('data-vorschau')).toBe('true');
      // Was die Option nicht berührt, bleibt, wie es war: der Abschnitt drumherum in Bleistift.
      expect(await seite.locator('[data-baustein="imp_teile"]').getAttribute('data-darstellung')).toBe('entwurf');
      await seite.mouse.move(700, 300);
      await knopf.waitFor({ state: 'detached' });

      // Ändert eine Option nur einen Kasten selbst, bleibt, was in ihm steckt, wie es war.
      await seite.keyboard.press('ArrowRight');
      await seite.getByRole('heading', { level: 2, name: 'Material für 8 € anbieten?' }).waitFor();
      await seite.getByRole('button', { name: 'Vier Schläuche für 14 €' }).hover();
      await seite.locator('[data-baustein="paket_karte"][data-darstellung="vorschau"]').waitFor();
      expect(await seite.locator('[data-baustein="paket_karte"]').textContent()).toContain('14 €');
      expect(await seite.locator('[data-baustein="paket_karte/punkt1"]').getAttribute('data-darstellung')).toBe('entwurf');
      expect(await seite.locator('[data-baustein="paket_gratis"]').getAttribute('data-darstellung')).toBe('entschieden');
      expect(fehler).toEqual([]);
    } finally {
      await s.schliessen();
    }
  });

  it('zeichnet jeden Bausteintyp des Vokabulars; Schritte tragen Nummer, Titel und einen Satz, Stufen ihre Zeit', { timeout: 60_000 }, async () => {
    const { s, seite, fehler } = await werkstatt(1440);
    try {
      const ersterJeTyp = new Map<string, { id: string; blatt: string }>();
      for (const { baustein, wurzel } of alle(entwurf.bausteine)) {
        if (!ersterJeTyp.has(baustein.typ)) ersterJeTyp.set(baustein.typ, { id: baustein.id, blatt: blattVon(wurzel) ?? '' });
      }
      // Das Beispiel-Vorhaben enthält jeden Typ, den das Schema kennt.
      expect([...ersterJeTyp.keys()].sort()).toEqual(Object.keys(BAUSTEINTYPEN).sort());

      for (const blatt of ['Screens', 'Architektur'] as const) {
        await blattZeigen(seite, blatt);
        for (const [typ, { id, blatt: seins }] of ersterJeTyp) {
          if (seins !== blatt.toLowerCase()) continue;
          const groesse = await seite.locator(`[data-baustein="${id}"]`).first().boundingBox();
          // Ein Abstand schiebt nur und darf deshalb ohne Breite sein.
          if (typ === 'abstand') expect(groesse, typ).not.toBeNull();
          else expect(groesse?.width, typ).toBeGreaterThan(0);
        }
      }

      await blattZeigen(seite, 'Screens');
      const schritte = await seite.locator('.schritt').evaluateAll((alleSchritte) =>
        alleSchritte.slice(0, 2).map((el) => [...el.querySelectorAll('.schritt-kopf .t')].map((t) => t.textContent)),
      );
      expect(schritte).toEqual([
        ['1', 'Termin anfragen', 'Eine Besucherin gibt an, was sie zur Reparatur mitbringt.'],
        ['2', 'Das Team bespricht die Anfrage', 'Die Werkstatt prüft, welches Werkzeug sie für das Fahrrad braucht.'],
      ]);
      // Am Rand steht die Entscheidung mit Kennung und Kurzname; entschieden in Tusche, an der Frontier in Bleistift.
      const notiz = (id: string) => seite.locator(`.schritt .notiz[data-entscheidung="${id}"]`).first();
      expect(await notiz('d24').locator('.t').allTextContents()).toEqual(['d24', 'Reine Web-App']);
      expect(await notiz('d24').getAttribute('data-darstellung')).toBe('entschieden');
      expect(await notiz('d42').getAttribute('data-darstellung')).toBe('entwurf');
      // Nennt ein Schritt selbst eine Entscheidung, führt die Linie von seinem Titel zur Notiz; sein Fenster teilt sie.
      expect(await seite.locator('.schritt[data-baustein="import"] .notiz[data-entscheidung="d36"]').count()).toBe(1);
      expect(await seite.locator('.schritt[data-baustein="import"] .leitlinie[data-entscheidung="d36"]').evaluateAll((linien) => linien.map((l) => l.getAttribute('data-ziel')))).toEqual(['import', 'w_import']);
      // Das Fenster passt zum Produkt: Browser, Meeting-App, Handy, Terminal.
      for (const [id, art] of [['w_start', 'browser'], ['w_chat', 'meeting'], ['w_handy', 'handy'], ['w_terminal', 'terminal']]) {
        expect(await seite.locator(`[data-baustein="${id}"]`).getAttribute('class')).toContain(`art-${art}`);
      }

      // Die freie Grafik (ADR 0006) steht nur in ihrem Rahmen: festes Seitenverhältnis, und was darüber hinausginge, ist
      // abgeschnitten. Gezeichnet ist sie aus geprüften Formen; ihre Farben kommen aus den Farbrollen, hier in Bleistift.
      const grafik = await seite.locator('[data-baustein="plan_raum"]').evaluate((figur) => {
        const rahmen = figur.querySelector('.k-grafikrahmen')!;
        const [r, bild] = [rahmen.getBoundingClientRect(), rahmen.querySelector('svg')!.getBoundingClientRect()];
        const stil = getComputedStyle(rahmen);
        const fuellung = (klasse: string) => getComputedStyle(rahmen.querySelector(klasse)!).fill;
        return {
          verhaeltnis: Math.round((r.width / r.height) * 100) / 100,
          bildImRahmen: bild.left >= r.left - 1 && bild.right <= r.right + 1 && bild.top >= r.top - 1 && bild.bottom <= r.bottom + 1,
          beschnitten: `${stil.overflow} ${getComputedStyle(rahmen.querySelector('svg')!).overflow}`,
          formen: [...rahmen.querySelectorAll('svg *')].map((el) => el.tagName).filter((tag, i, alle) => alle.indexOf(tag) === i).sort(),
          fremdes: rahmen.querySelectorAll('script, style, image, use, foreignObject, a, [style], [id], [href]').length,
          attribute: [...new Set([...rahmen.querySelectorAll('svg *')].flatMap((el) => el.getAttributeNames()))].sort(),
          akzentWieStrich: fuellung('.gf-akzent') === getComputedStyle(rahmen.querySelector('svg')!).stroke,
          unterschrift: figur.querySelector('figcaption')?.textContent,
        };
      });
      expect(grafik).toEqual({
        verhaeltnis: 1.5,
        bildImRahmen: true,
        beschnitten: 'hidden hidden',
        formen: ['circle', 'g', 'path', 'rect', 'text'],
        fremdes: 0,
        attribute: ['class', 'cx', 'cy', 'd', 'font-size', 'height', 'r', 'rx', 'stroke-width', 'text-anchor', 'width', 'x', 'y'],
        akzentWieStrich: true,
        unterschrift: 'Werkbank mit sechs Plätzen und Kamera am Kopfende',
      });
      // Auch die Seite prüft: Aus einem Text, der die Prüfung nicht besteht (etwa in einem von Hand geänderten Stand),
      // entsteht keine Zeichnung, und nichts davon gelangt als Markup in die Seite.
      const boese = await seite.evaluate(async () => {
        // Als Text, damit der Browser das Modul der Seite lädt und nicht der Testlauf es umschreibt.
        const laden = new Function('adresse', 'return import(adresse)') as (adresse: string) => Promise<unknown>;
        const { grafikZeichnen } = (await laden('/grafik.js')) as { grafikZeichnen: (text: unknown, titel: string) => SVGElement | null };
        const versuche = [
          '<svg viewBox="0 0 10 10"><script>window.gekapert = true</script></svg>',
          '<svg viewBox="0 0 10 10" onload="window.gekapert = true"><circle r="1"/></svg>',
          '<svg viewBox="0 0 10 10"><image href="x" onerror="window.gekapert = true"/></svg>',
          '<img src=x onerror="window.gekapert = true">',
        ];
        const gut = grafikZeichnen('<svg viewBox="0 0 10 10"><text x="1" y="5">&lt;img src=x onerror=&quot;window.gekapert = true&quot;&gt;</text></svg>', 'Probe');
        document.body.append(gut ?? '');
        const ergebnis = { abgelehnt: versuche.map((text) => grafikZeichnen(text, 'Probe')), kinderImText: gut?.querySelector('text')?.childElementCount, text: gut?.textContent };
        gut?.remove();
        await new Promise((fertig) => setTimeout(fertig, 50));
        return { ...ergebnis, gekapert: 'gekapert' in window };
      });
      expect(boese).toEqual({ abgelehnt: [null, null, null, null], kinderImText: 0, text: '<img src=x onerror="window.gekapert = true">', gekapert: false });

      await blattZeigen(seite, 'Architektur');
      // Stufe und Region, die selbst eine Entscheidung nennen, tragen deren Kennung in ihrer Beschriftung.
      expect(await seite.locator('.stufe-zeit').allTextContents()).toEqual(['vorher', '0 s', '+2 s', '+5 s', '+8 s', '≤ 60 s', '', 'live', 'bleibt', 'immerd29', 'live']);
      expect(await seite.locator('.region-marke').textContent()).toBe('WerkstattLager vor Ortd21');
      expect(fehler).toEqual([]);
    } finally {
      await s.schliessen();
    }
  });
});

it('öffnet einen Stand aus der Zeit vor dem Storyboard, ohne abzubrechen: ein Hinweis statt der alten Skizze, die nächste Runde zeichnet neu', { timeout: 60_000 }, async () => {
  const repo = await leererOrdner();
  const ordner = join(repo, 'docs/blueprints/team-einladungen');
  await mkdir(ordner, { recursive: true });
  await writeFile(join(ordner, 'blueprint.json'), JSON.stringify(alterStand));
  const s = await studioStarten({ repo });
  try {
    const { url, fortgesetzt } = await s.oeffnen({ vorhaben: alterStand.vorhaben, idee: alterStand.idee });
    expect(fortgesetzt).toBe(true);
    const seite = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    seite.setDefaultTimeout(8_000);
    const fehler: string[] = [];
    seite.on('pageerror', (e) => fehler.push(e.message));
    await seite.goto(url+'?view=storyboard&mode=direct');

    // Die alte Skizze mit Koordinaten zeichnet niemand mehr; Blätter, Gliederung und Steckbrief sind da.
    await seite.getByText('Diese Skizze stammt aus einer älteren Fassung. Sie erscheint mit der nächsten Runde neu.').waitFor();
    expect(await seite.locator('[data-baustein]').count()).toBe(0);
    expect(await seite.getByRole('tablist', { name: 'Blätter' }).getByRole('tab').allTextContents()).toEqual(['Screens', 'Architektur']);
    await seite.getByRole('navigation', { name: 'Entscheidungen' }).getByText('1/1', { exact: true }).waitFor();
    const zeile = seite.getByRole('complementary', { name: 'Seitenleiste' }).getByText('Alle Mitglieder laden ein, Eingeladene treten bei.');
    expect(await zeile.getAttribute('data-darstellung')).toBe('entschieden');
    await seite.getByRole('tab', { name: 'Architektur' }).click();
    await seite.getByText('Diese Skizze stammt aus einer älteren Fassung.').waitFor();

    // Mit der nächsten Runde liefert Claude die Skizze in der neuen Form.
    s.runde(runde2).catch(() => {});
    await seite.getByRole('heading', { level: 2, name: 'Wird die Rolle beim Einladen festgelegt?' }).waitFor();
    await seite.locator('[data-baustein="s2r"]').waitFor();
    expect(await seite.getByText('Diese Skizze stammt aus einer älteren Fassung').count()).toBe(0);
    expect(await seite.locator('[data-baustein="s1btn"]').getAttribute('data-darstellung')).toBe('entschieden');
    expect(fehler).toEqual([]);
  } finally {
    await s.schliessen();
    await rm(repo, { recursive: true, force: true });
  }
});

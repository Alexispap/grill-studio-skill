// Nahtstelle 2, Ticket #13: die echte Seite im schmalen Browser-Bereich neben dem Chat, zusammen mit dem Studio-Server.
// Unter etwa 900 px schrumpft die Gliederung zu einer Punktleiste (docs/konzept.md, „Später entschieden“), damit die
// Produktskizze das größte Element bleibt. Geprüft wird, dass alles bedienbar bleibt, nicht die Optik.
// Braucht ein installiertes Google Chrome (oder Chromium über `npx playwright install chromium`).
import { chromium, type Browser, type Locator } from 'playwright-core';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { gestaltungsrunde1, idee, runde1, vorhaben } from './fixtures/team-einladungen.js';
import { studioStarten } from './testumgebung.js';

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
}, 60_000);
afterAll(async () => {
  await browser?.close();
}, 30_000);

/** Fläche eines Bereichs auf dem Bildschirm in Quadratpixeln; 0, wenn er nicht zu sehen ist. */
async function flaeche(bereich: Locator) {
  const box = await bereich.boundingBox();
  return box ? box.width * box.height : 0;
}

it('Hochformat: Beschriftungen, Fragen und Skizze bleiben nach Verkleinern und Neuladen benutzbar', { timeout: 60_000 }, async () => {
  const s = await studioStarten();
  const seite = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  seite.setDefaultTimeout(5000);
  try {
    const { url } = await s.oeffnen({ vorhaben, idee });
    const runde = structuredClone(gestaltungsrunde1);
    runde.entwurf.bausteine[0]!.kinder![0]!.art = 'handy';
    runde.entscheidungen[0]!.optionen[0]!.name = 'Etwas verloren?';
    const ergebnis = s.runde(runde);
    ergebnis.catch(() => {});
    await seite.goto(url+'?view=storyboard&mode=direct');
    const name = seite.locator('.kachel.empfohlen > .name');
    const leiste = seite.locator('#seitenleiste');
    const knopf = seite.locator('#umschalter');
    await name.waitFor();
    await leiste.waitFor();
    for (const width of [1440, 1000, 390, 320]) {
      await seite.setViewportSize({ width, height: 760 });
      if (width <= 1000) await leiste.waitFor({ state: 'hidden' });
      await seite.evaluate(() => document.fonts.ready);
      // Das Fragezeichen stand selbst bei 1440 px allein in einer dritten Zeile.
      expect(await name.evaluate((el) => {
        const wort = document.createRange();
        wort.selectNodeContents(el);
        wort.setStart(el.firstChild!, 'Etwas '.length);
        return wort.getClientRects().length;
      }), `Wortumbruch bei ${width}`).toBe(1);
      expect(await seite.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      expect(await knopf.evaluate((el) => el.getBoundingClientRect().right)).toBeLessThanOrEqual(width);
      expect(await seite.locator('#skizze').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      if (width === 1000) await knopf.click();
    }

    await seite.setViewportSize({ width: 390, height: 740 });
    await seite.reload();
    await name.waitFor();
    expect(await knopf.getAttribute('aria-expanded')).toBe('false');
    await knopf.click();
    await leiste.getByText(idee).waitFor();
    await knopf.click();
    await leiste.waitFor({ state: 'hidden' });
    await seite.getByRole('tab', { name: 'Screens' }).click();
    const handy = seite.locator('.bild > .art-handy').first();
    expect((await handy.boundingBox())!.width).toBeGreaterThanOrEqual(260);
    await seite.locator('.schritt .notiz').first().waitFor();
    await seite.getByRole('tab', { name: 'Architektur' }).click();
    await seite.locator('.stufe .notiz').first().waitFor();
    expect(await seite.locator('#skizze').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);

    await seite.setViewportSize({ width: 390, height: 420 });
    await seite.getByRole('button', { name: 'Mehr' }).click();
    expect((await seite.locator('#skizze').boundingBox())!.height).toBeGreaterThan(70);
    await seite.getByRole('button', { name: 'Eigene Antwort' }).click();
    const feld = seite.getByRole('textbox', { name: 'Eigene Antwort' });
    expect((await feld.boundingBox())!.width).toBeGreaterThan(120);
    await feld.fill('Eigene Farbe');
    await seite.getByRole('button', { name: 'Übernehmen' }).click();
    expect((await ergebnis).antworten).toEqual([{ entscheidung: 'g1', eigeneAntwort: 'Eigene Farbe' }]);
  } finally {
    await seite.close();
    await s.schliessen();
  }
});

it('schmal schrumpft die Gliederung zur Punktleiste; Skizze bleibt das größte Element, Gliederung, Fragekarte und Seitenleiste bleiben bedienbar', { timeout: 60_000 }, async () => {
  const s = await studioStarten();
  try {
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await browser.newPage({ viewport: { width: 820, height: 900 } });
    seite.setDefaultTimeout(5_000);
    await seite.goto(url+'?view=storyboard&mode=direct');
    const gliederung = seite.getByRole('navigation', { name: 'Entscheidungen' });
    const skizze = seite.locator('#skizze');
    const dock = seite.locator('#dock');
    const leiste = seite.getByRole('complementary', { name: 'Seitenleiste' });
    const umschalter = seite.getByRole('button', { name: 'Steckbrief', exact: true });
    const eintrag = (kurz: string) => gliederung.getByRole('listitem').filter({ hasText: kurz });
    // Der Knopf eines Punkts heißt für Bildschirmleser „Zustand Name“, etwa „An der Frontier Erster Screen“.
    const punkt = (kurz: string) => eintrag(kurz).getByRole('button', { name: kurz });
    const zustand = (kurz: string) => eintrag(kurz).getByRole('img').getAttribute('aria-label');
    /** Steht der Name einer Entscheidung lesbar in der Gliederung, oder nennt ihn nur der Tooltip? */
    const ausgeschrieben = async (kurz: string) => ((await gliederung.getByText(kurz, { exact: true }).boundingBox())?.width ?? 0) > 20;
    const frage = (text: string) => seite.getByRole('heading', { level: 2, name: text, exact: true }).waitFor();
    const kachel = (name: string) => seite.getByRole('button', { name, exact: false });
    const hervorgehoben = () => seite.locator('[data-baustein][data-hervorgehoben]').evaluateAll((alle) => alle.map((b) => b.getAttribute('data-baustein')));
    const tooltip = seite.getByRole('tooltip');

    s.runde(runde1).catch(() => {});
    await frage('Wer darf einladen?');

    // Punktleiste: je Entscheidung nur ihr Symbol mit dem Zustand, darüber der Zähler. Die Namen stehen nicht mehr da,
    // Bildschirmleser lesen sie weiter vor.
    expect((await gliederung.boundingBox())?.width).toBeLessThanOrEqual(60);
    await gliederung.getByText('0/8', { exact: true }).waitFor();
    expect(await gliederung.getByRole('listitem').count()).toBe(8);
    expect(await ausgeschrieben('Wer lädt ein')).toBe(false);
    expect(await zustand('Einladungsweg')).toBe('An der Frontier');
    expect(await zustand('Rolle')).toBe('Offen');
    expect(await gliederung.locator('[aria-current="true"]').getAttribute('data-entscheidung')).toBe('d1');

    // Die Produktskizze ist das größte Element, neben Gliederung und Fragekarte; nichts ragt seitlich heraus.
    const skizzeFlaeche = await flaeche(skizze);
    expect(skizzeFlaeche).toBeGreaterThan(await flaeche(dock));
    expect(skizzeFlaeche).toBeGreaterThan(await flaeche(gliederung));
    expect(await seite.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(820);

    // Fährt man über einen Punkt, nennt der Tooltip die Entscheidung und ihre Teile der Skizze leuchten auf.
    await eintrag('Wer lädt ein').hover();
    expect(await tooltip.innerText()).toBe('Wer lädt ein\nAn der Frontier');
    expect(await hervorgehoben()).toEqual(['s1btn', 's1note']);
    await eintrag('Rolle').hover();
    // Seit #10 nennt der Tooltip einer offenen Entscheidung auch, worauf sie wartet.
    expect(await tooltip.innerText()).toBe('Rolle\nOffen · wartet auf Wer lädt ein');

    // Ein Klick auf einen Punkt springt zur Fragekarte seiner Entscheidung.
    await punkt('Erster Screen').click();
    await frage('Was sieht die eingeladene Person zuerst?');
    expect(await gliederung.locator('[aria-current="true"]').getAttribute('data-entscheidung')).toBe('d5');

    // Per Tastatur: Wer mit Tab auf einen Punkt kommt, bekommt den Namen ebenfalls als Tooltip; Enter springt.
    await seite.mouse.move(400, 300);
    await punkt('Wer lädt ein').focus();
    await seite.keyboard.press('Tab');
    expect(await tooltip.innerText()).toBe('Einladungsweg\nAn der Frontier');
    await seite.keyboard.press('Enter');
    await frage('Wie kommt die Einladung an?');

    // Die Fragekarte liegt ganz im Bild und lässt sich beantworten; die Gliederung zählt mit.
    for (const option of await seite.getByRole('group', { name: 'Optionen' }).getByRole('button').all()) {
      const box = await option.boundingBox();
      expect(box && box.x + box.width).toBeLessThanOrEqual(820);
      expect(box && box.y + box.height).toBeLessThanOrEqual(900);
    }
    await kachel('Einladungscode').click();
    await gliederung.getByText('0/7', { exact: true }).waitFor();

    // Die Seitenleiste startet eingeklappt und legt sich ausgeklappt über die Skizze, statt ihr Breite zu nehmen;
    // die Punktleiste bleibt daneben anklickbar.
    expect(await leiste.isVisible()).toBe(false);
    const skizzeBreite = (await skizze.boundingBox())?.width;
    await umschalter.click();
    await leiste.getByText(idee).waitFor();
    const leisteBox = await leiste.boundingBox();
    expect(leisteBox && leisteBox.x + leisteBox.width).toBeLessThanOrEqual(820);
    expect((await skizze.boundingBox())?.width).toBe(skizzeBreite);
    await leiste.getByRole('tab', { name: /Begriffe/ }).click();
    await leiste.getByText('Noch keine').waitFor();
    await punkt('Wer lädt ein').click();
    await frage('Wer darf einladen?');
    await umschalter.click();
    await leiste.waitFor({ state: 'hidden' });

    // Breit steht wieder die ganze Gliederung mit Namen da.
    await seite.setViewportSize({ width: 1440, height: 900 });
    expect((await gliederung.boundingBox())?.width).toBeGreaterThan(200);
    expect(await ausgeschrieben('Wer lädt ein')).toBe(true);
  } finally {
    await s.schliessen();
  }
});

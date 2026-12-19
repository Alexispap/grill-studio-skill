// Nahtstelle 2, Ticket #12: Dark Mode im echten Browser, mit dem Beispiel-Vorhaben „Werkstatt“. Die Seite folgt der
// Systemeinstellung: dunkel steht sie auf tiefem Tintenblau mit heller Tinte. Geprüft wird, was sich messen lässt: Das
// Papier ist dunkel und blau, die sechs Darstellungen der Legende haben unterscheidbare Farben, und jeder sichtbare Text
// hebt sich genug von seinem Grund ab (WCAG AA, 4,5:1). Hell bleibt, wie es war. Die Optik selbst ist von Hand auf
// Bildschirmfotos geprüft. Braucht ein installiertes Google Chrome.
import { chromium, type Browser, type Page } from 'playwright-core';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { idee, runde, vorhaben, vorrunde, vorrundeAntworten } from './fixtures/werkstatt.js';
import { abgabe, rundeAngezeigt, studioStarten } from './testumgebung.js';

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
}, 60_000);
afterAll(async () => {
  await browser?.close();
}, 30_000);

type Farbe = [rot: number, gruen: number, blau: number];

/** Das Studio mit dem Beispiel-Vorhaben in Runde 2: Die Vorrunde steht in Tusche, die Frontier in Bleistift. */
async function werkstatt(farbschema: 'light' | 'dark', breite = 1440) {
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
  const seite = await browser.newPage({ viewport: { width: breite, height: 900 }, reducedMotion: 'reduce', colorScheme: farbschema });
  seite.setDefaultTimeout(8_000);
  await seite.goto(url+'?view=storyboard&mode=direct');
  await seite.getByText('Runde 2 ·').waitFor();
  await seite.locator('.bogen[data-leitlinien]').waitFor();
  await seite.evaluate(() => document.fonts.ready);
  return { s, seite };
}

/** Relative Helligkeit nach WCAG, 0 (schwarz) bis 1 (weiß). */
function helligkeit([r, g, b]: Farbe) {
  const kanal = (wert: number) => (wert / 255 <= 0.03928 ? wert / 255 / 12.92 : ((wert / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * kanal(r) + 0.7152 * kanal(g) + 0.0722 * kanal(b);
}
const kontrast = (a: Farbe, b: Farbe) => {
  const [hell, dunkel] = [helligkeit(a), helligkeit(b)].sort((x, y) => y - x) as [number, number];
  return (hell + 0.05) / (dunkel + 0.05);
};
const abstand = (a: Farbe, b: Farbe) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Eine Farbe des ersten Elements zu `auswahl`, etwa der Grund des Papiers hinter der Produktskizze. */
const farbeVon = (seite: Page, auswahl: string, eigenschaft: 'backgroundColor' | 'color' = 'backgroundColor') =>
  seite.locator(auswahl).first().evaluate((el, e) => (getComputedStyle(el)[e].match(/[\d.]+/g) ?? []).slice(0, 3).map(Number), eigenschaft) as Promise<Farbe>;
const papier = (seite: Page) => farbeVon(seite, '.papier');

/** Die Texte einer Messung, die sich zu wenig von ihrem Grund abheben (unter 4,5:1), je einmal. */
const schwacheTexte = (texte: { text: string; farbe: number[]; grund: number[] }[]) => [
  ...new Set(
    texte
      .map((t) => ({ text: t.text, kontrast: kontrast(t.farbe as Farbe, t.grund as Farbe) }))
      .filter((t) => t.kontrast < 4.5)
      .map((t) => `»${t.text}« ${t.kontrast.toFixed(2)}`),
  ),
];

/**
 * Misst im Browser: die Strichfarbe je Darstellung der Legende und jeden sichtbaren Text mit seiner Farbe auf seinem
 * Grund. Der Grund ist, was die Flächen der Vorfahren übereinander ergeben; Deckkraft zählt mit.
 */
function farbenMessen() {
  const leinwand = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!leinwand) throw new Error('keine Leinwand');
  /** Jede CSS-Farbe (auch color-mix und rgba) als [r, g, b, deckkraft]. */
  const farbe = (css: string): [number, number, number, number] => {
    leinwand.clearRect(0, 0, 1, 1);
    leinwand.fillStyle = '#000';
    leinwand.fillStyle = css;
    leinwand.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = leinwand.getImageData(0, 0, 1, 1).data;
    return [r!, g!, b!, a! / 255];
  };
  const ueber = (oben: number[], unten: number[]) => [0, 1, 2].map((i) => oben[i]! * oben[3]! + unten[i]! * (1 - oben[3]!));
  /** Der Grund eines Elements: die Flächen von der Seite bis zu ihm übereinandergelegt. */
  const grundVon = (el: Element) => {
    const kette: Element[] = [];
    for (let e: Element | null = el; e; e = e.parentElement) kette.unshift(e);
    let grund = [255, 255, 255];
    for (const e of kette) grund = ueber(farbe(getComputedStyle(e).backgroundColor), grund);
    return grund;
  };
  const deckkraftVon = (el: Element) => {
    let deckkraft = 1;
    for (let e: Element | null = el; e; e = e.parentElement) deckkraft *= Number(getComputedStyle(e).opacity);
    return deckkraft;
  };

  const texte: { text: string; farbe: number[]; grund: number[] }[] = [];
  const lauf = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let knoten = lauf.nextNode(); knoten; knoten = lauf.nextNode()) {
    const el = knoten.parentElement;
    const text = (knoten.textContent ?? '').trim();
    if (!el || !text || el.closest('script,style')) continue;
    const kasten = el.getBoundingClientRect();
    // Nur für Bildschirmleser (1 px groß) oder gar nicht gezeichnet: kein Text, den jemand lesen muss.
    // Ganz durchsichtig zählt dazu, etwa eine Meldung, die wieder ausgeblendet ist.
    const deckkraft = deckkraftVon(el);
    if (kasten.width <= 1 || kasten.height <= 1 || getComputedStyle(el).visibility === 'hidden' || deckkraft === 0) continue;
    const grund = grundVon(el);
    const [r, g, b, a] = farbe(getComputedStyle(el).color);
    texte.push({ text: text.slice(0, 40), farbe: ueber([r, g, b, a * deckkraft], grund), grund });
  }
  const legende = Object.fromEntries(
    [...document.querySelectorAll('.legende [data-art]')].map((li) => [
      li.getAttribute('data-art') ?? '',
      farbe(getComputedStyle(li.querySelector('i')!).borderTopColor).slice(0, 3),
    ]),
  );
  return { texte, legende };
}

it('dunkel steht die Seite auf tiefem Tintenblau mit heller Tinte; alle Darstellungen bleiben unterscheidbar, alle Texte lesbar', { timeout: 60_000 }, async () => {
  const { s, seite } = await werkstatt('dark');
  try {
    // Papier: dunkel und deutlich blau. Die Schrift der Oberfläche ist hell.
    const [r, g, b] = await papier(seite);
    expect(helligkeit([r, g, b])).toBeLessThan(0.05);
    expect(b).toBeGreaterThan(r + 40);
    expect(helligkeit(await farbeVon(seite, '.frage', 'color'))).toBeGreaterThan(0.7);

    // Die Vorschau einer Option steht in Rotstift, eine gewählte Antwort als „Gewählt“ in der Skizze.
    const option = seite.getByRole('button', { name: 'Auch Barcodes scannen' });
    await option.hover();
    await seite.locator('[data-baustein="imp_scan"][data-darstellung="vorschau"]').waitFor();
    const mitVorschau = await seite.evaluate(farbenMessen);
    await option.click();
    await seite.locator('[data-baustein="imp_scan"][data-darstellung="gewaehlt"]').waitFor();
    await seite.mouse.move(700, 300);
    for (const blatt of ['Architektur', 'Screens']) {
      await seite.getByRole('tablist', { name: 'Blätter' }).getByRole('tab', { name: blatt }).click();
      await seite.locator(`.bogen.${blatt === 'Screens' ? 'storyboard' : 'zeitleiste'}[data-leitlinien]`).waitFor();
      const { texte, legende } = await seite.evaluate(farbenMessen);

      // Jeder sichtbare Text hebt sich von seinem Grund ab, in Skizze, Gliederung, Fragekarte und Legende.
      expect(schwacheTexte([...texte, ...mitVorschau.texte]), blatt).toEqual([]);

      // Die sechs Darstellungen: jede hebt sich vom Papier ab, keine zwei haben (fast) dieselbe Farbe.
      const arten = Object.keys(legende);
      expect(arten.sort()).toEqual(['bestand', 'entschieden', 'entwurf', 'gewaehlt', 'vorschau', 'zu-pruefen']);
      for (const art of arten) expect(kontrast(legende[art] as Farbe, [r, g, b]), art).toBeGreaterThan(art === 'bestand' ? 1.8 : 3);
      for (const a of arten) for (const c of arten) if (a < c) expect(abstand(legende[a] as Farbe, legende[c] as Farbe), `${a} / ${c}`).toBeGreaterThan(40);
    }

    // Auch die Seitenleiste liegt dunkel; ihr Steckbrief, ein Tooltip und eine Meldung sind lesbar.
    const leiste = seite.getByRole('complementary', { name: 'Seitenleiste' });
    if (!(await leiste.isVisible())) await seite.getByRole('button', { name: 'Steckbrief', exact: true }).click();
    await leiste.getByText(idee).waitFor();
    // Eine entschiedene Entscheidung wieder öffnen: Die Meldung sagt, dass sie in der nächsten Runde wiederkommt.
    const eintraege = seite.getByRole('navigation', { name: 'Entscheidungen' }).getByRole('listitem');
    await eintraege.first().click();
    await seite.locator('.meldung[data-sichtbar]').waitFor();
    await seite.waitForFunction(() => getComputedStyle(document.querySelector('.meldung')!).opacity === '1'); // eingeblendet
    await eintraege.nth(1).hover();
    await seite.getByRole('tooltip').waitFor();
    expect(schwacheTexte((await seite.evaluate(farbenMessen)).texte)).toEqual([]);
    expect(helligkeit(await farbeVon(seite, '.seitenleiste'))).toBeLessThan(0.05);

    // Schmal, mit der Punktleiste statt der Gliederung, gilt dasselbe.
    await seite.setViewportSize({ width: 820, height: 900 });
    await seite.mouse.move(500, 300);
    // Die Meldung von eben ist oben geprüft; hier soll sie nicht mitten im Ausblenden gemessen werden.
    await seite.waitForFunction(() => getComputedStyle(document.querySelector('.meldung')!).opacity === '0');
    expect(schwacheTexte((await seite.evaluate(farbenMessen)).texte), 'bei 820 px').toEqual([]);
  } finally {
    await s.schliessen();
  }
});

it('hell bleibt das warme Zeichenpapier mit dunkler Tusche', { timeout: 60_000 }, async () => {
  const { s, seite } = await werkstatt('light');
  try {
    expect(await papier(seite)).toEqual([244, 239, 228]);
    const { legende } = await seite.evaluate(farbenMessen);
    expect(legende).toEqual({
      entschieden: [29, 28, 34],
      gewaehlt: [75, 69, 53],
      entwurf: [134, 127, 111],
      bestand: [201, 193, 175],
      vorschau: [196, 66, 26],
      'zu-pruefen': [176, 122, 18],
    });
  } finally {
    await s.schliessen();
  }
});

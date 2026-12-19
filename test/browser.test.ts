// Nahtstelle 2: die echte Seite in einem Browser ohne Fenster, zusammen mit dem Studio-Server.
// Prüft das Zusammenspiel von Seite und Server, nicht die Optik.
// Braucht ein installiertes Google Chrome (oder Chromium über `npx playwright install chromium`).
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  adrMailVersand,
  einladung,
  einladungsweg,
  entwurf,
  ersterScreen,
  idee,
  limit,
  offeneEinladungen,
  runde1,
  runde2,
  runde2MitCode,
  runde3,
  teamAdmin,
  vorhaben,
  werLaedtEin,
} from './fixtures/team-einladungen.js';
import type { Rundendaten } from '../src/rundendaten.js';
import { abgabe, seiteVerbinden, spaeter, studioStarten } from './testumgebung.js';

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
}, 60_000);
afterAll(async () => {
  await browser?.close();
}, 30_000);

it('ein Klick auf eine Kachel kommt als Antwort aus studio_round zurück', { timeout: 30_000 }, async () => {
  const s = await studioStarten();
  try {
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await browser.newPage();
    seite.setDefaultTimeout(5_000);
    const fremd: string[] = [];
    seite.on('request', (anfrage) => {
      if (!anfrage.url().startsWith(url)) fremd.push(anfrage.url());
    });
    await seite.goto(url+'?view=storyboard&mode=direct');
    const ergebnis = s.runde(runde1);
    const kachel = (name: string) => seite.getByRole('button', { name, exact: false });
    const frage = (text: string) => seite.getByRole('heading', { level: 2, name: text, exact: true }).waitFor();

    // Immer genau eine Fragekarte, die Empfehlung ist vormarkiert.
    await frage('Wer darf einladen?');
    expect(await seite.getByRole('heading', { level: 2 }).count()).toBe(1);
    expect(await kachel('Nur Admins').textContent()).toContain('Empfehlung');

    await kachel('Alle Mitglieder').click();
    await frage('Wie kommt die Einladung an?');
    await kachel('Einladungscode').click();
    await frage('Was sieht die eingeladene Person zuerst?');

    // Vor der letzten Antwort über die Punkte zurück zur ersten Karte und die Antwort ändern.
    await seite.getByRole('navigation', { name: 'Fragen dieser Runde' }).getByRole('button', { name: 'Wer lädt ein' }).click();
    await frage('Wer darf einladen?');
    expect(await kachel('Alle Mitglieder').getAttribute('aria-pressed')).toBe('true');
    await kachel('Alle, Admin gibt frei').click();
    await frage('Was sieht die eingeladene Person zuerst?');

    // Die letzte Antwort schickt die Runde von selbst ab.
    await kachel('Direkt das Board').click();

    expect((await ergebnis).antworten).toEqual([
      { entscheidung: 'd1', option: 'approve' },
      { entscheidung: 'd2', option: 'code' },
      { entscheidung: 'd5', option: 'board' },
    ]);
    await seite.getByText('Runde 2 wird vorbereitet').waitFor();
    // Links zählt die Gliederung die entschiedenen Entscheidungen mit; der Einladungscode macht Mail-Versand gegenstandslos.
    await seite.getByRole('navigation', { name: 'Entscheidungen' }).getByText('3/7', { exact: true }).waitFor();

    // Schriften kommen vom Studio selbst, nichts von außen.
    const geladen = await seite.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, ''));
    });
    expect(new Set(geladen)).toEqual(new Set(['Fraunces', 'Inter', 'JetBrains Mono']));
    expect(fremd).toEqual([]);
  } finally {
    await s.schliessen();
  }
});

it('nur die laufende Runde behält beim Neuladen die bisherigen Antworten', { timeout: 30_000 }, async () => {
  const s = await studioStarten();
  const seite = await browser.newPage();
  seite.setDefaultTimeout(5_000);
  try {
    const { url } = await s.oeffnen({ vorhaben, idee });
    const frage = (name: string) => seite.getByRole('heading', { level: 2, name }).waitFor();
    const kachel = (name: string) => seite.getByRole('button', { name });
    const abbruch = new AbortController();
    const erste = s.runde(runde1, { signal: abbruch.signal });
    erste.catch(() => {});
    await seite.goto(url+'?view=storyboard&mode=direct');
    await kachel('Alle Mitglieder').click();
    await frage('Wie kommt die Einladung an?');
    await seite.reload();
    await frage('Wie kommt die Einladung an?');
    await seite.getByRole('navigation', { name: 'Fragen dieser Runde' }).getByRole('button', { name: 'Wer lädt ein' }).click();
    expect(await kachel('Alle Mitglieder').getAttribute('aria-pressed')).toBe('true');

    // Während der Tab woanders ist, wird der Aufruf durch einen mit identischer Rundennummer ersetzt.
    await seite.goto('about:blank');
    abbruch.abort();
    await expect(erste).rejects.toThrow();
    const zweite = s.runde(runde1);
    zweite.catch(() => {});
    await seite.goto(url+'?view=storyboard&mode=direct');
    await frage('Wer darf einladen?');
    expect(await kachel('Alle Mitglieder').getAttribute('aria-pressed')).toBe('false');
    await kachel('Eigene Antwort').click();
    const feld = seite.getByRole('textbox', { name: 'Eigene Antwort' });
    await feld.fill('Nur das Kernteam');
    await feld.press('Enter');
    await frage('Wie kommt die Einladung an?');
    await kachel('Später').click();
    await frage('Was sieht die eingeladene Person zuerst?');
    await seite.reload();
    await kachel('Direkt das Board').click();
    expect((await zweite).antworten).toEqual([
      { entscheidung: 'd1', eigeneAntwort: 'Nur das Kernteam' },
      { entscheidung: 'd2', spaeter: true },
      { entscheidung: 'd5', option: 'board' },
    ]);
    await seite.getByText('Runde 2 wird vorbereitet').waitFor();
    expect(await seite.evaluate(() => sessionStorage.getItem('grill-studio:antworten'))).toBeNull();
  } finally {
    await seite.close();
    await s.schliessen();
  }
});

it('die Fragekarte lässt sich mit Mehr, Tastatur, eigener Antwort und Später bedienen', { timeout: 30_000 }, async () => {
  const s = await studioStarten();
  try {
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await browser.newPage();
    seite.setDefaultTimeout(5_000);
    await seite.goto(url+'?view=storyboard&mode=direct');
    const ergebnis = s.runde(runde1);
    ergebnis.catch(() => {}); // scheitert ein Schritt vorher, bricht das Schließen die Runde ab
    const frage = (text: string) => seite.getByRole('heading', { level: 2, name: text, exact: true }).waitFor();
    const optionen = seite.getByRole('group', { name: 'Optionen' }).getByRole('button');
    const feld = seite.getByRole('textbox', { name: 'Eigene Antwort' });
    /** Eine Taste und gleich danach eine zweite Eingabe, noch in der kurzen Pause nach einer Wahl. */
    const gleichDanach = (taste: string, dann: { taste: string } | { knopf: string }) =>
      seite.evaluate(
        ([taste, dann]) => {
          const druecken = (key: string) =>
            (document.activeElement ?? document).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
          druecken(taste);
          if ('taste' in dann) druecken(dann.taste);
          else [...document.querySelectorAll('button')].find((b) => b.textContent === dann.knopf)?.click();
        },
        [taste, dann] as const,
      );

    // Neben dem Namen zeigt jede Option das konkret veränderte Feld der Vorschau.
    await frage('Wer darf einladen?');
    expect(await optionen.allTextContents()).toEqual([
      '1Nur AdminsEinladen: nur AdminsEmpfehlung',
      '2Alle MitgliederEinladen: alle',
      '3Alle, Admin gibt freiVorschlagen',
    ]);

    // „Mehr“ klappt Hintergrund und Begründung auf, ohne Rückfrage bei Claude.
    const mehr = seite.getByText(werLaedtEin.mehr);
    expect(await mehr.count()).toBe(0);
    await seite.getByRole('button', { name: 'Mehr' }).click();
    await mehr.waitFor();
    expect(await seite.getByRole('button', { name: 'Weniger' }).getAttribute('aria-expanded')).toBe('true');
    await seite.getByRole('button', { name: 'Weniger' }).click();
    await mehr.waitFor({ state: 'detached' });

    // Pfeiltasten blättern, auch über das Ende hinaus.
    await seite.keyboard.press('ArrowRight');
    await frage('Wie kommt die Einladung an?');
    await seite.keyboard.press('ArrowLeft');
    await seite.keyboard.press('ArrowLeft');
    await frage('Was sieht die eingeladene Person zuerst?');
    await seite.keyboard.press('ArrowRight');
    await frage('Wer darf einladen?');

    // Enter übernimmt die vormarkierte Antwort, hier die Empfehlung; die nächste offene Karte kommt.
    await seite.keyboard.press('Enter');
    await frage('Wie kommt die Einladung an?');
    await seite.keyboard.press('ArrowLeft');
    await frage('Wer darf einladen?');
    expect(await optionen.nth(0).getAttribute('aria-pressed')).toBe('true');

    // Eine Ziffer wählt die Option mit dieser Nummer und ersetzt die bisherige Antwort;
    // Enter übernimmt danach diese Antwort, nicht die Empfehlung.
    await seite.keyboard.press('2');
    await frage('Wie kommt die Einladung an?');
    await seite.keyboard.press('ArrowLeft');
    await frage('Wer darf einladen?');
    await seite.keyboard.press('Enter');
    await frage('Wie kommt die Einladung an?');

    // Wer gleich nach einer Wahl „Eigene Antwort“ öffnet, bleibt auf der Karte.
    await gleichDanach('1', { knopf: 'Eigene Antwort' });
    await seite.waitForTimeout(400);
    await frage('Wie kommt die Einladung an?');
    await feld.press('Escape');

    // „Später“ stellt die Entscheidung zurück; die Punkte zeigen beantwortet, zurückgestellt und aktuell.
    await seite.getByRole('button', { name: 'Später' }).click();
    await frage('Was sieht die eingeladene Person zuerst?');
    const punkte = seite.getByRole('navigation', { name: 'Fragen dieser Runde' }).getByRole('button');
    expect(
      await punkte.evaluateAll((alle) => alle.map((p) => [p.getAttribute('aria-label'), p.getAttribute('aria-current')])),
    ).toEqual([
      ['Wer lädt ein, beantwortet', null],
      ['Einladungsweg, zurückgestellt', null],
      ['Erster Screen', 'step'],
    ]);
    await punkte.nth(1).click();
    await frage('Wie kommt die Einladung an?');
    expect(await seite.getByRole('button', { name: 'Später' }).getAttribute('aria-pressed')).toBe('true');
    await seite.keyboard.press('ArrowRight');
    await frage('Was sieht die eingeladene Person zuerst?');

    // „Eigene Antwort“ nimmt Freitext; Escape bricht ab, Enter übernimmt. Ziffern im Feld wählen keine Option.
    // Wer nach der letzten Antwort sofort weiterblättert, schickt die Runde trotzdem ab.
    await seite.getByRole('button', { name: 'Eigene Antwort' }).click();
    await feld.fill('Probe');
    await feld.press('Escape');
    await feld.waitFor({ state: 'detached' });
    await frage('Was sieht die eingeladene Person zuerst?');
    await seite.getByRole('button', { name: 'Eigene Antwort' }).click();
    await feld.pressSequentially('Erst eine Tour in 2 Schritten');
    await gleichDanach('Enter', { taste: 'ArrowLeft' });

    expect((await ergebnis).antworten).toEqual([
      { entscheidung: 'd1', option: 'all' },
      { entscheidung: 'd2', spaeter: true },
      { entscheidung: 'd5', eigeneAntwort: 'Erst eine Tour in 2 Schritten' },
    ]);

    // Die Gliederung zeigt auch eine eigene Antwort als entschieden; Zurückgestelltes gilt nicht als entschieden.
    const gliederung = seite.getByRole('navigation', { name: 'Entscheidungen' });
    const zustand = (kurz: string) => gliederung.getByRole('listitem').filter({ hasText: kurz }).getByRole('img').getAttribute('aria-label');
    await gliederung.getByText('2/8', { exact: true }).waitFor();
    expect(await zustand('Erster Screen')).toBe('Entschieden');
    expect(await zustand('Einladungsweg')).toBe('Zurückgestellt');

    // Die zurückgestellte Entscheidung kommt wieder und ist als zurückgestellt markiert.
    const zweite = s.runde({ runde: 2, entscheidungen: [einladungsweg], entwurf });
    zweite.catch(() => {});
    await frage('Wie kommt die Einladung an?');
    await seite.getByText('Zurückgestellt', { exact: true }).waitFor();

    // Auch wenn das Feld nicht mehr im Fokus ist, übernimmt Enter den getippten Text.
    await seite.getByRole('button', { name: 'Eigene Antwort' }).click();
    await feld.fill('Per Slack');
    await seite.locator('#skizze').click();
    await seite.keyboard.press('Enter');
    expect((await zweite).antworten).toEqual([{ entscheidung: 'd2', eigeneAntwort: 'Per Slack' }]);
  } finally {
    await s.schliessen();
  }
});

it('die Seitenleiste zeigt Steckbrief, Begriffe und ADRs und lässt sich ein- und ausklappen', { timeout: 30_000 }, async () => {
  const s = await studioStarten();
  try {
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await browser.newPage();
    seite.setDefaultTimeout(5_000);
    await seite.goto(url+'?view=storyboard&mode=direct');
    const leiste = seite.getByRole('complementary', { name: 'Seitenleiste' });
    const tabs = leiste.getByRole('tab');
    const frage = (text: string) => seite.getByRole('heading', { level: 2, name: text, exact: true }).waitFor();
    const kachel = (name: string) => seite.getByRole('button', { name, exact: false });
    /** Die Zeilen des Steckbriefs zu einer Entscheidung (ohne: die Zeilen ohne Entscheidung), je Text und Darstellung. */
    const zeilen = (entscheidung?: string) =>
      leiste
        .locator(entscheidung ? `li[data-entscheidung="${entscheidung}"]` : 'li:not([data-entscheidung])')
        .evaluateAll((alle) => alle.map((z) => [z.textContent, z.getAttribute('data-darstellung')]));
    const abschnitte = () => leiste.getByRole('heading', { level: 3 }).allTextContents();

    // Breit ist die Seitenleiste offen und zeigt den Steckbrief; ohne Runde nur Vorhaben und Idee.
    expect(await seite.getByRole('button', { name: 'Steckbrief', exact: true }).getAttribute('aria-expanded')).toBe('true');
    expect(await tabs.allTextContents()).toEqual(['Steckbrief', 'Begriffe 0', 'ADRs 0']);
    await leiste.getByText(idee).waitFor();
    expect(await leiste.getByText(vorhaben, { exact: true }).count()).toBe(1);

    // Runde 1 bringt den Steckbrief; eine zweite Zeile zu d2 zeigt, dass eine eigene Antwort nur einmal erscheint.
    const risiko = { abschnitt: 'Offene Risiken', text: 'Einladungs-Mails landen im Spam.', entscheidung: 'd2' };
    const mitRisiko = { ...entwurf, steckbrief: [...entwurf.steckbrief, risiko] };
    const erste = s.runde({ ...runde1, entwurf: mitRisiko });
    erste.catch(() => {});
    await frage('Wer darf einladen?');
    expect(await abschnitte()).toEqual(['Problem', 'Nutzer:in', 'Kernablauf', 'Umfang', 'Nicht-Ziele', 'Offene Risiken']);
    expect(await zeilen()).toEqual([
      ['Neue Leute kommen nur über den Support ins Team.', 'entschieden'],
      ['Teams zusammenlegen.', 'entschieden'],
    ]);
    expect(await zeilen('d1')).toEqual([['Team-Admins laden ein, Eingeladene treten bei.', 'entwurf']]);

    // Gewählte Empfehlung: kräftiger Bleistift; eigene Antwort: einmal als „Eigene Antwort: …“ in Bleistift.
    // Wer im Steckbrief weitergescrollt hat, bleibt dort, während er die Fragen beantwortet.
    const inhalt = leiste.getByRole('tabpanel');
    await inhalt.evaluate((el) => el.scrollTo(0, 80));
    await kachel('Nur Admins').click();
    expect(await zeilen('d1')).toEqual([['Team-Admins laden ein, Eingeladene treten bei.', 'gewaehlt']]);
    await frage('Wie kommt die Einladung an?');
    expect(await inhalt.evaluate((el) => el.scrollTop)).toBe(80);
    await seite.getByRole('button', { name: 'Eigene Antwort' }).click();
    await seite.getByRole('textbox', { name: 'Eigene Antwort' }).fill('Per Slack-Nachricht');
    await seite.keyboard.press('Enter');
    await frage('Was sieht die eingeladene Person zuerst?');
    expect(await zeilen('d2')).toEqual([['Eigene Antwort: Per Slack-Nachricht', 'eigene-antwort']]);
    expect(await abschnitte()).not.toContain('Offene Risiken');

    // Nach dem Abschicken: die Empfehlung in Tusche, die eigene Antwort bleibt Bleistift, bis Claude sie eingezeichnet hat.
    await seite.getByRole('button', { name: 'Später' }).click();
    expect((await erste).antworten).toEqual([
      { entscheidung: 'd1', option: 'admins' },
      { entscheidung: 'd2', eigeneAntwort: 'Per Slack-Nachricht' },
      { entscheidung: 'd5', spaeter: true },
    ]);
    await seite.getByText('Runde 2 wird vorbereitet').waitFor();
    expect(await zeilen('d1')).toEqual([['Team-Admins laden ein, Eingeladene treten bei.', 'entschieden']]);
    expect(await zeilen('d2')).toEqual([['Eigene Antwort: Per Slack-Nachricht', 'eigene-antwort']]);
    expect(await zeilen('d5')).toEqual([['Zuerst ein Willkommen mit Teamname und Absender.', 'entwurf']]);

    // Runde 2 zeigt Claudes Lesart der eigenen Antwort in Tusche und bringt zwei Begriffe; die Tabs zählen sie.
    const slack = { ...entwurf, steckbrief: entwurf.steckbrief.map((z) => (z.entscheidung === 'd2' ? { ...z, text: 'Einladung per Slack-Nachricht.' } : z)) };
    const zweite = s.runde({ runde: 2, entscheidungen: [ersterScreen], entwurf: slack, neu: { begriffe: [einladung, teamAdmin] } });
    zweite.catch(() => {});
    await frage('Was sieht die eingeladene Person zuerst?');
    expect(await zeilen('d2')).toEqual([['Einladung per Slack-Nachricht.', 'entschieden']]);
    expect(await tabs.allTextContents()).toEqual(['Steckbrief', 'Begriffe 2', 'ADRs 0']);

    // Ein zweites „Später“ macht d5 zur Offenen Frage: eigener Abschnitt mit ihrer Frage.
    await seite.getByRole('button', { name: 'Später' }).click();
    await zweite;
    await leiste.getByRole('heading', { level: 3, name: 'Offene Fragen' }).waitFor();
    expect(await leiste.locator('section:last-of-type li').allTextContents()).toEqual(['Was sieht die eingeladene Person zuerst?']);

    // Begriffe und ADRs je in ihrem Tab, sobald sie entstehen; die Pfeiltasten wechseln den Tab.
    await tabs.filter({ hasText: 'Begriffe' }).click();
    expect(await leiste.getByRole('definition').allTextContents()).toEqual([einladung.definition, teamAdmin.definition]);
    expect(await leiste.getByRole('term').allTextContents()).toEqual(['Einladung', 'Team-Admin']);
    await seite.keyboard.press('ArrowRight');
    await leiste.getByText('Noch keine').waitFor();
    expect(await tabs.filter({ hasText: 'ADRs' }).evaluate((tab) => tab === document.activeElement)).toBe(true);
    void s.runde({ ...runde3, neu: { adrs: [adrMailVersand] } }).catch(() => {});
    await frage('Wo sieht man offene Einladungen?');
    expect(await tabs.allTextContents()).toEqual(['Steckbrief', 'Begriffe 2', 'ADRs 1']);
    expect(await leiste.getByRole('listitem').allInnerTexts()).toEqual(['0001\nEinladungs-Mails über den bestehenden Notification-Service']);

    // Ein- und ausklappen; der gewählte Tab bleibt.
    const umschalter = seite.getByRole('button', { name: 'Steckbrief', exact: true });
    await umschalter.click();
    await leiste.waitFor({ state: 'hidden' });
    expect(await umschalter.getAttribute('aria-expanded')).toBe('false');
    await umschalter.click();
    await leiste.waitFor();
    expect(await tabs.filter({ hasText: 'ADRs' }).getAttribute('aria-selected')).toBe('true');

    // Schmal startet sie eingeklappt.
    await seite.setViewportSize({ width: 760, height: 720 });
    await seite.reload();
    await frage('Wo sieht man offene Einladungen?');
    expect(await leiste.isVisible()).toBe(false);
    await umschalter.click();
    await leiste.getByText(idee).waitFor();
  } finally {
    await s.schliessen();
  }
});

it('Gliederung und Verknüpfung: Zustände, Hervorhebung in beide Richtungen, Tooltips, Sprung zur Fragekarte, Gegenstandsloses', { timeout: 60_000 }, async () => {
  const s = await studioStarten();
  try {
    const { url } = await s.oeffnen({ vorhaben, idee });
    const seite = await browser.newPage();
    seite.setDefaultTimeout(5_000);
    await seite.goto(url+'?view=storyboard&mode=direct');
    const gliederung = seite.getByRole('navigation', { name: 'Entscheidungen' });
    const leiste = seite.getByRole('complementary', { name: 'Seitenleiste' });
    const eintrag = (kurz: string) => gliederung.getByRole('listitem').filter({ hasText: kurz });
    const frage = (text: string) => seite.getByRole('heading', { level: 2, name: text, exact: true }).waitFor();
    const kachel = (name: string) => seite.getByRole('button', { name, exact: false });
    const teil = (id: string) => seite.locator(`[data-baustein="${id}"]`);
    const hervorgehoben = () => seite.locator('[data-baustein][data-hervorgehoben]').evaluateAll((alle) => alle.map((b) => b.getAttribute('data-baustein')));
    const tooltip = seite.getByRole('tooltip');
    const zustand = (kurz: string) => eintrag(kurz).getByRole('img').getAttribute('aria-label');

    s.runde(runde1).catch(() => {});
    await frage('Wer darf einladen?');

    // Alle aktiven Entscheidungen, eingerückt nach Abhängigkeit, mit Zustand als Symbol und Zähler; die aktuelle Frage
    // ist markiert. Handschrift und Druckschrift sind Optik und nur von Hand geprüft.
    const eintraege = await gliederung
      .getByRole('listitem')
      .evaluateAll((alle) => alle.map((li) => [(li as HTMLElement).innerText, li.getAttribute('aria-level')]));
    expect(eintraege).toEqual([
      ['Wer lädt ein', '1'],
      ['Einladungsweg', '1'],
      ['Erster Screen', '1'],
      ['Rolle', '2'],
      ['Gültigkeit', '2'],
      ['Mail-Versand', '2'],
      ['Limit', '2'],
      ['Offene Einladungen', '3'],
    ]);
    await gliederung.getByText('0/8', { exact: true }).waitFor();
    expect(await zustand('Einladungsweg')).toBe('An der Frontier');
    expect(await zustand('Rolle')).toBe('Offen');
    expect(await gliederung.locator('[aria-current="true"]').innerText()).toBe('Wer lädt ein');

    // Ein Klick auf eine Entscheidung der Runde springt zu ihrer Fragekarte, auch auf ihren Teil der Skizze.
    await eintrag('Erster Screen').click();
    await frage('Was sieht die eingeladene Person zuerst?');
    expect(await gliederung.locator('[aria-current="true"]').innerText()).toBe('Erster Screen');
    await teil('s2b').click();
    await frage('Wie kommt die Einladung an?');

    // Über einer Entscheidung leuchten ihre Teile der Skizze auf: aus Gliederung, Steckbrief und Fragekarte.
    await eintrag('Wer lädt ein').hover();
    expect(await hervorgehoben()).toEqual(['s1btn', 's1note']);
    await leiste.getByText('Zuerst ein Willkommen mit Teamname und Absender.').hover();
    expect(await hervorgehoben()).toEqual(['s4', 's4w1', 's4w2', 's4b']);
    await seite.getByRole('heading', { level: 2 }).hover();
    expect(await hervorgehoben()).toEqual(['s2', 's2f', 's2b', 's3', 's3t', 's3b']);
    expect(await leiste.locator('li[data-entscheidung="d2"]').getAttribute('data-hervorgehoben')).toBe('');

    // Umgekehrt hebt ein Teil der Skizze seine Entscheidung hervor und nennt sie mit ihrem Zustand; Bestand zeigt „Bestand“.
    await teil('s1note').hover();
    expect(await eintrag('Wer lädt ein').getAttribute('data-hervorgehoben')).toBe('');
    expect(await eintrag('Einladungsweg').getAttribute('data-hervorgehoben')).toBeNull();
    expect(await tooltip.innerText()).toBe('Wer lädt ein\nAn der Frontier');
    await teil('s1r2').hover(); // „Jonas“ in der Liste des Team-Screens, den es schon gibt
    expect(await tooltip.innerText()).toBe('Bestand');
    expect(await gliederung.locator('[data-hervorgehoben]').count()).toBe(0);
    await seite.mouse.move(0, 0);
    await tooltip.waitFor({ state: 'hidden' });

    // Der Einladungscode macht Mail-Versand gegenstandslos: Er verschwindet schon mit der Wahl, wie seine Teile.
    await kachel('Einladungscode').click();
    await gliederung.getByText('0/7', { exact: true }).waitFor();
    expect(await eintrag('Mail-Versand').count()).toBe(0);
    await frage('Was sieht die eingeladene Person zuerst?');
    // Nach dem Abschicken ist entschieden, was beantwortet wurde; der Zähler zählt mit.
    await kachel('Willkommen mit Teamname').click();
    await frage('Wer darf einladen?');
    await kachel('Nur Admins').click();
    await seite.getByText('Runde 2 wird vorbereitet').waitFor();
    await gliederung.getByText('3/7', { exact: true }).waitFor();
    expect(await eintrag('Mail-Versand').count()).toBe(0);
    expect(await zustand('Einladungsweg')).toBe('Entschieden');
    await eintrag('Einladungsweg').hover();
    expect(await tooltip.innerText()).toBe('Einladungsweg\nEntschieden · Einladungscode');

    // Runde 2 führt Mail-Versand im Baum als gegenstandslos: Er bleibt samt Pfeil und Steckbrief-Zeile verschwunden.
    s.runde(runde2MitCode).catch(() => {});
    await frage('Wird die Rolle beim Einladen festgelegt?');
    await gliederung.getByText('3/7', { exact: true }).waitFor();
    expect(await eintrag('Mail-Versand').count()).toBe(0);
    expect(await leiste.getByText('Versand über den bestehenden Notification-Service.').count()).toBe(0);
    await seite.getByRole('tab', { name: 'Architektur' }).click();
    await teil('kinv').waitFor();
    expect(await teil('kinv2not').count()).toBe(0);
  } finally {
    await s.schliessen();
  }
});

describe('Produktskizze', () => {
  const skizze = (seite: Page) => ({
    baustein: (id: string) => seite.locator(`[data-baustein="${id}"]`),
    darstellung: (id: string) => seite.locator(`[data-baustein="${id}"]`).getAttribute('data-darstellung'),
    /** Die Entscheidung am Rand der Skizze, zu der die Leitlinien ihrer Teile führen. */
    notiz: (entscheidung: string) => seite.locator(`.notiz[data-entscheidung="${entscheidung}"]`).first(),
    blatt: () => seite.getByRole('tablist', { name: 'Blätter' }).getByRole('tab', { selected: true }).textContent(),
  });
  const kachel = (seite: Page, name: string) => seite.getByRole('button', { name, exact: false });
  const frage = (seite: Page, text: string) => seite.getByRole('heading', { level: 2, name: text, exact: true }).waitFor();

  it('Blätter erscheinen als Tabs, jedes mit seinen Bausteinen, und beim Fokus auf eine Fragekarte ihr Blatt', { timeout: 30_000 }, async () => {
    const s = await studioStarten();
    try {
      const { url } = await s.oeffnen({ vorhaben, idee });
      const seite = await browser.newPage();
      seite.setDefaultTimeout(5_000);
      await seite.goto(url+'?view=storyboard&mode=direct');
      const { baustein, blatt } = skizze(seite);
      void s.runde(runde1).catch(() => {});
      await frage(seite, 'Wer darf einladen?');

      expect(await seite.getByRole('tablist', { name: 'Blätter' }).getByRole('tab').allTextContents()).toEqual(['Screens', 'Architektur']);
      expect(await blatt()).toBe('Screens');
      // Jedes Blatt zeigt nur seine Bausteine: Screens die Schritte mit ihren Fenstern, Architektur die Zeitleiste.
      expect((await baustein('s1').boundingBox())?.width).toBeGreaterThan(0);
      expect(await baustein('s1btn').textContent()).toBe('Einladen');
      expect(await baustein('kinv').count()).toBe(0);
      await seite.getByRole('tab', { name: 'Architektur' }).click();
      expect(await baustein('kinv').textContent()).toContain('Einladungs-Service');
      expect(await baustein('s1').count()).toBe(0);

      const legende = await seite.getByRole('list', { name: 'Legende' }).textContent();
      for (const eintrag of ['Entschieden', 'Entwurf', 'Bestand', 'Vorschau', 'Zu prüfen']) expect(legende).toContain(eintrag);

      // Die Fragekarte holt ihr Blatt zurück; in Runde 2 betrifft die zweite Karte die Architektur.
      await seite.getByRole('navigation', { name: 'Fragen dieser Runde' }).getByRole('button', { name: 'Erster Screen' }).click();
      await frage(seite, 'Was sieht die eingeladene Person zuerst?');
      expect(await blatt()).toBe('Screens');
      await kachel(seite, 'Willkommen mit Teamname').click();
      await frage(seite, 'Wer darf einladen?');
      await kachel(seite, 'Nur Admins').click();
      await frage(seite, 'Wie kommt die Einladung an?');
      await kachel(seite, 'E-Mail mit Link').click();
      await seite.getByText('Runde 2 wird vorbereitet').waitFor();

      void s.runde(runde2).catch(() => {});
      await frage(seite, 'Wird die Rolle beim Einladen festgelegt?');
      expect(await blatt()).toBe('Screens');
      await kachel(seite, 'Ja, Rolle wählen').click();
      await frage(seite, 'Wie lange gilt eine Einladung?');
      expect(await blatt()).toBe('Architektur');
      await baustein('kinv').waitFor();
    } finally {
      await s.schliessen();
    }
  });

  it('zeigt Entwurf, Gewählt, Entschieden und Bestand; nach dem Abschicken stehen die gewählten Empfehlungen sofort in Tusche', { timeout: 30_000 }, async () => {
    const s = await studioStarten();
    try {
      const { url } = await s.oeffnen({ vorhaben, idee });
      const seite = await browser.newPage();
      seite.setDefaultTimeout(5_000);
      await seite.goto(url+'?view=storyboard&mode=direct');
      const { darstellung, notiz } = skizze(seite);
      const ergebnis = s.runde(runde1);
      await frage(seite, 'Wer darf einladen?');

      expect(await darstellung('s1')).toBe('bestand');
      expect(await darstellung('s1r2')).toBe('bestand'); // was im Fenster steckt, steht wie das Fenster
      expect(await darstellung('s1btn')).toBe('entwurf');
      // Am Rand steht die Entscheidung des Teils mit Kennung und Kurzname, in derselben Darstellung.
      expect(await notiz('d1').locator('.t').allTextContents()).toEqual(['d1', 'Wer lädt ein']);
      expect(await notiz('d1').getAttribute('data-darstellung')).toBe('entwurf');

      await kachel(seite, 'Nur Admins').click(); // Empfehlung
      expect(await darstellung('s1btn')).toBe('gewaehlt');
      expect(await notiz('d1').getAttribute('data-darstellung')).toBe('gewaehlt');
      await frage(seite, 'Wie kommt die Einladung an?');
      await kachel(seite, 'Einladungscode').click(); // nicht die Empfehlung: gewählt mit ihrer Änderung
      expect(await darstellung('s2')).toBe('gewaehlt');
      await frage(seite, 'Was sieht die eingeladene Person zuerst?');
      await kachel(seite, 'Willkommen mit Teamname').click(); // Empfehlung, schickt die Runde ab

      await seite.locator('[data-baustein="s4"][data-darstellung="entschieden"]').waitFor();
      expect(await darstellung('s1btn')).toBe('entschieden');
      expect(await darstellung('s2')).toBe('entschieden');
      expect((await ergebnis).antworten).toEqual([
        { entscheidung: 'd1', option: 'admins' },
        { entscheidung: 'd2', option: 'code' },
        { entscheidung: 'd5', option: 'welcome' },
      ]);

      // Was eben entschieden wurde, zieht sich in Tusche nach: Teil und Leitlinie; die Rolle bleibt Bleistift.
      expect(await seite.locator('[data-baustein="s1btn"].nachziehen').count()).toBe(1);
      expect(await seite.locator('.leitlinie.nachziehen[data-entscheidung="d1"]').count()).toBeGreaterThan(0);
      expect(await notiz('d1').getAttribute('data-darstellung')).toBe('entschieden');
      expect(await darstellung('s2r')).toBe('entwurf');
      expect(await seite.locator('[data-baustein="s2r"].nachziehen').count()).toBe(0);

      // Nach dem Neuladen steht alles gleich da, ohne sich noch einmal nachzuziehen.
      await seite.reload();
      await seite.locator('[data-baustein="s2r"]').waitFor();
      expect(await darstellung('s1btn')).toBe('entschieden');
      expect(await darstellung('s2r')).toBe('entwurf');
      expect(await seite.locator('.nachziehen').count()).toBe(0);
    } finally {
      await s.schliessen();
    }
  });

  it('zeigt beim Darüberfahren über eine Option die Vorschau in Rotstift, in Skizze und Steckbrief, ohne den Server zu fragen; abgeschickt steht jede gewählte Option sofort in Tusche', { timeout: 30_000 }, async () => {
    const s = await studioStarten();
    try {
      const { url } = await s.oeffnen({ vorhaben, idee });
      const seite = await browser.newPage();
      seite.setDefaultTimeout(5_000);
      await seite.goto(url+'?view=storyboard&mode=direct');
      const { baustein, darstellung } = skizze(seite);
      const tab = (name: string) => seite.getByRole('tablist', { name: 'Blätter' }).getByRole('tab', { name });
      const leiste = seite.getByRole('complementary', { name: 'Seitenleiste' });
      /** Die Zeilen des Steckbriefs zu einer Entscheidung, je Text und Darstellung. */
      const zeilen = (entscheidung: string) =>
        leiste
          .locator(`li[data-entscheidung="${entscheidung}"]`)
          .evaluateAll((alle) => alle.map((z) => [z.textContent, z.getAttribute('data-darstellung')]));
      const ergebnis = s.runde(runde1);
      await frage(seite, 'Wer darf einladen?');
      const anfragen: string[] = [];
      seite.on('request', (anfrage) => anfragen.push(`${anfrage.method()} ${new URL(anfrage.url()).pathname}`));

      // Neue und geänderte Teile in Rotstift, wegfallende verblassen; ein anderes betroffenes Blatt ist markiert.
      await kachel(seite, 'Alle, Admin gibt frei').hover();
      expect(await darstellung('s1btn')).toBe('vorschau');
      expect(await baustein('s1btn').textContent()).toBe('Vorschlagen');
      expect(await darstellung('s1apR')).toBe('vorschau');
      expect(await darstellung('s1note')).toBe('faellt-weg');
      expect(await darstellung('s2')).toBe('entwurf');
      expect(await tab('Architektur').getAttribute('data-vorschau')).toBe('true');
      expect(await tab('Screens').getAttribute('data-vorschau')).toBeNull();
      expect(await zeilen('d1')).toEqual([['Mitglieder schlagen vor, Admins geben frei.', 'vorschau']]);

      // Weg von der Option: alles wie vorher.
      await seite.getByRole('heading', { level: 2 }).hover();
      expect(await darstellung('s1btn')).toBe('entwurf');
      expect(await baustein('s1apR').count()).toBe(0);
      expect(await tab('Architektur').getAttribute('data-vorschau')).toBeNull();
      expect(await zeilen('d1')).toEqual([['Team-Admins laden ein, Eingeladene treten bei.', 'entwurf']]);

      // Eine andere Option als die Empfehlung erscheint gewählt mit ihrer Änderung.
      await kachel(seite, 'Alle Mitglieder').click();
      await frage(seite, 'Wie kommt die Einladung an?');
      expect(await darstellung('s1note')).toBe('gewaehlt');
      expect(await baustein('s1note').textContent()).toBe('Einladen: alle');
      expect(await zeilen('d1')).toEqual([
        ['Alle Mitglieder laden ein, Eingeladene treten bei.', 'gewaehlt'],
        ['Spam durch Masseneinladungen.', 'gewaehlt'],
      ]);

      // Zurück zur Karte: Die Vorschau der Empfehlung vergleicht mit der gewählten Option; eine wegfallende Zeile verblasst.
      await seite.keyboard.press('ArrowLeft');
      await frage(seite, 'Wer darf einladen?');
      await kachel(seite, 'Nur Admins').hover();
      expect(await darstellung('s1note')).toBe('vorschau');
      expect(await baustein('s1note').textContent()).toBe('Einladen: nur Admins');
      expect(await zeilen('d1')).toEqual([
        ['Team-Admins laden ein, Eingeladene treten bei.', 'vorschau'],
        ['Spam durch Masseneinladungen.', 'faellt-weg'],
      ]);

      // Was mit einer Option gegenstandslos wird, verblasst auch im Steckbrief.
      await kachel(seite, 'Alle Mitglieder').click();
      await frage(seite, 'Wie kommt die Einladung an?');
      await kachel(seite, 'Einladungscode').hover();
      expect(await zeilen('d6')).toEqual([['Versand über den bestehenden Notification-Service.', 'faellt-weg']]);

      // Eine gewählte eigene Antwort weicht in der Vorschau den Zeilen der Option, auch denen der Empfehlung.
      await seite.getByRole('button', { name: 'Eigene Antwort' }).click();
      await seite.getByRole('textbox', { name: 'Eigene Antwort' }).fill('Per Slack');
      await seite.keyboard.press('Enter');
      await frage(seite, 'Was sieht die eingeladene Person zuerst?');
      expect(await zeilen('d2')).toEqual([['Eigene Antwort: Per Slack', 'eigene-antwort']]);
      await seite.keyboard.press('ArrowLeft');
      await frage(seite, 'Wie kommt die Einladung an?');
      await kachel(seite, 'E-Mail mit Link').hover();
      expect(await zeilen('d2')).toEqual([['Einladung per E-Mail mit persönlichem Link.', 'vorschau']]);
      expect(anfragen.filter((a) => !a.startsWith('GET /schriften/'))).toEqual([]);

      // Abgeschickt: jede gewählte Option sofort in Tusche, mit ihrer Änderung.
      await kachel(seite, 'Einladungscode').click();
      await frage(seite, 'Was sieht die eingeladene Person zuerst?');
      await kachel(seite, 'Direkt das Board').click();
      await seite.getByText('Runde 2 wird vorbereitet').waitFor();
      expect((await ergebnis).antworten).toEqual([
        { entscheidung: 'd1', option: 'all' },
        { entscheidung: 'd2', option: 'code' },
        { entscheidung: 'd5', option: 'board' },
      ]);
      expect(await darstellung('s1note')).toBe('entschieden');
      expect(await baustein('s1note').textContent()).toBe('Einladen: alle');
      expect(await darstellung('s3f')).toBe('entschieden');
      expect(await darstellung('s4c1')).toBe('entschieden');
      expect(await baustein('s4w1').count()).toBe(0);
      expect(await zeilen('d1')).toEqual([
        ['Alle Mitglieder laden ein, Eingeladene treten bei.', 'entschieden'],
        ['Spam durch Masseneinladungen.', 'entschieden'],
      ]);
      expect(await zeilen('d5')).toEqual([['Direkt ins Board, Konto später.', 'entschieden']]);
    } finally {
      await s.schliessen();
    }
  });
});

describe('Abschluss', () => {
  /** Runde 3 mit „Limit“ noch einmal, weil es in Runde 2 zurückgestellt wurde. */
  const runde3MitLimit: Rundendaten = { ...runde3, entscheidungen: [offeneEinladungen, limit] };
  const abschlussrunde = (runde: number): Rundendaten => ({ runde, entscheidungen: [], entwurf, abschluss: true });

  it('zeigt den Blueprint in Tusche mit „Passt so“; danach öffnet sich blueprint.html ohne Server', { timeout: 60_000 }, async () => {
    const s = await studioStarten();
    try {
      const { url } = await s.oeffnen({ vorhaben, idee });
      // Bis zur leeren Frontier über die Schnittstelle der Seite: alles mit der Empfehlung, „Limit“ wird eine Offene Frage.
      const verbindung = await seiteVerbinden(url);
      for (const [daten, wahl] of [
        [runde1, { d1: 'admins', d2: 'mail', d5: 'welcome' }],
        [runde2, { d3: 'pick', d4: '7d', d6: 'notif', d8: spaeter }],
        [runde3MitLimit, { d7: 'list', d8: spaeter }],
      ] as const) {
        const ergebnis = s.runde(daten);
        while ((await verbindung.naechsterZustand()).runde?.runde !== daten.runde);
        await verbindung.abschicken(abgabe(daten.runde, wahl));
        await ergebnis;
      }
      verbindung.schliessen();

      const seite = await browser.newPage();
      seite.setDefaultTimeout(5_000);
      await seite.goto(url+'?view=storyboard&mode=direct');
      let abschluss = s.abschluss(abschlussrunde(4));
      await seite.getByRole('heading', { name: 'Alles entschieden' }).waitFor();
      expect(await seite.getByText('7 Entscheidungen · 1 Offene Frage').count()).toBe(1);
      expect(await seite.locator('[data-baustein][data-darstellung="entwurf"]').count()).toBe(0);
      const steckbrief = (entscheidung: string) => seite.locator(`#seitenleiste li[data-entscheidung="${entscheidung}"]`).first();
      expect(await steckbrief('d2').getAttribute('data-darstellung')).toBe('entschieden');
      expect(await steckbrief('d8').getAttribute('data-darstellung')).toBe('entwurf'); // die Offene Frage
      // Bestätigt wird nur mit dem Knopf: Ein Enter zu viel aus den Runden davor schließt nichts ab.
      await seite.keyboard.press('Enter');
      const nachEnter = await Promise.race([abschluss.then(() => 'beendet'), new Promise((warten) => setTimeout(() => warten('wartet'), 300))]);
      expect(nachEnter).toBe('wartet');

      // Statt „Passt so“ links eine Entscheidung wieder öffnen: zurück in die Runden. Der erste Screen hat keine
      // Nachfolger, also wird nichts Zu prüfen (das prüft browser-zurueckgehen.test.ts).
      const gliederung = seite.getByRole('navigation', { name: 'Entscheidungen' });
      await gliederung.getByRole('button', { name: /Erster Screen/ }).click();
      expect(await abschluss).toMatchObject({ art: 'antworten', wiedergeoeffnet: ['d5'], zuPruefen: [] });
      await seite.getByText('Runde 5 wird vorbereitet').waitFor();
      const runde5 = s.runde({ runde: 5, entscheidungen: [ersterScreen], entwurf });
      await seite.getByRole('button', { name: 'Willkommen mit Teamname' }).click();
      expect((await runde5).antworten).toEqual([{ entscheidung: 'd5', option: 'welcome' }]);

      abschluss = s.abschluss(abschlussrunde(6));
      await seite.getByRole('button', { name: 'Passt so' }).click();
      const ergebnis = await abschluss;
      expect(ergebnis).toMatchObject({ art: 'passtSo' });
      await seite.getByRole('heading', { name: 'Blueprint geschrieben' }).waitFor();
      await seite.getByText('docs/blueprints/team-einladungen/ · blueprint.html · steckbrief.md').waitFor();

      // blueprint.html als Datei: nur ansehen, nichts lädt nach.
      const datei = await browser.newPage();
      datei.setDefaultTimeout(5_000);
      const dateiUrl = pathToFileURL(join(s.repo, 'docs', 'blueprints', 'team-einladungen', 'blueprint.html')).href+'?view=storyboard';
      const nachgeladen: string[] = [];
      const fehler: string[] = [];
      datei.on('request', (anfrage) => {
        if (anfrage.url() !== dateiUrl && !anfrage.url().startsWith('data:')) nachgeladen.push(anfrage.url());
      });
      datei.on('pageerror', (f) => fehler.push(f.message));
      await datei.goto(dateiUrl);
      await datei.locator('[data-baustein="s4"][data-darstellung="entschieden"]').waitFor();
      // Jedes Symbol hat seine Zeichnung dabei, obwohl nur die benutzten eingebettet sind.
      const symbole = await datei.locator('#skizze svg.ic path').evaluateAll((pfade) => pfade.map((pfad) => pfad.getAttribute('d')));
      expect(symbole.length).toBeGreaterThan(0);
      expect(symbole.filter((d) => !d)).toEqual([]);
      // Die Gliederung steht mit drin: sieben entschieden, „Limit“ ist eine Offene Frage.
      const gliederungDatei = datei.getByRole('navigation', { name: 'Entscheidungen' });
      await gliederungDatei.getByText('7/8', { exact: true }).waitFor();
      expect(await gliederungDatei.getByRole('listitem').filter({ hasText: 'Limit' }).getByRole('img').getAttribute('aria-label')).toBe('Offene Frage');
      expect(await gliederungDatei.getByRole('button').count()).toBe(0); // nur ansehen
      await datei.locator('#seitenleiste').getByText('Einladung per E-Mail mit persönlichem Link.').waitFor();
      expect(await datei.getByRole('button', { name: 'Passt so' }).count()).toBe(0);
      expect(await datei.getByRole('article', { name: 'Fragekarte' }).count()).toBe(0);
      await datei.getByRole('tablist', { name: 'Blätter' }).getByRole('tab', { name: 'Architektur' }).click();
      await datei.locator('[data-baustein="kinv"][data-darstellung="entschieden"]').waitFor();
      const schriften = await datei.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/['"]/g, ''));
      });
      expect(schriften).toEqual(expect.arrayContaining(['Inter', 'JetBrains Mono']));
      expect(await datei.title()).toBe('Team-Einladungen · grill-studio');
      expect(nachgeladen).toEqual([]);
      expect(fehler).toEqual([]);
    } finally {
      await s.schliessen();
    }
  });
});

it('English comparison previews without posting and keeps chosen answers across language changes', { timeout: 45000 }, async () => {
  const s = await studioStarten();
  const page = await browser.newPage({viewport:{width:1024,height:820}});
  try {
    page.setDefaultTimeout(6500);
    const { url } = await s.oeffnen({ vorhaben, idee });
    const submissions: string[] = [];
    page.on('request', request => { if (request.method() === 'POST') submissions.push(request.url()); });
    await page.goto(url + '?lang=en&mode=direct');
    const ergebnis = s.runde(runde1);
    await page.getByRole('button',{name:'Preview',exact:true}).click();
    const custom = page.getByRole('button', {name:'Custom answer'});
    await custom.click();
    await page.getByRole('textbox').fill('Only on weekends');
    await page.locator('[data-option=admins]').click();
    await custom.click();
    expect(await page.getByRole('textbox').inputValue()).toBe('Only on weekends');
    await page.locator('[data-option=approve]').click();
    await page.waitForTimeout(360);
    await page.getByRole('button',{name:'Compare A/B'}).click();
    expect(await page.locator('.alternatives article[data-current=true] h3').innerText()).toBe('Alle, Admin gibt frei');
    await page.keyboard.press('Escape');
    expect(await page.locator('[data-option=approve]').getAttribute('aria-pressed')).toBe('true');
    expect(submissions).toEqual([]);
    await page.getByText('Use this answer').click();
    await page.getByText('Wie kommt die Einladung an?',{exact:true}).waitFor();
    await page.locator('#sprache').click();
    await page.getByText('Zurück',{exact:true}).click();
    expect(await page.locator('[data-option=approve]').getAttribute('aria-pressed')).toBe('true');
    await page.locator('#sprache').click();
    await page.getByRole('button',{name:'Preview',exact:true}).click();
    await page.locator('[data-option=admins]').click();
    await page.locator('[data-option=code]').click();
    await page.locator('[data-option=board]').click();
    expect((await ergebnis).antworten.map(a=>a.entscheidung)).toEqual(['d1','d2','d5']);
    expect(submissions).toHaveLength(1);
  } finally {
    await page.close();
    await s.schliessen();
  }
});

it('Studio 2 compares real options, rehearses a failure and restores local choices', {timeout:60000},async()=>{
  const s=await studioStarten();
  const page=await browser.newPage({viewport:{width:1280,height:840}});
  try{
    page.setDefaultTimeout(12000);
    const {url}=await s.oeffnen({vorhaben,idee});
    const data=structuredClone(runde1);
    data.entwurf.testlauf=[
      {entscheidung:'d1',fenster:'s1',aktion:'Einladen',ziel:'s2',ergebnis:'Formular geöffnet',sonderfaelle:[{fall:'Gerät offline',ergebnis:'Entwurf bleibt hier'}]},
      {entscheidung:'d2',fenster:'s2',aktion:'Einladung senden',ziel:'s3',ergebnis:'Eingeladen'}
    ];
    await page.goto(url);
    const result=s.runde(data);
    result.catch(()=>{});
    const picker=page.locator('.screen-choice select');
    await picker.waitFor({state:'attached'});
    expect(await page.locator('.back-screen').isDisabled()).toBe(true);
    await page.locator('.next-screen').click();
    await page.locator('.product [data-window=s2]').waitFor();
    await picker.selectOption('2');
    await page.locator('.product [data-window=s3]').waitFor();
    await page.locator('.back-screen').click();
    await page.locator('.product [data-window=s2]').waitFor();
    await picker.selectOption('0');
    await page.setViewportSize({width:390,height:844});
    await page.locator('.question-jump').click();
    await page.locator('.question-list').waitFor();
    await page.keyboard.press('Escape');
    await page.setViewportSize({width:1280,height:840});
    await page.locator('.variants').click();
    expect(await page.locator('.alternatives article').count()).toBe(data.entscheidungen[0]!.optionen.length);
    await page.locator('.alternatives article:first-child .primary').click();
    await page.locator('.try-flow').click();
    await page.getByText('Gerät offline').click();
    await page.getByText('Entwurf bleibt hier').waitFor();
    await page.locator('.play-actions .primary').click();
    await page.locator('.probe [data-window=s1] .k-button').first().click();
    await page.locator('.probe [data-window=s2] [data-baustein=s2b]').click();
    await page.locator('.probe [data-window=s3]').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.bestaetigen').click();
    await page.locator('[data-option=code]').waitFor();
    await page.locator('.product [data-window=s2]').waitFor();
    await page.getByRole('button',{name:'Rückgängig'}).click();
    await page.locator('[data-option=approve]').waitFor();
    await page.getByRole('button',{name:'Wiederholen'}).click();
    await page.locator('[data-option=code]').click();
    await page.locator('.bestaetigen').click();
    await page.locator('[data-option=board]').click();
    await page.locator('.bestaetigen').click();
    expect((await result).antworten).toHaveLength(3);
  }finally{await page.close();await s.schliessen()}
});

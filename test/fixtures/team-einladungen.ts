// Fiktives Beispiel für Einladungen in ein Team.
// 8 Entscheidungen in 3 Runden, so wie Claude sie stellt, wenn jeweils die Empfehlung gewählt wird.
// „Mail-Versand“ (d6) gilt nur, solange der Einladungsweg (d2) „E-Mail mit Link“ ist; sonst wird sie gegenstandslos.
// Der Entwurf (Produktskizze und Steckbrief) ist mit den Empfehlungen aufgelöst. Jede andere Option bringt ihre Änderung
// gegenüber diesem Entwurf mit. Begriffe und ADRs entstehen, sobald ihre Entscheidung beantwortet ist,
// und kommen mit der nächsten Runde. Jede Runde trägt den ganzen Entscheidungsbaum.
// Die Produktskizze ist ein Baum aus Bausteinen ohne Positionen (ADR 0004): vier Schritte der Nutzerreise auf dem Blatt
// Screens, vier Stufen der Zeitleiste auf dem Blatt Architektur.
// Am Ende der Datei steht die Gestaltung: ein drittes Blatt mit Stimmung, Farbe, Hell/Dunkel und Ton als Entscheidungen.
import { entwurfMit } from '../../seite/aenderung.js';
import { finden, mitKennungen } from '../../seite/bausteine.js';
import type { Aenderung, BaumEintrag, Baustein, Entscheidung, Entwurf, Gestaltung, Rundendaten } from '../../src/rundendaten.js';

export const vorhaben = 'Team-Einladungen';
export const idee = 'Neue Leute sollen ohne Support ins Team kommen.';

/** Die Produktskizze; Bestand ist, was es in der App schon gibt. */
export const entwurf: Entwurf = {
  blaetter: ['screens', 'architektur'],
  bausteine: mitKennungen([
    {
      typ: 'schritt',
      id: 'st1',
      titel: 'Im Team einladen',
      text: 'Im Team-Screen steht der Button zum Einladen, darunter die offenen Einladungen.',
      kinder: [
        {
          typ: 'fenster',
          id: 's1',
          art: 'browser',
          adresse: 'example.org/team',
          bestand: true,
          kinder: [
            {
              typ: 'kopfzeile',
              id: 's1k',
              titel: 'Team',
              kinder: [{ typ: 'abstand' }, { typ: 'button', id: 's1btn', text: 'Einladen', klein: true, entscheidung: 'd1' }],
            },
            {
              typ: 'stapel',
              id: 's1i',
              kinder: [
                {
                  typ: 'liste',
                  id: 's1l',
                  kinder: [
                    { typ: 'eintrag', id: 's1r1', titel: 'Mara', zusatz: 'Admin', symbol: 'person' },
                    { typ: 'eintrag', id: 's1r2', titel: 'Jonas', symbol: 'person' },
                    { typ: 'eintrag', id: 's1r3', titel: 'Lea', symbol: 'person' },
                  ],
                },
                { typ: 'meta', id: 's1note', text: 'Einladen: nur Admins', entscheidung: 'd1' },
                {
                  typ: 'abschnitt',
                  id: 's1oiH',
                  titel: 'Offene Einladungen',
                  entscheidung: 'd7',
                  kinder: [
                    {
                      typ: 'liste',
                      id: 's1oi',
                      kinder: [
                        { typ: 'eintrag', id: 's1oi1', titel: 'Nina · 5 T.', symbol: 'mail', entscheidung: 'd7' },
                        { typ: 'eintrag', id: 's1oi2', titel: 'Ali · 2 T.', symbol: 'mail', entscheidung: 'd7' },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      typ: 'schritt',
      id: 'st2',
      titel: 'Einladung schreiben',
      text: 'Adresse eintragen, Rolle wählen, senden.',
      kinder: [
        {
          typ: 'fenster',
          id: 's2',
          art: 'browser',
          adresse: 'example.org/team/einladen',
          titel: 'Einladen',
          entscheidung: 'd2',
          kinder: [
            {
              typ: 'stapel',
              id: 's2i',
              kinder: [
                { typ: 'ueberschrift', id: 's2h', text: 'Neues Mitglied einladen' },
                { typ: 'feld', id: 's2f', beschriftung: 'E-Mail-Adresse', wert: 'nina@example.org', symbol: 'mail', entscheidung: 'd2' },
                { typ: 'feld', id: 's2r', beschriftung: 'Rolle', wert: 'Mitglied', entscheidung: 'd3' },
                { typ: 'meta', id: 's2n', text: 'gültig 7 Tage', entscheidung: 'd4' },
                { typ: 'button', id: 's2b', text: 'Einladung senden', betont: true, entscheidung: 'd2' },
              ],
            },
          ],
        },
      ],
    },
    {
      typ: 'schritt',
      id: 'st3',
      titel: 'Die Einladung kommt an',
      text: 'Die eingeladene Person bekommt eine E-Mail mit persönlichem Link.',
      kinder: [
        {
          typ: 'fenster',
          id: 's3',
          art: 'app',
          titel: 'E-Mail',
          entscheidung: 'd2',
          kinder: [
            {
              typ: 'stapel',
              id: 's3i',
              kinder: [
                { typ: 'text', id: 's3t', text: 'Mara lädt dich ein', entscheidung: 'd2' },
                { typ: 'meta', id: 's3n', text: 'gültig 7 Tage', entscheidung: 'd4' },
                { typ: 'button', id: 's3b', text: 'Beitreten', betont: true, entscheidung: 'd2' },
              ],
            },
          ],
        },
      ],
    },
    {
      typ: 'schritt',
      id: 'st4',
      titel: 'Willkommen im Team',
      text: 'Zuerst ein Willkommen mit Teamname, dann der Beitritt.',
      kinder: [
        {
          typ: 'fenster',
          id: 's4',
          art: 'browser',
          adresse: 'example.org/j/k3f9',
          titel: 'Willkommen',
          entscheidung: 'd5',
          kinder: [
            {
              typ: 'stapel',
              id: 's4i',
              kinder: [
                { typ: 'ueberschrift', id: 's4w1', text: 'Team Studio', entscheidung: 'd5' },
                { typ: 'meta', id: 's4w2', text: '6 Mitglieder', entscheidung: 'd5' },
                { typ: 'button', id: 's4b', text: 'Beitreten', betont: true, entscheidung: 'd5' },
              ],
            },
          ],
        },
      ],
    },
    { typ: 'stufe', id: 'ka1', zeit: 'Klick', kinder: [{ typ: 'knoten', id: 'kw', titel: 'Web-App', symbol: 'welt', bestand: true }] },
    {
      typ: 'stufe',
      id: 'ka2',
      zeit: 'sofort',
      kinder: [
        { typ: 'knoten', id: 'kapi', titel: 'API', symbol: 'server', bestand: true },
        {
          typ: 'knoten',
          id: 'kinv',
          titel: 'Einladungs-Service',
          symbol: 'mail',
          entscheidung: 'd2',
          kinder: [
            { typ: 'zeile', id: 'kinv2db', text: 'Tokens · 7 Tage', entscheidung: 'd4' },
            { typ: 'zeile', id: 'kinv2not', text: 'Mail über den Notification-Service', entscheidung: 'd6' },
          ],
        },
        { typ: 'beispiel', id: 'kbsp', symbol: 'mail', text: 'Einladung an nina@example.org' },
      ],
    },
    { typ: 'stufe', id: 'ka3', zeit: 'danach', kinder: [{ typ: 'knoten', id: 'knot', titel: 'Notification-Service', symbol: 'glocke', bestand: true }] },
    {
      typ: 'stufe',
      id: 'ka4',
      zeit: 'bleibt',
      kinder: [
        { typ: 'knoten', id: 'kdb', titel: 'Datenbank', symbol: 'datenbank', bestand: true },
        { typ: 'knoten', id: 'kbill', titel: 'Abrechnung', symbol: 'euro', bestand: true },
      ],
    },
  ]),
  // Der Steckbrief aus dem Prototyp; Zeilen ohne Entscheidung stehen fest, Offene Risiken gibt es erst bei anderen Optionen.
  steckbrief: [
    { abschnitt: 'Problem', text: 'Neue Leute kommen nur über den Support ins Team.' },
    { abschnitt: 'Nutzer:in', text: 'Team-Admins laden ein, Eingeladene treten bei.', entscheidung: 'd1' },
    { abschnitt: 'Kernablauf', text: 'Einladung per E-Mail mit persönlichem Link.', entscheidung: 'd2' },
    { abschnitt: 'Kernablauf', text: 'Zuerst ein Willkommen mit Teamname und Absender.', entscheidung: 'd5' },
    { abschnitt: 'Umfang', text: 'Die Rolle wird beim Einladen gewählt.', entscheidung: 'd3' },
    { abschnitt: 'Umfang', text: 'Einladungen gelten 7 Tage.', entscheidung: 'd4' },
    { abschnitt: 'Umfang', text: 'Versand über den bestehenden Notification-Service.', entscheidung: 'd6' },
    { abschnitt: 'Umfang', text: 'Offene Einladungen stehen im Team-Screen.', entscheidung: 'd7' },
    { abschnitt: 'Nicht-Ziele', text: 'Teams zusammenlegen.' },
    { abschnitt: 'Nicht-Ziele', text: 'Ein Limit für Einladungen.', entscheidung: 'd8' },
  ],
};

/** Ein Baustein irgendwo im Entwurf. */
export function bausteinIn(e: Pick<Entwurf, 'bausteine'> | undefined, id: string): Baustein | undefined {
  return e && finden(e.bausteine, id);
}

/** Ein Baustein des Entwurfs mit anderen Feldern, für `geaendert`: ohne `kinder`, er behält also seine bisherigen. */
function mit(id: string, felder: Partial<Baustein>): Baustein {
  const b = bausteinIn(entwurf, id);
  if (!b) throw new Error(`Baustein ${id} fehlt im Entwurf`);
  const { kinder: _, ...ohneKinder } = b;
  return { ...ohneKinder, ...felder };
}

const option = (key: string, name: string, aenderung?: Aenderung) => ({ key, name, ...(aenderung && { aenderung }) });

// Neue Bausteine und Steckbrief-Zeilen einer Option nennen ihre Entscheidung nicht: Sie gehören zu der Entscheidung,
// deren Option sie bringt. Jeder neue Baustein nennt seinen Platz: `in`, dazu `vor` oder `nach`.

export const werLaedtEin: Entscheidung = {
  id: 'd1',
  kurz: 'Wer lädt ein',
  frage: 'Wer darf einladen?',
  voraussetzungen: [],
  optionen: [
    option('admins', 'Nur Admins'),
    option('all', 'Alle Mitglieder', {
      geaendert: [mit('s1note', { text: 'Einladen: alle' })],
      steckbrief: [
        { abschnitt: 'Nutzer:in', text: 'Alle Mitglieder laden ein, Eingeladene treten bei.' },
        { abschnitt: 'Offene Risiken', text: 'Spam durch Masseneinladungen.' },
      ],
    }),
    option('approve', 'Alle, Admin gibt frei', {
      neu: [
        {
          typ: 'abschnitt',
          id: 's1apH',
          titel: 'Wartet auf Freigabe',
          in: 's1i',
          vor: 's1oiH',
          kinder: [{ typ: 'liste', id: 's1ap', kinder: [{ typ: 'eintrag', id: 's1apR', titel: 'Tom · vorgeschlagen', symbol: 'person' }] }],
        },
        { typ: 'knoten', id: 'kappr', titel: 'Freigabe', symbol: 'haken', in: 'ka2', vor: 'kinv' },
      ],
      geaendert: [mit('s1btn', { text: 'Vorschlagen' })],
      entfernt: ['s1note'],
      steckbrief: [{ abschnitt: 'Nutzer:in', text: 'Mitglieder schlagen vor, Admins geben frei.' }],
    }),
  ],
  empfehlung: 'admins',
  mehr: 'Bestimmt, wer den Einladen-Button sieht. Empfehlung: nur Admins, weil das Missbrauch am besten verhindert und sich später leicht öffnen lässt.',
  blatt: 'screens',
};

export const einladungsweg: Entscheidung = {
  id: 'd2',
  kurz: 'Einladungsweg',
  frage: 'Wie kommt die Einladung an?',
  voraussetzungen: [],
  optionen: [
    option('mail', 'E-Mail mit Link'),
    option('code', 'Einladungscode', {
      neu: [{ typ: 'feld', id: 's3f', wert: '_ _ _ – _ _ _', in: 's3i', nach: 's3t' }],
      geaendert: [
        mit('s1oi1', { titel: '7KQ… · 5 T.' }),
        mit('s1oi2', { titel: 'M2P… · 2 T.' }),
        mit('s2', { titel: 'Code erzeugen' }),
        mit('s2f', { beschriftung: 'Einladungscode', wert: '7KQ-29X', symbol: 'schluessel' }),
        mit('s2b', { text: 'Code kopieren' }),
        mit('st3', { titel: 'Der Code kommt an', text: 'Die eingeladene Person bekommt den Code und gibt ihn ein.' }),
        mit('s3', { titel: 'Beitreten' }),
        mit('s3t', { text: 'Code eingeben' }),
        mit('s3b', { text: 'Weiter' }),
        mit('kinv', { titel: 'Code-Service' }),
      ],
      entfernt: ['s3n'], // ohne E-Mail steht die Gültigkeit nicht in einer Mail
      gegenstandslos: ['d6'], // ohne E-Mail kein Mail-Versand
      steckbrief: [{ abschnitt: 'Kernablauf', text: 'Einladung per Code, den man weitergibt.' }],
    }),
    option('link', 'Teilbarer Team-Link', {
      neu: [{ typ: 'feld', id: 's3f', wert: 'example.org/j/k3f9', symbol: 'link', in: 's3i', nach: 's3t' }],
      geaendert: [
        mit('s1oi1', { titel: 'Team-Link aktiv' }),
        mit('s2', { titel: 'Team-Link' }),
        mit('s2f', { beschriftung: 'Team-Link', wert: 'example.org/j/k3f9', symbol: 'link' }),
        mit('s2b', { text: 'Link kopieren' }),
        mit('s3', { titel: 'Messenger' }),
        mit('s3t', { text: 'Link von Mara' }),
        mit('kinv', { titel: 'Link-Service' }),
      ],
      entfernt: ['s1oi2', 's3n'],
      gegenstandslos: ['d6'],
      steckbrief: [
        { abschnitt: 'Kernablauf', text: 'Ein Team-Link, den man teilt.' },
        { abschnitt: 'Offene Risiken', text: 'Der Team-Link kann weitergereicht werden.' },
      ],
    }),
  ],
  empfehlung: 'mail',
  mehr: 'Formt den ganzen Ablauf vom Einladen bis zum Beitritt. Empfehlung: E-Mail mit Link, persönlich und nachvollziehbar, ohne Abtippen.',
  blatt: 'screens',
};

export const ersterScreen: Entscheidung = {
  id: 'd5',
  kurz: 'Erster Screen',
  frage: 'Was sieht die eingeladene Person zuerst?',
  voraussetzungen: [],
  optionen: [
    option('welcome', 'Willkommen mit Teamname'),
    option('signup', 'Direkt Konto anlegen', {
      neu: [
        { typ: 'feld', id: 's4s1', beschriftung: 'Name', platzhalter: 'Dein Name', in: 's4i', vor: 's4b' },
        { typ: 'feld', id: 's4s2', beschriftung: 'Passwort', platzhalter: 'Mindestens 12 Zeichen', in: 's4i', vor: 's4b' },
      ],
      geaendert: [mit('s4', { titel: 'Konto anlegen' }), mit('s4b', { text: 'Konto anlegen' })],
      entfernt: ['s4w1', 's4w2'],
      steckbrief: [{ abschnitt: 'Kernablauf', text: 'Zuerst direkt die Kontoanlage.' }],
    }),
    option('board', 'Direkt das Board', {
      neu: [
        {
          typ: 'liste',
          id: 's4c',
          in: 's4i',
          kinder: [
            { typ: 'eintrag', id: 's4c1', titel: 'To do', symbol: 'kasten' },
            { typ: 'eintrag', id: 's4c2', titel: 'In Arbeit', symbol: 'uhr' },
            { typ: 'eintrag', id: 's4c3', titel: 'Erledigt', symbol: 'haken' },
          ],
        },
      ],
      geaendert: [mit('s4', { titel: 'Board' })],
      entfernt: ['s4w1', 's4w2', 's4b'],
      steckbrief: [{ abschnitt: 'Kernablauf', text: 'Direkt ins Board, Konto später.' }],
    }),
  ],
  empfehlung: 'welcome',
  mehr: 'Der erste Eindruck entscheidet, ob die Einladung angenommen wird. Empfehlung: ein Willkommen mit Teamname und Absender, Vertrauen vor Formular.',
  blatt: 'screens',
};

export const rolle: Entscheidung = {
  id: 'd3',
  kurz: 'Rolle',
  frage: 'Wird die Rolle beim Einladen festgelegt?',
  voraussetzungen: ['d1'],
  optionen: [
    option('pick', 'Ja, Rolle wählen'),
    option('member', 'Nein, immer Mitglied', {
      entfernt: ['s2r'],
      steckbrief: [{ abschnitt: 'Umfang', text: 'Eingeladene sind immer Mitglied.' }],
    }),
  ],
  empfehlung: 'pick',
  mehr: 'Hängt davon ab, wer einlädt. Empfehlung: Rolle gleich wählen, das spart den zweiten Schritt danach.',
  blatt: 'screens',
};

export const gueltigkeit: Entscheidung = {
  id: 'd4',
  kurz: 'Gültigkeit',
  frage: 'Wie lange gilt eine Einladung?',
  voraussetzungen: ['d2'],
  optionen: [
    option('7d', '7 Tage'),
    option('48h', '48 Stunden', {
      geaendert: [
        mit('s1oi1', { titel: 'Nina · 31 Std.' }),
        mit('s1oi2', { titel: 'Ali · 9 Std.' }),
        mit('s2n', { text: 'gültig 48 Std.' }),
        mit('s3n', { text: 'gültig 48 Std.' }),
        mit('kinv2db', { text: 'Tokens · 48 Std.' }),
      ],
      steckbrief: [{ abschnitt: 'Umfang', text: 'Einladungen gelten 48 Stunden.' }],
    }),
    option('inf', 'Unbegrenzt', {
      geaendert: [
        mit('s1oi1', { titel: 'Nina · offen' }),
        mit('s1oi2', { titel: 'Ali · offen' }),
        mit('s2n', { text: 'unbegrenzt gültig' }),
        mit('s3n', { text: 'unbegrenzt gültig' }),
        mit('kinv2db', { text: 'Tokens · unbegrenzt' }),
      ],
      steckbrief: [
        { abschnitt: 'Umfang', text: 'Einladungen laufen nie ab.' },
        { abschnitt: 'Offene Risiken', text: 'Alte Links bleiben für immer gültig.' },
      ],
    }),
  ],
  empfehlung: '7d',
  mehr: 'Kurz ist sicherer, lang ist bequemer. Empfehlung: 7 Tage, das deckt Wochenende und Urlaub ab.',
  blatt: 'architektur',
};

export const mailVersand: Entscheidung = {
  id: 'd6',
  kurz: 'Mail-Versand',
  frage: 'Wer verschickt die Einladungs-Mails?',
  voraussetzungen: ['d2'],
  optionen: [
    option('notif', 'Bestehender Notification-Service'),
    option('queue', 'Eigene Mail-Queue', {
      neu: [{ typ: 'knoten', id: 'kq', titel: 'Mail-Queue', symbol: 'liste', in: 'ka3', kinder: [{ typ: 'zeile', id: 'ksmtp', text: 'SMTP' }] }],
      entfernt: ['kinv2not'],
      steckbrief: [{ abschnitt: 'Umfang', text: 'Versand über eine eigene Mail-Queue.' }],
    }),
  ],
  empfehlung: 'notif',
  mehr: 'Im Code gibt es schon einen Notification-Service mit Mail-Vorlagen. Empfehlung: ihn nutzen, statt einen zweiten Versandweg zu bauen.',
  blatt: 'architektur',
};

export const limit: Entscheidung = {
  id: 'd8',
  kurz: 'Limit',
  frage: 'Gibt es ein Limit für Einladungen?',
  voraussetzungen: ['d1'],
  optionen: [
    option('none', 'Kein Limit in v1'),
    // Mit einem Limit fällt das Nicht-Ziel weg, und eine Zeile im Umfang kommt dazu.
    option('20', '20 offene pro Team', {
      neu: [{ typ: 'zeile', id: 'klim', text: 'max. 20 offene', in: 'kinv' }],
      steckbrief: [{ abschnitt: 'Umfang', text: 'Höchstens 20 offene Einladungen pro Team.' }],
    }),
    option('plan', 'Je nach Tarif', {
      neu: [{ typ: 'zeile', id: 'kinv2bill', text: 'Tarif-Limit', in: 'kbill' }],
      steckbrief: [{ abschnitt: 'Umfang', text: 'Das Limit hängt am Tarif.' }],
    }),
  ],
  empfehlung: 'none',
  mehr: 'Ein Limit bremst Spam, kostet aber Aufwand. Empfehlung: in v1 keins, weil ohnehin nur wenige einladen dürfen.',
  blatt: 'architektur',
};

export const offeneEinladungen: Entscheidung = {
  id: 'd7',
  kurz: 'Offene Einladungen',
  frage: 'Wo sieht man offene Einladungen?',
  voraussetzungen: ['d1', 'd4'],
  optionen: [
    option('list', 'Liste im Team-Screen'),
    option('page', 'Eigener Screen', {
      neu: [
        { typ: 'eintrag', id: 's1oiL', titel: 'Einladungen →', symbol: 'mail', in: 's1l' },
        {
          typ: 'schritt',
          id: 'st5',
          titel: 'Offene Einladungen ansehen',
          text: 'Ein eigener Screen listet, wer noch nicht beigetreten ist.',
          nach: 'st1',
          kinder: [
            {
              typ: 'fenster',
              id: 's5',
              art: 'browser',
              adresse: 'example.org/team/einladungen',
              titel: 'Einladungen',
              kinder: [
                {
                  typ: 'liste',
                  id: 's5l',
                  kinder: [
                    { typ: 'eintrag', id: 's5r1', titel: 'Nina · 5 T.', symbol: 'mail' },
                    { typ: 'eintrag', id: 's5r2', titel: 'Ali · 2 T.', symbol: 'mail' },
                  ],
                },
              ],
            },
          ],
        },
      ],
      entfernt: ['s1oiH'],
      steckbrief: [{ abschnitt: 'Umfang', text: 'Offene Einladungen haben einen eigenen Screen.' }],
    }),
    option('none', 'Nicht in v1', {
      entfernt: ['s1oiH'],
      steckbrief: [{ abschnitt: 'Nicht-Ziele', text: 'Offene Einladungen verwalten.' }],
    }),
  ],
  empfehlung: 'list',
  mehr: 'Ohne Übersicht verschwinden Einladungen im Nichts. Empfehlung: eine kurze Liste im Team-Screen, mit Ablauf.',
  blatt: 'screens',
};

export const einladung = { name: 'Einladung', definition: 'Eine persönliche Aufforderung per E-Mail, einem Team beizutreten.' };
export const teamAdmin = { name: 'Team-Admin', definition: 'Ein Mitglied, das einladen und Rollen vergeben darf.' };
export const ablauf = { name: 'Ablauf', definition: 'Der Zeitpunkt, ab dem eine Einladung nicht mehr gilt.' };
export const adrMailVersand = { nummer: '0001', titel: 'Einladungs-Mails über den bestehenden Notification-Service' };

/**
 * Der Entscheidungsbaum, wie Claude ihn jeder Runde mitgibt, hier in der Reihenfolge der IDs. `gegenstandslos` nennt
 * Entscheidungen, die eine Antwort hinfällig gemacht hat, z. B. Mail-Versand (d6) bei einem Einladungscode.
 */
export const baum = (...gegenstandslos: string[]): BaumEintrag[] =>
  [werLaedtEin, einladungsweg, rolle, gueltigkeit, ersterScreen, mailVersand, offeneEinladungen, limit].map(
    ({ id, kurz, voraussetzungen }) => ({ id, kurz, voraussetzungen, aktiv: !gegenstandslos.includes(id) }),
  );

export const runde1: Rundendaten = { runde: 1, entscheidungen: [werLaedtEin, einladungsweg, ersterScreen], baum: baum(), entwurf };
export const runde2: Rundendaten = {
  runde: 2,
  entscheidungen: [rolle, gueltigkeit, mailVersand, limit],
  baum: baum(),
  entwurf,
  neu: { begriffe: [einladung, teamAdmin] }, // nach Wer lädt ein und Einladungsweg
};
export const runde3: Rundendaten = {
  runde: 3,
  entscheidungen: [offeneEinladungen],
  baum: baum(),
  entwurf,
  neu: { begriffe: [ablauf], adrs: [adrMailVersand] }, // nach Gültigkeit und Mail-Versand
};

/**
 * Runde 2, wenn in Runde 1 der Einladungscode gewählt wurde: Mail-Versand ist gegenstandslos und wird nicht gestellt.
 * Der Entwurf zeigt hier noch den Mail-Pfeil und die Steckbrief-Zeile von Mail-Versand; das Studio blendet sie aus.
 */
export const runde2MitCode: Rundendaten = { runde: 2, entscheidungen: [rolle, gueltigkeit, limit], baum: baum('d6'), entwurf };

/** Der Entwurf, nachdem für die Gültigkeit „48 Stunden“ statt der Empfehlung gewählt wurde. */
export const entwurfMit48h = entwurfMit(entwurf, [{ entscheidung: gueltigkeit, option: '48h' }]);

/**
 * Die Gültigkeit, wenn sie nach „48 Stunden“ Zu prüfen ist: Claude stellt sie mit der alten Antwort vormarkiert und
 * löst den Entwurf mit ihr auf (`entwurfMit48h`). Die Empfehlung „7 Tage“ bringt deshalb ihre Änderung mit.
 */
export const gueltigkeitMit48h: Entscheidung = {
  ...gueltigkeit,
  vormarkiert: '48h',
  optionen: [
    option('7d', '7 Tage', {
      geaendert: ['s1oi1', 's1oi2', 's2n', 's3n', 'kinv2db'].map((id) => mit(id, {})),
      steckbrief: [{ abschnitt: 'Umfang', text: 'Einladungen gelten 7 Tage.' }],
    }),
    option('48h', '48 Stunden'),
    ...gueltigkeit.optionen.filter((o) => o.key === 'inf'),
  ],
};

// ---------- Gestaltung ----------
// Das Aussehen der Team-App als drittes Blatt: sieben Gestaltungswerte, aufgelöst mit den Empfehlungen. Die Stimmung
// kommt zuerst; jede ihrer Optionen setzt die übrigen Werte als Entwurf. Farbe, Hell/Dunkel und Ton folgen; Schrift,
// Kanten und Flächen stehen im Baum, werden hier aber nicht gestellt. Die Dichte hat keine Entscheidung und steht fest.

/** Die Gestaltung, wie die empfohlene Stimmung „Ruhig“ sie setzt. Gestaltet gezeigt wird der Team-Screen. */
export const gestaltung: Gestaltung = {
  stimmung: { wert: 'Ruhig', entscheidung: 'g1' },
  farbe: { wert: { name: 'Blau', wert: '#2f5bea' }, entscheidung: 'g2' },
  modus: { wert: 'hell', entscheidung: 'g3' },
  schrift: { wert: 'sachlich', entscheidung: 'g4' },
  kanten: { wert: 'sanft', entscheidung: 'g5' },
  flaechen: { wert: 'linie', entscheidung: 'g6' },
  dichte: { wert: 'ausgewogen' },
  fenster: 's1',
};

/** Der Entwurf mit dem Blatt Gestaltung; der Ton der Texte hat eine Zeile im Steckbrief. */
export const entwurfMitGestaltung: Entwurf = {
  ...entwurf,
  blaetter: ['screens', 'architektur', 'gestaltung'],
  steckbrief: [...entwurf.steckbrief, { abschnitt: 'Umfang', text: 'Die App spricht sachlich.', entscheidung: 'g7' }],
  gestaltung,
};

export const stimmung: Entscheidung = {
  id: 'g1',
  kurz: 'Stimmung',
  frage: 'Wie soll sich die Team-App anfühlen?',
  voraussetzungen: [],
  optionen: [
    option('ruhig', 'Ruhig'),
    option('warm', 'Warm', {
      gestaltung: { stimmung: 'Warm', farbe: { name: 'Koralle', wert: '#e8573f' }, schrift: 'freundlich', kanten: 'rund', flaechen: 'schatten', dichte: 'luftig' },
      steckbrief: [],
    }),
    option('mutig', 'Mutig', {
      gestaltung: { stimmung: 'Mutig', farbe: { name: 'Violett', wert: '#6d3bf5' }, modus: 'dunkel', schrift: 'technisch', kanten: 'eckig', flaechen: 'farbe', dichte: 'kompakt' },
      steckbrief: [],
    }),
    option('edel', 'Edel', {
      gestaltung: { stimmung: 'Edel', farbe: { name: 'Tanne', wert: '#1f6b52' }, schrift: 'editorial', kanten: 'eckig', dichte: 'luftig' },
      steckbrief: [],
    }),
  ],
  empfehlung: 'ruhig',
  mehr: 'Die Stimmung setzt Farbe, Schrift, Kanten, Flächen und Dichte als Entwurf. Empfehlung: ruhig und sachlich, die App ist ein Arbeitswerkzeug.',
  blatt: 'gestaltung',
};

export const farbe: Entscheidung = {
  id: 'g2',
  kurz: 'Farbe',
  frage: 'Welche Farbe trägt die Team-App?',
  voraussetzungen: ['g1'],
  optionen: [
    option('blau', 'Blau'),
    option('tanne', 'Tanne', { gestaltung: { farbe: { name: 'Tanne', wert: '#1f6b52' } }, steckbrief: [] }),
    option('bernstein', 'Bernstein', { gestaltung: { farbe: { name: 'Bernstein', wert: '#c9820a' } }, steckbrief: [] }),
  ],
  empfehlung: 'blau',
  mehr: 'Eine Farbe für Knöpfe, Auswahl und Hervorhebungen. Empfehlung: Blau, es passt zur ruhigen Stimmung.',
  blatt: 'gestaltung',
};

export const hellDunkel: Entscheidung = {
  id: 'g3',
  kurz: 'Hell / Dunkel',
  frage: 'Hell oder dunkel?',
  voraussetzungen: ['g1'],
  optionen: [option('hell', 'Hell'), option('dunkel', 'Dunkel', { gestaltung: { modus: 'dunkel' }, steckbrief: [] })],
  empfehlung: 'hell',
  mehr: 'Teams arbeiten tagsüber im Büro. Empfehlung: hell.',
  blatt: 'gestaltung',
};

/** Der Ton hat keinen Gestaltungswert: Seine Optionen texten Bausteine um. */
export const ton: Entscheidung = {
  id: 'g7',
  kurz: 'Ton',
  frage: 'Wie spricht die Team-App?',
  voraussetzungen: ['g1'],
  optionen: [
    option('sachlich', 'Sachlich'),
    option('locker', 'Locker', {
      geaendert: [
        mit('s1btn', { text: 'Leute dazuholen' }),
        mit('s1note', { text: 'Nur Admins holen Leute dazu' }),
        mit('s2b', { text: 'Los, einladen' }),
      ],
      steckbrief: [{ abschnitt: 'Umfang', text: 'Die App duzt und spricht locker.' }],
    }),
  ],
  empfehlung: 'sachlich',
  mehr: 'Der Ton zeigt sich in Knöpfen und Hinweisen. Empfehlung: sachlich, wie die übrige App.',
  blatt: 'gestaltung',
};

/** Der Entscheidungsbaum mit den Entscheidungen zur Gestaltung; Schrift, Kanten und Flächen kommen in späteren Runden. */
export const baumMitGestaltung: BaumEintrag[] = [
  ...baum(),
  ...[stimmung, farbe, hellDunkel].map(({ id, kurz, voraussetzungen }) => ({ id, kurz, voraussetzungen, aktiv: true })),
  { id: 'g4', kurz: 'Schrift', voraussetzungen: ['g1'], aktiv: true },
  { id: 'g5', kurz: 'Kanten', voraussetzungen: ['g1'], aktiv: true },
  { id: 'g6', kurz: 'Flächen', voraussetzungen: ['g1'], aktiv: true },
  { id: ton.id, kurz: ton.kurz, voraussetzungen: ton.voraussetzungen, aktiv: true },
];

/** Die Stimmung zuerst, allein in ihrer Runde. */
export const gestaltungsrunde1: Rundendaten = { runde: 1, entscheidungen: [stimmung], baum: baumMitGestaltung, entwurf: entwurfMitGestaltung };
/** Danach die übrigen Werte und der Ton, hier nach der Antwort „Ruhig“. */
export const gestaltungsrunde2: Rundendaten = {
  runde: 2,
  entscheidungen: [farbe, hellDunkel, ton],
  baum: baumMitGestaltung,
  entwurf: entwurfMitGestaltung,
};

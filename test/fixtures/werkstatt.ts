// Fiktives Reparaturcafé mit allen Bausteintypen. Die erste Runde liefert bereits
// getroffene Entscheidungen. In der zweiten sind einzelne Fragen noch offen.
import { mitKennungen } from '../../seite/bausteine.js';
import type { BausteinEingabe, Bausteintyp, Entscheidung, Entwurf, Rundendaten } from '../../src/rundendaten.js';

export const vorhaben = 'Werkstattplanung';
export const idee = 'Ein Reparaturcafé koordiniert Termine, Werkbänke und Material.';

/** Alle Entscheidungen des Vorhabens mit ihrem Kurznamen. */
const D: Record<string, string> = {
  d2: 'Rad, Holz und Textil',
  d4: 'Tagesplan der Werkstatt',
  d5: 'Werkzeug prüfen',
  d7: 'Lesbarer Aushang',
  d9: 'Eine Spalte pro Schicht',
  d10: 'Termin reservieren',
  d11: 'Tagesplan ansehen',
  d13: 'Meine Schichten',
  d15: 'Ansichten des Tagesplans',
  d16: 'Lageplan mit Stationen',
  d17: 'Team korrigiert Termine',
  d18: 'Notizen zum Termin',
  d19: 'Treffpunkt im Chat',
  d20: 'Werkzeug und Material',
  d21: 'Werkzeuglager vor Ort',
  d22: 'Sprachauswahl am Empfang',
  d23: 'Schichtleitung wählt Plätze',
  d24: 'Reine Web-App',
  d25: 'Gegenstand angeben',
  d26: 'Stern für dringende Aufträge',
  d27: 'Hinweise zur Reparatur',
  d28: 'Erste Beratung kostenlos',
  d29: 'Materialpakete',
  d30: 'Freie Stationen hervorheben',
  d32: 'Einkaufsliste drucken',
  d33: 'Schicht schließen',
  d35: 'Pause eintragen',
  d36: 'Material erfassen',
  d37: 'Fortschritt am Platz',
  d38: 'Wegweiser',
  d39: 'Pause beenden',
  d40: 'Material aus CSV einlesen',
  d41: 'Importfortschritt anzeigen',
  d42: 'Station umbenennen',
  d43: 'Material für 8 € anbieten',
  d44: 'Einzeltermine',
  d45: 'Farbige Schilder',
};
/** Die Frontier der zweiten Runde. */
const FRONTIER = ['d39', 'd40', 'd41', 'd42', 'd43', 'd44', 'd45'];

type Felder = Omit<BausteinEingabe, 'typ' | 'kinder'>;
/** Ein Baustein: Typ, Felder, was unter ihm hängt. */
const b = (typ: Bausteintyp, felder: Felder = {}, ...kinder: (BausteinEingabe | null)[]): BausteinEingabe => ({
  typ,
  ...felder,
  ...(kinder.length && { kinder: kinder.filter((k) => k !== null) }),
});

const punkt = (symbol: string, text: string, wer?: string) => b('punkt', { symbol, text, ...(wer && { wer }) });
const INSELN = {
  teile: (felder: Felder = {}) =>
    b('insel', { titel: 'Ersatzteile', motiv: 'kisten', text: 'Die Kette braucht ein neues Glied.', entscheidung: 'd38', ...felder }, punkt('stern', 'Zwei Ketten auf Lager')),
  rad: (felder: Felder = {}, ...davor: BausteinEingabe[]) =>
    b(
      'insel',
      { titel: 'Radwerkstatt', motiv: 'turm', text: 'Vor dem Einbau den Reifen prüfen.', entscheidung: 'd38', ...felder },
      ...davor,
      { ...punkt('stern', 'Speichen am Vorderrad prüfen'), entscheidung: 'd26' },
      { ...punkt('kasten', 'Speichen bestellen', 'Jule'), entscheidung: 'd27' },
    ),
  team: (felder: Felder = {}) =>
    b('insel', { titel: 'Nähtisch', motiv: 'gruppe', entscheidung: 'd45', ...felder }, b('zitat', { text: 'Die Nadel ist stumpf.', wer: 'Tom' })),
  holz: (felder: Felder = {}) =>
    b('insel', { titel: 'Holzbank', motiv: 'haus', text: 'Ein Regal wackelt.', entscheidung: 'd38', ...felder }, punkt('kasten', 'Schrauben sortieren', 'Malik')),
  preise: (felder: Felder = {}) =>
    b('insel', { titel: 'Reifen', entsteht: true, entscheidung: 'd37', ...felder }, b('fortschritt', { anteil: 0.62, text: 'Vier von sechs Plätzen' })),
};

const fensterChat = (id: string, ...blasen: BausteinEingabe[]) =>
  b(
    'fenster',
    { id, art: 'meeting', titel: 'Werkstatttag', zusatz: 'Rad, Holz und Textil', bestand: true },
    b(
      'teilung',
      {},
      b(
        'kacheln',
        {},
        b('kachel', { name: 'Lara', text: 'LA' }),
        b('kachel', { name: 'Jule', text: 'JU' }),
        b('kachel', { name: 'Tom', text: 'TO' }),
        b('kachel', { id: `${id}_team`, name: 'Werkstatt', betont: true, entscheidung: 'd10' }),
      ),
      b('chat', { titel: 'Teamchat', zusatz: 'An alle', eingabe: 'Nachricht an alle …' }, ...blasen),
    ),
  );

const screens: BausteinEingabe[] = [
  b(
    'schritt',
    { id: 'start', titel: 'Termin anfragen', text: 'Eine Besucherin gibt an, was sie zur Reparatur mitbringt.' },
    b(
      'fenster',
      { id: 'w_start', art: 'browser', adresse: 'example.org', entscheidung: 'd24' },
      b('kopfzeile', { marke: 'Werkstatt' }, b('abstand'), b('avatar', { text: 'LA', name: 'Schichtleitung', entscheidung: 'd23' })),
      b(
        'stapel',
        {},
        b('ueberschrift', { ebene: 1, text: 'Was möchtest du reparieren?' }),
        b('text', { leise: true, text: 'Wir suchen einen passenden Platz für dich.' }),
        b(
          'reihe',
          {},
          b('feld', { id: 'start_link', symbol: 'fahrrad', wert: 'Fahrrad mit plattem Reifen', entscheidung: 'd25' }),
          b('button', { id: 'start_suche', text: 'Platz suchen', betont: true, entscheidung: 'd10' }),
        ),
        b('reihe', { id: 'start_stationen', entscheidung: 'd2' }, b('meta', { text: 'Stationen' }), b('chip', { text: 'Rad' }), b('chip', { text: 'Holz' }), b('chip', { text: 'Textil' })),
        b('meta', { id: 'start_gratis', text: 'Die erste Beratung ist kostenlos.', entscheidung: 'd28' }),
      ),
    ),
  ),
  b(
    'schritt',
    { id: 'hinweis', titel: 'Das Team bespricht die Anfrage', text: 'Die Werkstatt prüft, welches Werkzeug sie für das Fahrrad braucht.' },
    fensterChat(
      'w_chat',
      b(
        'blase',
        { id: 'chat_hinweis', wer: 'Werkstatt', zeit: '10:02', betont: true, entscheidung: 'd19' },
        b('text', {
          text: [
            'Für die Fahrradwerkstatt brauchen wir ',
            { text: 'eine Pumpe und zwei Reifenheber', entscheidung: 'd20', id: 'chat_werkzeug' },
            ' aus dem ',
            { text: 'Werkzeuglager', entscheidung: 'd21', id: 'chat_lager' },
            '.',
          ],
        }),
        b('verweis', { text: 'example.org/plan', entscheidung: 'd11' }),
        b('meta', { id: 'chat_hinweis_pause', text: 'Tragt eure Pausen im Plan ein.', entscheidung: 'd35' }),
      ),
    ),
  ),
  b(
    'schritt',
    {
      id: 'live',
      breit: true,
      titel: 'Der Lageplan zeigt freie Plätze',
      text: 'Für jede Station zeigt der Plan die nächsten Arbeiten.',
    },
    b(
      'fenster',
      { id: 'w_live', art: 'browser', adresse: 'example.org/plan', entscheidung: 'd4' },
      b(
        'kopfzeile',
        { titel: 'Werkstatttag' },
        b('chip', { text: 'Heute geöffnet', live: true }),
        b('chip', { text: 'Rad', symbol: 'video', entscheidung: 'd2' }),
        b('abstand'),
        b('avatare', { namen: ['JU', 'TO', 'SL'], text: '12 Helfende', entscheidung: 'd11' }),
        b('button', { id: 'live_teilen', text: 'Link teilen', symbol: 'link', klein: true, entscheidung: 'd11' }),
        b('button', { text: 'Beenden', leise: true, klein: true }),
      ),
      b(
        'bildflaeche',
        { id: 'live_flaeche', entscheidung: 'd16' },
        INSELN.rad({ id: 'i_rad' }),
        INSELN.preise({ id: 'i_neu' }),
        INSELN.team({ id: 'i_team' }),
        INSELN.teile({ id: 'i_budget' }),
        b('zoomleiste', { id: 'live_zoom', werte: ['Stationen', 'Aufträge', 'Hinweise'], aktiv: 'Stationen', entscheidung: 'd15' }),
        b('meta', { text: '★ Entscheidung · ☐ Aufgabe', entscheidung: 'd26' }),
      ),
    ),
  ),
  b(
    'schritt',
    { id: 'korrektur', titel: 'Die Schichtleitung ändert eine Station', text: 'Das Team kann Werkbänke umbenennen oder zusammenlegen.' },
    b(
      'fenster',
      { id: 'w_menu', art: 'browser', adresse: 'example.org/plan', entscheidung: 'd17' },
      b(
        'bildflaeche',
        {},
        INSELN.rad(
          { id: 'i_rad_m', markiert: true },
          b(
            'menue',
            { id: 'menu' },
            b('menuepunkt', { id: 'menu_umbenennen', symbol: 'text', text: 'Umbenennen', entscheidung: 'd42' }),
            b('menuepunkt', { symbol: 'zusammen', text: 'Zusammenlegen' }),
            b('menuepunkt', { symbol: 'trennen', text: 'Trennen' }),
          ),
          b('feld', { id: 'menu_feld', wert: 'Radwerkstatt', schreibmarke: true, entscheidung: 'd42' }),
        ),
        INSELN.teile({ id: 'i_budget_m' }),
        b('meta', { text: 'Mit Enter speichern' }),
      ),
    ),
  ),
  b(
    'schritt',
    { id: 'zuschauen', titel: 'Den Tagesplan lesen', text: 'Am Eingang sehen Gäste, welche Stationen gerade frei sind.' },
    b(
      'fenster',
      { id: 'w_viewer', art: 'browser', adresse: 'example.org/plan', entscheidung: 'd11' },
      b(
        'kopfzeile',
        { titel: 'Werkstatttag' },
        b('chip', { text: 'Live', live: true }),
        b('chip', { id: 'viewer_nur', text: 'Nur ansehen', symbol: 'auge' }),
        b('abstand'),
        b('chip', { id: 'viewer_sprache', text: 'Deutsch', symbol: 'welt', entscheidung: 'd22' }),
      ),
      b(
        'bildflaeche',
        {},
        INSELN.teile({ id: 'i_budget_v' }),
        INSELN.rad({ id: 'i_rad_v' }, b('chip', { id: 'viewer_gerade', text: 'Platz frei', live: true, entscheidung: 'd30' })),
        b('meta', { text: 'Du siehst die ganze Werkstatt.' }),
        b('button', { id: 'viewer_zurueck', text: 'Freie Plätze zeigen', symbol: 'zurueck', betont: true, klein: true, entscheidung: 'd30' }),
      ),
    ),
  ),
  b(
    'schritt',
    { id: 'Pause', titel: 'Mittagspause', text: 'Das Team meldet, wann die nächste Schicht beginnt.' },
    fensterChat(
      'w_stopp',
      b('blase', { id: 'chat_stopp', wer: 'Tom', zeit: '10:31', entscheidung: 'd35' }, b('text', { text: 'Pause' })),
      b('blase', { id: 'chat_pause', wer: 'Werkstatt', zeit: '10:31', betont: true, entscheidung: 'd35' }, b('text', { text: 'Die Fahrradstation macht kurz Pause.' })),
      b(
        'blase',
        { id: 'chat_weiter', wer: 'Werkstatt', zeit: '10:38', betont: true, entscheidung: 'd39' },
        b('text', { text: 'Die Fahrradstation ist wieder frei.' }),
        b('verweis', { text: 'example.org/plan' }),
      ),
    ),
  ),
  b(
    'schritt',
    { id: 'zoom', breit: true, titel: 'Den Reparaturauftrag öffnen', text: 'Der Plan führt von der Station zu den Hinweisen der Helfer.' },
    b(
      'ausschnitt',
      { id: 'zoom_inseln', titel: 'Stationen', entscheidung: 'd15' },
      b(
        'bildflaeche',
        {},
        INSELN.teile({ id: 'z1', klein: true }),
        INSELN.rad({ id: 'z2', klein: true }),
        INSELN.team({ id: 'z3', klein: true }),
        INSELN.holz({ id: 'z4', klein: true }),
      ),
    ),
    b(
      'ausschnitt',
      { id: 'zoom_szenen', titel: 'Aufträge', entscheidung: 'd9' },
      b('ueberschrift', { ebene: 3, text: 'Radwerkstatt' }),
      b('reihe', {}, b('szene', { titel: 'Werkzeug', motiv: 'haus' }), b('szene', { titel: '14. Oktober', motiv: 'turm' }), b('szene', { titel: 'Hilfe holen', motiv: 'gruppe' })),
      punkt('stern', 'Speichen am Vorderrad prüfen'),
    ),
    b(
      'ausschnitt',
      { id: 'zoom_hinweise', titel: 'Hinweise', entscheidung: 'd27' },
      b('zitat', { text: 'Die Bremse schleift auf der linken Seite.', wer: 'Jule', zeit: '41:02' }),
      b('zitat', { text: 'Die Nadel ist stumpf.', wer: 'Tom', zeit: '41:20' }),
      b('zitat', { text: 'Wer hat noch eine Luftpumpe?', wer: 'Lara', zeit: '41:35' }),
    ),
  ),
  b(
    'schritt',
    { id: 'nachher', breit: true, titel: 'Nach der Schicht', text: 'Die Leitung notiert den Materialbedarf für den nächsten Termin.' },
    b(
      'fenster',
      { id: 'w_nach', art: 'browser', adresse: 'example.org/termin', entscheidung: 'd18' },
      b(
        'kopfzeile',
        { titel: 'Werkstatttag' },
        b('chip', { text: 'Beendet', symbol: 'uhr' }),
        b('abstand'),
        b('button', { id: 'nach_export_btn', text: 'Exportieren', symbol: 'herunterladen', betont: true, klein: true, entscheidung: 'd32' }),
      ),
      b(
        'teilung',
        {},
        b('bildflaeche', {}, INSELN.rad({ id: 'i_rad_n', markiert: true }), INSELN.teile({ id: 'i_budget_n' }), INSELN.team({ id: 'i_team_n' }), INSELN.holz({ id: 'i_haus_n' })),
        b(
          'stapel',
          {},
          b('ueberschrift', { ebene: 3, text: 'Station bearbeiten' }),
          b('feld', { id: 'nach_titel', beschriftung: 'Titel', wert: 'Radwerkstatt' }),
          b('feld', { beschriftung: 'Hinweis', wert: 'Vor dem Einbau den Reifen prüfen.', mehrzeilig: true }),
          b('button', { id: 'nach_neu', text: 'Foto ersetzen', symbol: 'neu' }),
          b('trenner'),
          b('schalter', { id: 'nach_link', text: 'Anmeldung offen', an: true, entscheidung: 'd33' }),
          b('meta', { text: 'Freie Plätze sind bis Freitag sichtbar.', entscheidung: 'd33' }),
          b('button', { id: 'nach_sperren', text: 'Anmeldung schließen', symbol: 'schloss', klein: true, entscheidung: 'd33' }),
          b('trenner'),
          b(
            'abschnitt',
            { id: 'nach_export', titel: 'Exportieren', entscheidung: 'd32' },
            b('reihe', {}, b('button', { text: 'Bild', symbol: 'bild', klein: true }), b('button', { text: 'PDF', symbol: 'datei', klein: true }), b('button', { text: 'Materialliste', symbol: 'liste', klein: true })),
          ),
        ),
      ),
    ),
    b(
      'dokument',
      { id: 'doc', titel: 'Materialliste', zusatz: 'Werkstatttag · 22.11.2026 · 52 min', entscheidung: 'd32' },
      b(
        'abschnitt',
        { id: 'doc_entscheidungen', titel: 'Erledigt', entscheidung: 'd26' },
        punkt('stern', 'Speichen am Vorderrad prüfen'),
        punkt('stern', 'Werkzeugkoffer nachgefüllt'),
        punkt('stern', 'Nähmaschine ölen'),
      ),
      b('abschnitt', { titel: 'Aufgaben' }, punkt('kasten', 'Speichen bestellen', 'Jule'), punkt('kasten', 'Passende Schrauben finden', 'Malik'), punkt('kasten', 'Zwei Helfer suchen', 'Tom')),
      b('meta', { text: 'Tagesplan example.org/plan' }),
    ),
  ),
  b(
    'schritt',
    {
      id: 'import',
      entscheidung: 'd36', // den ganzen Schritt gibt es nur, weil sich Material erfassen lassen
      titel: 'Material erfassen',
      text: 'Der Bestand lässt sich aus einer Tabelle übernehmen.',
    },
    b(
      'fenster',
      { id: 'w_import', art: 'browser', adresse: 'example.org/neu/datei', entscheidung: 'd36' },
      b('kopfzeile', { titel: 'Materialbestand' }, b('abstand'), b('button', { text: 'Abbrechen', leise: true, klein: true })),
      b(
        'spalten',
        {},
        b(
          'stapel',
          { id: 'imp_links' },
          b(
            'abschnitt',
            { titel: 'Tabelle' },
            b('ablage', { id: 'imp_drop', titel: 'Liste hierher ziehen', zusatz: 'CSV oder TSV' }),
            b('datei', { id: 'imp_datei', titel: 'material.csv', zusatz: '38 Zeilen werden gelesen', anteil: 0.37, entscheidung: 'd41' }),
          ),
          b(
            'abschnitt',
            { id: 'imp_teile', titel: 'Teile', entscheidung: 'd40' },
            b('umschalter', { werte: ['Eintragen', 'CSV-Datei'], aktiv: 'CSV-Datei' }),
            b('datei', { symbol: 'liste', titel: 'bestand.csv', zusatz: '214 Teile aus drei Kisten' }),
            b('meta', { id: 'imp_hinweis', text: 'Eine Zeile pro Ersatzteil' }),
          ),
        ),
        b(
          'bildflaeche',
          { id: 'imp_flaeche', entscheidung: 'd41' },
          b('fortschritt', { id: 'imp_prog', anteil: 0.37, text: '14 von 38 Zeilen', zusatz: '37 %' }),
          b('insel', { id: 'u_bedarf', titel: 'Bedarf', motiv: 'wegweiser', text: 'Ein Satz Schrauben fehlt.', entscheidung: 'd38' }),
          b('insel', { id: 'u_einwand', titel: 'Rückfragen', motiv: 'haus', text: 'Ist der Auftrag schon bezahlt?', entscheidung: 'd38' }),
          b('insel', { id: 'u_neu', titel: 'Wünsche', entsteht: true, entscheidung: 'd37' }, b('fortschritt', { anteil: 0.35, text: 'Liste wird geprüft' })),
        ),
      ),
    ),
  ),
  b(
    'schritt',
    { id: 'abo', titel: 'Materialpaket buchen', text: 'Ein Paket enthält alles für eine kleine Reparatur.' },
    b(
      'fenster',
      { id: 'w_abo', art: 'browser', adresse: 'example.org/konto', entscheidung: 'd29' },
      b('kopfzeile', { titel: 'Konto' }, b('abstand'), b('avatar', { text: 'LA', entscheidung: 'd44' })),
      b(
        'stapel',
        {},
        b('ueberschrift', { text: 'Dein Material' }),
        b(
          'karte',
          { id: 'paket_karte', titel: 'Werkstatt', kennzahl: '8 €', zusatz: 'pro Paket', entscheidung: 'd43' },
          punkt('haken', 'Zwei Schläuche'),
          { ...punkt('haken', 'Erste Beratung kostenlos'), id: 'paket_gratis', entscheidung: 'd28' },
          { ...punkt('haken', 'Eine Reparatur'), id: 'paket_einzel', entscheidung: 'd44' },
        ),
        b('fortschritt', { anteil: 0.33, text: 'Verbraucht', zusatz: 'Ein Schlauch von zwei', entscheidung: 'd43' }),
        b('reihe', {}, b('button', { text: 'Material wählen' }), b('meta', { id: 'paket_nur', text: 'Vor Ort bezahlen' })),
      ),
    ),
  ),
  // Weitere Schritte für Tabelle, Reiter, Bild, Marke, Handy und Terminal.
  b(
    'schritt',
    { id: 'wiederfinden', titel: 'Schichten wiederfinden', text: 'Eine Liste zeigt vergangene und kommende Schichten.' },
    b(
      'fenster',
      { id: 'w_liste', art: 'browser', adresse: 'example.org/schichten', titel: 'Meine Schichten', entscheidung: 'd13' },
      b('kopfzeile', { marke: 'Werkstatt' }, b('feld', { symbol: 'suche', platzhalter: 'Schicht suchen' }), b('abstand'), b('avatar', { text: 'LA' })),
      b('reiter', { werte: ['Alle', 'Live', 'Archiv'], aktiv: 'Alle' }),
      b(
        'stapel',
        {},
        b('tabelle', {
          kopf: ['Schicht', 'Quelle', 'Dauer'],
          zeilen: [
            ['Werkstatttag', 'Rad', '52 min'],
            ['Holzwerkstatt', 'Tabelle', '38 min'],
            ['Nähstunde', 'Materialimport', '45 min'],
          ],
        }),
        b(
          'liste',
          {},
          b('eintrag', { symbol: 'video', titel: 'Radkurs', zusatz: '17.11. um 14 Uhr', aktion: 'mehr' }),
          b('eintrag', { symbol: 'hochladen', titel: 'Holzkurs', zusatz: '12.11. um 10 Uhr', entscheidung: 'd36' }),
        ),
      ),
    ),
  ),
  b(
    'schritt',
    { id: 'unterwegs', titel: 'Unterwegs nachsehen', text: 'Helfer öffnen den Lageplan auch auf dem Handy.' },
    b(
      'fenster',
      { id: 'w_handy', art: 'handy', entscheidung: 'd11' },
      b('stapel', {}, b('marke', { text: 'Werkstatt' }), b('bild', { symbol: 'bild', text: 'Der Werkstatttag' }), b('text', { text: 'Wähle eine Station.', leise: true })),
    ),
  ),
  b(
    'schritt',
    { id: 'einbetten', titel: 'Materialliste weiterverwenden', text: 'Die Materialliste lässt sich auch per Kommandozeile abholen.' },
    b(
      'fenster',
      { id: 'w_terminal', art: 'terminal', titel: 'zsh', entscheidung: 'd32' },
      b('code', { text: '$ curl example.org/plan/ergebnis.md\n# Werkstatttag\n- ★ Speichen am Vorderrad prüfen' }),
    ),
  ),
  // Navigation, Grafiken, Bedienteile und größere Ansichten.
  b(
    'schritt',
    { id: 'auswertung', titel: 'Werkstatt auswerten', text: 'Das Team vergleicht seine Werkstatttage.', breit: true },
    b(
      'fenster',
      { id: 'w_auswertung', art: 'browser', adresse: 'example.org/auswertung', entscheidung: 'd13' },
      b('kopfzeile', { marke: 'Werkstatt', titel: 'Auswertung' }, b('abstand'), b('avatar', { text: 'LA' })),
      b(
        'teilung',
        {},
        b(
          'navigation',
          { id: 'aus_nav' },
          b('ziel', { symbol: 'haus', text: 'Übersicht' }),
          b(
            'gruppe',
            { titel: 'Schichten' },
            b('ziel', { symbol: 'video', text: 'Live', zusatz: '2' }),
            b('ziel', { symbol: 'archiv', text: 'Archiv', zusatz: '48' }),
          ),
          b(
            'gruppe',
            { titel: 'Team' },
            b('ziel', { symbol: 'balkendiagramm', text: 'Auswertung', markiert: true }),
            b('ziel', { symbol: 'personen', text: 'Mitglieder' }),
            b('ziel', { symbol: 'zahlung', text: 'Material' }),
          ),
        ),
        b(
          'stapel',
          {},
          b('brotkruemel', { werte: ['Team', 'Auswertung', 'Oktober'] }),
          b('ueberschrift', { ebene: 1, text: 'Oktober 2026' }),
          b('hinweis', { status: 'erfolg', titel: 'Bericht verschickt', text: 'Alle sieben Mitglieder haben die Auswertung per Mail bekommen.', aktion: 'kreuz' }),
          b(
            'reihe',
            {},
            b('kennwert', { titel: 'Termine', kennzahl: '34', zusatz: '+6', trend: 'auf', zahlen: [18, 22, 21, 26, 28, 34] }),
            b('kennwert', { titel: 'Erledigt', kennzahl: '112', zusatz: '+18 %', trend: 'auf', zahlen: [61, 70, 82, 79, 95, 112] }),
            b('kennwert', { titel: 'Offene Aufgaben', kennzahl: '9', zusatz: '−4', trend: 'ab' }),
          ),
          b(
            'reihe',
            {},
            b('diagramm', { form: 'balken', titel: 'Termine je Woche', zusatz: 'KW 40 bis 44', zahlen: [6, 8, 5, 9, 6], beschriftungen: ['40', '41', '42', '43', '44'] }),
            b('diagramm', { form: 'kreis', titel: 'Quellen', zahlen: [19, 9, 6], beschriftungen: ['Rad', 'Tabelle', 'Materialimport'] }),
          ),
          b('diagramm', { form: 'linie', titel: 'Arbeitsstunden', zusatz: 'Mai bis Oktober', zahlen: [11, 14, 13, 19, 23, 27], beschriftungen: ['Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt'] }),
          b('landkarte', { orte: ['Berlin', 'Hamburg', 'Wien'], aktiv: 'Berlin' }),
        ),
      ),
    ),
  ),
  b(
    'schritt',
    { id: 'planung', titel: 'Die nächste Schicht planen', text: 'Der Kalender zeigt die nächsten Werkstatttage.', breit: true },
    b(
      'fenster',
      { id: 'w_planung', art: 'browser', adresse: 'example.org/planung', entscheidung: 'd18' },
      b('kopfzeile', { marke: 'Werkstatt', titel: 'Planung' }, b('abstand'), b('button', { symbol: 'kalenderplus', text: 'Termin', betont: true, klein: true })),
      b(
        'stapel',
        {},
        b(
          'kalender',
          { id: 'plan_kalender', monat: '2026-10', tag: 14 },
          b('termin', { tag: 6, titel: 'Werkstatttag', zeit: '10:00' }),
          b('termin', { tag: 13, titel: 'Werkstatttag', zeit: '10:00' }),
          b('termin', { tag: 14, titel: 'Radkurs', zeit: '09:00', betont: true }),
          b('termin', { tag: 14, titel: 'Lager prüfen', zeit: '15:30' }),
          b('termin', { tag: 22, titel: 'Nähkurs', zeit: '14:00' }),
        ),
        b(
          'kanban',
          { id: 'plan_tafel' },
          b(
            'bahn',
            { titel: 'Offen', zusatz: '2' },
            b('zettel', { titel: 'Ersatzteile sortieren', zusatz: 'bis Freitag', symbol: 'uhr', wer: 'MI' }),
            b('zettel', { titel: 'Preise prüfen', wer: 'TO' }),
          ),
          b('bahn', { titel: 'In Arbeit', zusatz: '1' }, b('zettel', { titel: 'Erinnerung schreiben', zusatz: 'aus Werkstatttag', symbol: 'video', wer: 'LA', markiert: true })),
          b('bahn', { titel: 'Erledigt', zusatz: '1' }, b('zettel', { titel: 'Lager auffüllen', zusatz: '+40 %', symbol: 'haken' })),
        ),
        b('grafik', {
          id: 'plan_raum',
          format: 'quer',
          text: 'Werkbank mit sechs Plätzen und Kamera am Kopfende',
          // Der Kreis rechts unten ragt weit über das Blatt hinaus: Der Rahmen schneidet ihn ab.
          zeichnung:
            '<svg viewBox="0 0 300 200"><rect x="10" y="10" width="280" height="180" rx="6" fill="mulde"/>' +
            '<rect x="90" y="70" width="120" height="60" rx="8" fill="flaeche"/>' +
            '<g fill="ton"><circle cx="110" cy="52" r="9"/><circle cx="150" cy="52" r="9"/><circle cx="190" cy="52" r="9"/><circle cx="110" cy="148" r="9"/><circle cx="190" cy="148" r="9"/></g>' +
            '<circle cx="150" cy="148" r="9" fill="akzent" stroke="none"/>' +
            '<path d="M30 86 v28 l14 -6 v-16 z" fill="strich"/><path d="M48 100 L88 100" stroke="leise" stroke-width="1"/>' +
            '<text x="150" y="105" text-anchor="middle" font-size="12">Tisch</text><text x="24" y="130" font-size="9" fill="leise" stroke="none">Kamera</text>' +
            '<circle cx="330" cy="230" r="90" fill="akzent"/></svg>',
        }),
        b(
          'zeitstrahl',
          { id: 'plan_verlauf' },
          b('ereignis', { symbol: 'video', titel: 'Radkurs', zeit: '17. Sep', text: 'Neun Räder, drei Stationen.' }),
          b('ereignis', { titel: 'Werkzeug geliefert', zeit: '2. Okt' }),
          b('ereignis', { symbol: 'rakete', titel: 'Radkurs', zeit: '14. Okt', text: 'Das Café öffnet um zehn.', betont: true }),
        ),
      ),
    ),
  ),
  b(
    'schritt',
    { id: 'tarif', titel: 'Materialpaket wechseln', text: 'Das Team vergleicht die Kosten vor dem Kauf.' },
    b(
      'fenster',
      { id: 'w_tarif', art: 'browser', adresse: 'example.org/konto/tarif', entscheidung: 'd29' },
      b('hinweis', { status: 'warnung', text: 'Noch zwei Schläuche auf Lager.', aktion: 'kreuz' }),
      b(
        'stapel',
        {},
        b('logo', { name: 'Werkstatt', zusatz: 'Gemeinsam reparieren' }),
        b('schrittfolge', { werte: ['Tarif', 'Zahlung', 'Fertig'], aktiv: 'Zahlung' }),
        b(
          'preistabelle',
          { id: 'tarif_tabelle' },
          b('tarif', { titel: 'Start', kennzahl: '0 €', zusatz: 'pro Paket', text: 'Erste Beratung vor Ort.' }, punkt('haken', '1 Beratung'), b('button', { text: 'Aktueller Tarif', leise: true })),
          b(
            'tarif',
            { titel: 'Team', kennzahl: '8 €', zusatz: 'pro Paket', text: 'Für kleine Reparaturen.', betont: true },
            punkt('haken', '2 Schläuche'),
            punkt('haken', 'Export als PDF'),
            b('button', { text: 'Wählen', betont: true }),
          ),
          b('tarif', { titel: 'Firma', kennzahl: '14 €', zusatz: 'pro Paket' }, punkt('haken', '4 Schläuche'), punkt('haken', 'Flickzeug'), b('button', { text: 'Wählen' })),
        ),
      ),
      b(
        'dialog',
        { id: 'tarif_dialog', titel: 'Materialpaket buchen', text: 'Der Wechsel gilt ab dem gewählten Tag.' },
        b('auswahl', { beschriftung: 'Abrechnung', wert: 'Monatlich', werte: ['Monatlich', 'Jährlich, zwei Monate gratis'] }),
        b('datumswahl', { beschriftung: 'Start', monat: '2026-11', tag: 1 }),
        b('regler', { text: 'Pakete pro Monat', zusatz: '5', anteil: 0.4 }),
        b('reihe', {}, b('button', { text: 'Abbrechen', leise: true }), b('button', { text: 'Kostenpflichtig buchen', betont: true })),
      ),
    ),
  ),
  b(
    'schritt',
    { id: 'notizen', titel: 'Die Reparatur nachlesen', text: 'Die Werkstatt bündelt Anleitungen, Fotos und Notizen zum Auftrag.' },
    b(
      'fenster',
      { id: 'w_notizen', art: 'app', titel: 'Werkstatttag', entscheidung: 'd18' },
      b(
        'stapel',
        {},
        b(
          'editor',
          { id: 'notiz_editor', titel: 'Notizen' },
          b('ueberschrift', { ebene: 2, text: 'Speichen am Vorderrad prüfen' }),
          b('text', { text: 'Eine lockere Speiche kann die Felge verziehen.' }),
          punkt('kasten', 'Speichen bestellen', 'Jule'),
        ),
        b('abspieler', { titel: 'Werkstatttag', zusatz: 'Aufnahme vom 6. Oktober', anteil: 0.35, zeit: '18:12 / 52:00' }),
        b('abspieler', { titel: 'Rückblick in 90 Sekunden', zusatz: 'aus dem Radkurs', anteil: 0.6, zeit: '0:54 / 1:30', video: true }),
        b(
          'reihe',
          {},
          b('foto', { aufnahme: 'portraet', format: 'quadrat', text: 'Jule' }),
          b('foto', { aufnahme: 'stadt', format: 'quadrat', text: 'Werkstatt' }),
          b('foto', { aufnahme: 'produkt', format: 'quadrat', text: 'Werkzeug' }),
        ),
        b('foto', { aufnahme: 'landschaft', format: 'breit', text: 'Werkstatthof' }),
        b('reihe', {}, b('szene', { titel: 'Pause', figur: 'kaffee' }), b('szene', { titel: 'Nachlesen', figur: 'lesen' }), b('szene', { titel: 'Geschafft', figur: 'springen' })),
        b('illustration', { figur: 'meditieren', text: 'Alles nachgelesen' }),
      ),
    ),
  ),
  b(
    'schritt',
    { id: 'mobil', titel: 'Schichten auf dem Handy öffnen', text: 'Die App auf dem Handy führt mit einer Leiste unten durch ihre Bereiche.' },
    b(
      'fenster',
      { id: 'w_mobil', art: 'handy', entscheidung: 'd11' },
      b('kopfzeile', { titel: 'Schichten' }, b('abstand'), b('button', { symbol: 'plus', klein: true })),
      b(
        'stapel',
        {},
        b('auswahl', { beschriftung: 'Team', wert: 'Werkstatt' }),
        b('leerzustand', { figur: 'auspacken', titel: 'Noch keine Schicht', text: 'Wähle deinen nächsten Termin.' }, b('button', { text: 'Platz suchen', betont: true })),
      ),
      b(
        'fussleiste',
        { id: 'mobil_leiste' },
        b('ziel', { symbol: 'haus', text: 'Start', markiert: true }),
        b('ziel', { symbol: 'video', text: 'Live' }),
        b('ziel', { symbol: 'archiv', text: 'Archiv' }),
        b('ziel', { symbol: 'person', text: 'Profil' }),
      ),
    ),
  ),
];

const zeile = (text: string, entscheidung?: string, id?: string) => b('zeile', { text, ...(entscheidung && { entscheidung }), ...(id && { id }) });
const knoten = (id: string, titel: string, symbol: string, felder: Felder, ...zeilen: BausteinEingabe[]) => b('knoten', { id, titel, symbol, ...felder }, ...zeilen);

const architektur: BausteinEingabe[] = [
  b(
    'stufe',
    { id: 'a_vorher', zeit: 'vorher' },
    knoten('n_plan', 'Werkstattplan', 'kalender', { bestand: true }, zeile('freie Zeiten der Stationen')),
    b('beispiel', { symbol: 'chat', text: 'Am Samstag ist die Radwerkstatt geöffnet.', bestand: true }),
  ),
  b(
    'region',
    { id: 'lager', titel: 'Werkstatt', zusatz: 'Lager vor Ort', entscheidung: 'd21' },
    b(
      'stufe',
      { id: 'a_eingang', zeit: '0 s' },
      knoten('n_anfrage', 'Terminanfrage', 'kalender', { entscheidung: 'd10' }, zeile('Gegenstand angeben', 'd25'), zeile('Treffpunkt mitteilen', 'd19')),
      knoten('n_upload', 'Material', 'hochladen', { entscheidung: 'd36' }, zeile('Tabelle lesen'), zeile('Fortschritt anzeigen', 'd41')),
      knoten('n_teile', 'Teileliste', 'liste', { entscheidung: 'd40' }, zeile('Eine Zeile pro Teil'), zeile('Bestände abgleichen')),
    ),
    b(
      'stufe',
      { id: 'a_auftrag', zeit: '+2 s' },
      knoten('n_auftrag', 'Auftrag', 'stift', { entscheidung: 'd27' }, zeile('Hinweise ergänzen'), zeile('Sprache wählen', 'd22')),
      b('beispiel', { symbol: 'fahrrad', text: 'Fahrrad mit plattem Reifen' }),
    ),
    b(
      'stufe',
      { id: 'a_auswahl', zeit: '+5 s' },
      knoten('n_werkzeug', 'Werkzeug', 'kasten', { entscheidung: 'd5' }, zeile('Bestand je Schicht', 'd9'), zeile('Dringlichkeit', 'd26'), zeile('Station bestimmen', 'd42')),
      b('beispiel', { symbol: 'stern', text: 'Eine Luftpumpe ist frei.' }),
    ),
    b('stufe', { id: 'a_planung', zeit: '+8 s' }, knoten('n_planung', 'Schichtplan', 'liste', { entscheidung: 'd9' }, zeile('Werkbank zuordnen')), b('beispiel', { symbol: 'liste', text: 'Radwerkstatt am Samstag' })),
    b(
      'stufe',
      { id: 'a_weg', zeit: '≤ 60 s' },
      knoten('n_weg', 'Wegweiser', 'wegweiser', { entscheidung: 'd38' }, zeile('Platznummer anzeigen'), zeile('Station markieren', 'd45'), zeile('Status aktualisieren', 'd37')),
      b('insel', { id: 'a_insel', titel: 'Radwerkstatt', motiv: 'turm', klein: true }),
    ),
    b('stufe', { id: 'a_text' }, knoten('n_text', 'Aushang', 'text', { entscheidung: 'd7' }, zeile('Termin und Station')), b('beispiel', { symbol: 'text', text: 'Radwerkstatt um zehn Uhr' })),
    b(
      'stufe',
      { id: 'a_live', zeit: 'live' },
      knoten('n_lage', 'Lageplan', 'bild', { entscheidung: 'd16' }, zeile('Freie Plätze'), zeile('Ansicht auswählen', 'd15'), zeile('Beschriftung', 'd22')),
      knoten('n_app', 'Web-App', 'link', { entscheidung: 'd24' }, zeile('Notizen zum Termin', 'd18'), zeile('Schicht beenden', 'd33')),
    ),
    b(
      'stufe',
      { id: 'a_bleibt', zeit: 'bleibt' },
      knoten('n_lager', 'Lager', 'datenbank', { entscheidung: 'd20' }, zeile('Werkzeug und Material'), zeile('Mengen aktualisieren')),
      knoten('n_export', 'Einkauf', 'herunterladen', { entscheidung: 'd32' }, zeile('Liste als PDF')),
    ),
    b(
      'stufe',
      { id: 'a_konto', zeit: 'immer', entscheidung: 'd29' },
      knoten('n_konto', 'Materialpakete', 'personen', { entscheidung: 'd44' }, zeile('Einzeltermine'), zeile('Zwei Schläuche für 8 €', 'd43', 'n_konto_preis'), zeile('Beratung kostenlos', 'd28'), zeile('Paket buchen', 'd29')),
    ),
  ),
  b('stufe', { id: 'a_empfang', zeit: 'live' }, knoten('n_empfang', 'Empfang', 'auge', { entscheidung: 'd11' }, zeile('Tagesplan ansehen'), zeile('Freie Plätze markieren', 'd30'))),
];

export const entwurf: Entwurf = {
  blaetter: ['screens', 'architektur'],
  bausteine: mitKennungen([...screens, ...architektur]),
  steckbrief: [
    { abschnitt: 'Problem', text: 'Das Team verliert den Überblick über freie Plätze und Ersatzteile.' },
    { abschnitt: 'Nutzer:in', text: 'Die Schichtleitung verteilt die Helfer auf die Stationen.', entscheidung: 'd23' },
    { abschnitt: 'Kernablauf', text: 'Gäste nennen den Gegenstand und erhalten einen Termin.', entscheidung: 'd25' },
    { abschnitt: 'Umfang', text: 'Das Lager übernimmt Material aus einer CSV-Datei.', entscheidung: 'd40' },
    { abschnitt: 'Umfang', text: 'Zwei Schläuche kosten 8 €.', entscheidung: 'd43' },
    { abschnitt: 'Nicht-Ziele', text: 'Gruppenbuchungen.', entscheidung: 'd44' },
    ...['d39', 'd41', 'd42', 'd45'].map((id) => ({ abschnitt: 'Umfang', text: `${D[id]}.`, entscheidung: id })),
  ],
};

const baum = Object.entries(D).map(([id, kurz]) => ({ id, kurz, voraussetzungen: [] as string[], aktiv: true }));

const einfach = (id: string, anders: string, aenderung: NonNullable<Entscheidung['optionen'][number]['aenderung']> = { steckbrief: [] }): Entscheidung => ({
  id,
  kurz: D[id] ?? id,
  frage: `${D[id]}?`,
  voraussetzungen: [],
  optionen: [
    { key: 'so', name: D[id] ?? id },
    { key: 'anders', name: anders, aenderung },
  ],
  empfehlung: 'so',
  mehr: '',
  blatt: 'screens',
});

/** Runde 1: alles, was bereits entschieden ist. Beantwortet mit `vorrundeAntworten` steht es in Tusche. */
export const vorrunde: Rundendaten = {
  runde: 1,
  entscheidungen: Object.keys(D)
    .filter((id) => !FRONTIER.includes(id))
    .map((id) => einfach(id, 'Anders')),
  baum,
  entwurf,
};
export const vorrundeAntworten: Record<string, string> = Object.fromEntries(vorrunde.entscheidungen.map((e) => [e.id, 'so']));

/** Runde 2: die Frontier. Die zweite Option des Materialimports bringt einen Barcodeleser hinzu, in Skizze und Architektur. */
export const runde: Rundendaten = {
  runde: 2,
  entscheidungen: [
    einfach('d40', 'Auch Barcodes scannen', {
      neu: [
        { typ: 'button', id: 'imp_scan', text: 'Barcode scannen', symbol: 'link', klein: true, in: 'imp_teile', nach: 'imp_hinweis' },
        { typ: 'knoten', id: 'n_scan', titel: 'Barcodeleser', symbol: 'link', in: 'a_eingang', nach: 'n_teile', kinder: [{ typ: 'zeile', id: 'n_scan_z', text: 'liest die Teilenummer' }] },
      ],
      steckbrief: [{ abschnitt: 'Umfang', text: 'Material lässt sich auch per Barcode erfassen.' }],
    }),
    einfach('d43', 'Vier Schläuche für 14 €', {
      geaendert: [
        { typ: 'karte', id: 'paket_karte', titel: 'Werkstatt', kennzahl: '14 €', zusatz: 'pro Paket', entscheidung: 'd43' },
        { typ: 'zeile', id: 'n_konto_preis', text: 'Vier Schläuche für 14 €' },
      ],
      steckbrief: [{ abschnitt: 'Umfang', text: 'Vier Schläuche kosten 14 €.' }],
    }),
    ...['d39', 'd41', 'd42', 'd44', 'd45'].map((id) => einfach(id, 'Weglassen')),
  ],
  baum,
  entwurf,
};

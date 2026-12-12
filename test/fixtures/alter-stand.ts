// Ein gespeicherter Stand aus der Zeit vor dem Storyboard (vor Ticket #25): Die Produktskizze ist eine flache Liste
// von Bausteinen mit Koordinaten (`geometrie`), ebenso die Änderung der gewählten Option. So liegt er in älteren
// blueprint.json; das Studio muss ihn weiter öffnen, auch wenn es diese Skizze nicht mehr zeichnet.
import { idee, vorhaben } from './team-einladungen.js';

const alterEntwurf = {
  blaetter: ['screens', 'architektur'],
  bausteine: [
    { id: 's1', blatt: 'screens', typ: 'screen', geometrie: { x: 24, y: 60, breite: 176, hoehe: 360 }, beschriftung: 'Team', bestand: true },
    { id: 's1btn', blatt: 'screens', typ: 'button', geometrie: { x: 100, y: 73, breite: 90, hoehe: 24 }, beschriftung: 'Einladen', entscheidung: 'd1' },
    { id: 's1note', blatt: 'screens', typ: 'notiz', geometrie: { x: 38, y: 224 }, beschriftung: 'Einladen: nur Admins', entscheidung: 'd1' },
    { id: 'a12', blatt: 'screens', typ: 'pfeil', geometrie: { x1: 204, y1: 240, x2: 232, y2: 240 }, entscheidung: 'd1' },
    { id: 'kw', blatt: 'architektur', typ: 'box', geometrie: { x: 40, y: 80, breite: 150, hoehe: 56 }, beschriftung: 'Web-App', bestand: true },
  ],
  steckbrief: [
    { abschnitt: 'Problem', text: 'Neue Leute kommen nur über den Support ins Team.' },
    { abschnitt: 'Nutzer:in', text: 'Team-Admins laden ein, Eingeladene treten bei.', entscheidung: 'd1' },
  ],
};

/** Runde 1 wurde mit „Alle Mitglieder“ beantwortet, einer Option mit Änderung in der alten Form. */
export const alterStand = {
  vorhaben,
  idee,
  runden: [
    {
      daten: {
        runde: 1,
        entscheidungen: [
          {
            id: 'd1',
            kurz: 'Wer lädt ein',
            frage: 'Wer darf einladen?',
            voraussetzungen: [],
            optionen: [
              { key: 'admins', name: 'Nur Admins' },
              {
                key: 'all',
                name: 'Alle Mitglieder',
                aenderung: {
                  neu: [{ id: 's1all', blatt: 'screens', typ: 'zeile', geometrie: { x: 38, y: 250, breite: 148 }, beschriftung: 'Alle dürfen einladen' }],
                  geaendert: [{ id: 's1note', blatt: 'screens', typ: 'notiz', geometrie: { x: 38, y: 224 }, beschriftung: 'Einladen: alle' }],
                  entfernt: ['a12'],
                  steckbrief: [{ abschnitt: 'Nutzer:in', text: 'Alle Mitglieder laden ein, Eingeladene treten bei.' }],
                },
              },
            ],
            empfehlung: 'admins',
            mehr: 'Bestimmt, wer den Einladen-Button sieht.',
            blatt: 'screens',
          },
        ],
        baum: [{ id: 'd1', kurz: 'Wer lädt ein', voraussetzungen: [], aktiv: true }],
        entwurf: alterEntwurf,
      },
      ergebnis: { art: 'antworten', antworten: [{ entscheidung: 'd1', option: 'all' }], wiedergeoeffnet: [], zuPruefen: [], offeneFragen: [] },
    },
  ],
};

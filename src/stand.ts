// Stand eines Vorhabens: liegt nach jeder Runde in docs/blueprints/<vorhaben>/blueprint.json des Repos, in dem gegrillt
// wird, damit sich ein Grilling fortsetzen lässt. Er ist Arbeitsstand, kein Ergebnis; das entsteht erst nach „Passt so“.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import type { Antwort, Rundendaten, Rundenergebnis } from './rundendaten.js';

/**
 * Alles, was das Studio über ein Vorhaben weiß. Es wird als Ganzes gespeichert, der Seite gezeigt und Claude beim
 * Fortsetzen zurückgegeben. Rundendaten und Rundenergebnisse liegen unverändert darin, neue Felder kommen also von selbst mit.
 */
export type Stand = {
  vorhaben: string;
  idee: string;
  /** Die abgeschlossenen Runden, älteste zuerst. */
  runden: { daten: Rundendaten; ergebnis: Rundenergebnis }[];
};

/** Die Runde, die gerade auf der Seite wartet, und die Entscheidungen, die während ihr wieder geöffnet wurden. */
export type Laufend = { daten: Rundendaten; wiedergeoeffnet: string[] };

/** Eine gestellte Runde mit ihren Antworten und den Entscheidungen, die während ihr wieder geöffnet wurden. */
export type GestellteRunde = { daten: Rundendaten; antworten: Antwort[]; wiedergeoeffnet: string[] };

/**
 * Alle Runden, die einem Vorhaben gestellt wurden, älteste zuerst: die abgeschlossenen mit ihren Antworten und
 * Wiederöffnungen, zuletzt die laufende, noch ohne Antworten. Ergebnisse ohne Antworten („Passt so“ oder eine ältere
 * Datei) tragen keine bei.
 */
export function gestellteRunden(stand: Stand, laufend: Laufend | undefined): GestellteRunde[] {
  return [
    ...stand.runden.map(({ daten, ergebnis }) => ({
      daten,
      antworten: 'antworten' in ergebnis ? ergebnis.antworten : [],
      // Ältere Dateien kennen das Feld nicht.
      wiedergeoeffnet: ('wiedergeoeffnet' in ergebnis && ergebnis.wiedergeoeffnet) || [],
    })),
    ...(laufend ? [{ daten: laufend.daten, antworten: [], wiedergeoeffnet: laufend.wiedergeoeffnet }] : []),
  ];
}

const UMSCHRIFT: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };

/** Ein geöffnetes Vorhaben: sein Stand und der Ordner, in dem er liegt. */
export type Vorhaben = { ordner: string; stand: Stand };

/** Zwei Namen meinen dasselbe Vorhaben, wenn sie sich nur in Groß- und Kleinschreibung oder Unicode-Form unterscheiden. */
const vergleichsform = (name: string) => name.normalize('NFC').toLowerCase();

/**
 * Die Vorhaben im Repo, in dem gegrillt wird. Ein einmal geöffnetes Vorhaben bleibt im Speicher, bis der Server endet:
 * So geht eine Runde, deren Speichern scheiterte, auch beim Wechsel zwischen Vorhaben nicht verloren.
 */
export function erstelleAblage(repo: string) {
  const geoeffnet = new Map<string, Vorhaben>();
  return {
    /**
     * Das Vorhaben mit seinem gespeicherten Stand, sonst neu. Gehört sein Ordner schon einem anders benannten Vorhaben
     * („C++-Parser“ und „C-Parser“ ergeben beide c-parser), ist das ein Fehler statt einer fremden Fortsetzung.
     */
    async oeffnen(name: string, idee: string): Promise<Vorhaben> {
      const ordner = vorhabenOrdner(repo, name);
      const vorhaben = geoeffnet.get(ordner) ?? {
        ordner,
        stand: (await standLaden(ordner)) ?? { vorhaben: name, idee, runden: [] },
      };
      if (vergleichsform(vorhaben.stand.vorhaben) !== vergleichsform(name)) {
        throw new Error(
          `${ordner} gehört schon zum Vorhaben „${vorhaben.stand.vorhaben}“. Zum Fortsetzen genau diesen Namen verwenden, für ein neues Vorhaben einen anderen.`,
        );
      }
      geoeffnet.set(ordner, vorhaben);
      return vorhaben;
    },

    /** Schreibt den Stand des Vorhabens nach blueprint.json; ein Fehler nennt die Datei. */
    async speichern({ ordner, stand }: Vorhaben): Promise<void> {
      try {
        await standSpeichern(ordner, stand);
      } catch (grund) {
        throw new Error(`Stand nicht gespeichert in ${join(ordner, DATEI)}: ${(grund as Error).message}`);
      }
    },
  };
}

/**
 * Ordner des Vorhabens im Repo: docs/blueprints/<name>. Der Name besteht nur aus Kleinbuchstaben, Ziffern und
 * Bindestrichen; so führt kein Vorhaben aus docs/blueprints/ heraus, und Groß- und Kleinschreibung trennen keine Vorhaben.
 */
function vorhabenOrdner(repo: string, vorhaben: string): string {
  const name = vorhaben
    .normalize('NFC')
    .toLowerCase()
    .replace(/[äöüß]/g, (zeichen) => UMSCHRIFT[zeichen] ?? zeichen)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
  if (!name) throw new Error(`Der Name des Vorhabens „${vorhaben}“ braucht Buchstaben oder Ziffern.`);
  return join(repo, 'docs', 'blueprints', name);
}

const DATEI = 'blueprint.json';

// Prüft beim Laden nur, was die Seite zum Zeichnen braucht, und behält alle übrigen Felder: So lassen sich auch
// Dateien fortsetzen, die vor oder nach einer Erweiterung der Rundendaten geschrieben wurden.
const gespeichert = z.looseObject({
  vorhaben: z.string(),
  idee: z.string(),
  runden: z.array(
    z.looseObject({
      daten: z.looseObject({
        runde: z.number(),
        entscheidungen: z.array(
          z.looseObject({
            id: z.string(),
            kurz: z.string(),
            optionen: z.array(z.looseObject({ key: z.string(), name: z.string() })),
          }),
        ),
      }),
      ergebnis: z.looseObject({ art: z.string() }),
    }),
  ),
});

/**
 * Liest den gespeicherten Stand aus dem Ordner des Vorhabens; `undefined`, wenn es dort noch keinen gibt.
 * Eine unlesbare Datei ist ein Fehler, der sie beim Namen nennt: Sie wird nie stillschweigend durch einen neuen Stand ersetzt.
 */
async function standLaden(ordner: string): Promise<Stand | undefined> {
  const datei = join(ordner, DATEI);
  let text: string;
  try {
    text = await readFile(datei, 'utf8');
  } catch (grund) {
    if ((grund as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw grund;
  }
  let geprueft;
  try {
    geprueft = gespeichert.safeParse(JSON.parse(text));
  } catch (grund) {
    throw new Error(`${datei} ist kein gültiges JSON: ${(grund as Error).message}`);
  }
  if (!geprueft.success) throw new Error(`${datei} ist kein Stand eines Vorhabens: ${z.prettifyError(geprueft.error)}`);
  return geprueft.data as Stand;
}

/** Schreibt den Stand in den Ordner des Vorhabens, erst in eine Hilfsdatei: Ein Abbruch hinterlässt nie eine halbe Datei. */
async function standSpeichern(ordner: string, stand: Stand): Promise<void> {
  await mkdir(ordner, { recursive: true });
  const hilfsdatei = join(ordner, `.${DATEI}.neu`);
  await writeFile(hilfsdatei, JSON.stringify(stand, null, 2) + '\n');
  await rename(hilfsdatei, join(ordner, DATEI));
}

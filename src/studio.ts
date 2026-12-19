// Studio-Server: stellt Claude die Werkzeuge bereit und verbindet sie mit der Seite.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { RequestHandlerExtra } from '@modelcontextprotocol/sdk/shared/protocol.js';
import type { ServerNotification, ServerRequest } from '@modelcontextprotocol/sdk/types.js';
import { randomUUID } from 'node:crypto';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';
import { z } from 'zod';
import { blueprintExportieren, EXPORTDATEIEN } from './export.js';
import {
  abgabeSchema,
  antwortenPruefen,
  passtSoSchema,
  rundendatenSchema,
  wiederoeffnenSchema,
  type Antwort,
  type Rundendaten,
  type Rundenergebnis,
} from './rundendaten.js';
import { WIEDEROEFFENBAR } from '../seite/gliederung.js';
import { baumAus, gegenstandsloseIn, gliederungAus, ohneGegenstandslose } from './gliederung.js';
import { starteSeite, type Ereignisse, type Rueckmeldung, type Seite, type Zustand } from './seite.js';
import { begriffeUndAdrs, offeneFragenAus } from './seitenleiste.js';
import { skizzeAus } from './skizze.js';
import { erstelleAblage, gestellteRunden, type Laufend, type Stand, type Vorhaben } from './stand.js';
import { verlaufAus, zuPruefenIn, zuPruefenProbleme } from './verlauf.js';

const json = (wert: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(wert) }] });
const fehler = (meldung: string) => ({ content: [{ type: 'text' as const, text: meldung }], isError: true });

/**
 * Die Runde, auf die studio_round wartet; `wiedergeoeffnet` sammelt, was während ihr wieder geöffnet wird, bis sie
 * abgeschickt ist. `schreibt`, solange nach „Passt so“ der Blueprint entsteht.
 */
type LaufendeRunde = Laufend & { id: string; vorhaben: Vorhaben; beenden(ergebnis: Rundenergebnis): void; schreibt: boolean };

/** Systemgrenzen des Studios; server.ts setzt die echten Werte, Tests eigene. */
export type StudioOptionen = {
  /** Das Repo, in dem gegrillt wird; die Blueprints liegen dort unter docs/blueprints/. */
  repo: string | undefined;
  /** Port der Seite auf 127.0.0.1; 0 (Standard) heißt: ein freier Port. */
  port?: number;
  /** Öffnet die Seite im Standardbrowser. Fehlt es, öffnet das Studio keinen Browser. */
  imBrowserOeffnen?: (url: string) => void;
  /**
   * Abstand der Fortschrittsmeldungen, solange studio_round wartet. Claude Code bricht einen Aufruf ab,
   * der 30 Minuten lang weder antwortet noch Fortschritt meldet; andere Clients oft schon nach 60 Sekunden.
   */
  fortschrittAlleMs?: number;
};

export function erstelleStudio({ repo, port = 0, imBrowserOeffnen, fortschrittAlleMs = 15_000 }: StudioOptionen) {
  const mcp = new McpServer({ name: 'grill-studio', version: JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version });
  // Portable Plugins starten im Paketordner. Die Sitzung bleibt an genau ein Projekt gebunden.
  if (repo) repo = realpathSync(repo);
  const projektErforderlich = repo === undefined;
  let ablage = repo === undefined ? undefined : erstelleAblage(repo);
  let start: Promise<Seite> | undefined;
  let seite: Seite | undefined;
  let vorhaben: Vorhaben | undefined;
  let laufend: LaufendeRunde | undefined;

  /**
   * Was die Seite zum Stand eines Vorhabens und der Runde, die gerade wartet, zeigt. Was eine gegenstandslose
   * Entscheidung geformt hat, sieht sie nicht: weder in Gliederung und Skizze noch im Steckbrief, auch nicht als Offene
   * Frage. Claude bekommt die Offenen Fragen im Rundenergebnis weiter vollständig.
   */
  const zustandAus = (stand: Stand, wartend: LaufendeRunde | undefined): Zustand => {
    const verlauf = verlaufAus(gestellteRunden(stand, wartend));
    const skizze = skizzeAus(stand, wartend, new Set(verlauf.zuPruefen));
    const baum = baumAus(stand, wartend);
    const gegenstandslos = gegenstandsloseIn(baum);
    return {
      ...stand,
      runde: wartend?.daten ?? null,
      ...(wartend && { rundenId: wartend.id }),
      zurueckgestellt: verlauf.zurueckgestellt,
      gliederung: gliederungAus(baum, verlauf, wartend?.daten),
      ...(skizze && { skizze: ohneGegenstandslose(skizze, gegenstandslos) }),
      offeneFragen: offeneFragenAus(stand, verlauf.offeneFragen.filter((id) => !gegenstandslos.has(id))),
      ...begriffeUndAdrs(stand, wartend),
    };
  };
  const zustand = (v: Vorhaben) => ({ ...zustandAus(v.stand, laufend), speicherort: v.ordner });
  const aktualisieren = () => vorhaben && seite?.zeigen(zustand(vorhaben));

  function seiteStarten(v: Vorhaben) {
    start ??= starteSeite(zustand(v), { abschicken, passtSo, wiederoeffnen }, port).then(
      (s) => (seite = s),
      (grund: unknown) => {
        start = undefined; // ein fehlgeschlagener Start darf wiederholt werden
        throw grund;
      },
    );
    return start;
  }

  mcp.registerTool(
    'studio_open',
    {
      title: 'Studio öffnen',
      description:
        'Startet die Studio-Seite auf 127.0.0.1 an einem freien Port, öffnet sie im Standardbrowser, sofern sie nicht schon offen ist, und gibt ihre URL zurück. Zu Beginn des Grillings aufrufen und erneut, wenn die Seite geschlossen wurde.',
      inputSchema: {
        ...(projektErforderlich ? {
          projektordner: z.string().describe('Absoluter Pfad des aktuell geöffneten Arbeitsprojekts aus dem Client. Niemals den Plugin-Ordner verwenden.'),
        } : {}),
        vorhaben: z.string().min(1).describe('Name des Vorhabens, z. B. „Team-Einladungen“'),
        idee: z.string().describe('Die Idee in einem Satz, wie die Nutzer:in sie genannt hat'),
        standardbrowser: z
          .boolean()
          .optional()
          .describe('false, wenn du die Seite selbst öffnest (Desktop-App: im Browser-Bereich neben dem Chat). Standard: true'),
      },
    },
    async (args) => {
      if (projektErforderlich) {
        const pfad = args.projektordner;
        if (!pfad || !isAbsolute(pfad)) return fehler('Absoluter Projektordner erforderlich.');
        const ziel = realpathSync(pfad);
        const plugin = realpathSync(new URL('../', import.meta.url));
        if (!statSync(ziel).isDirectory() || ziel === join(ziel, '..') || ziel === plugin || ziel.startsWith(plugin + sep)) {
          return fehler('Wähle das geöffnete Projekt außerhalb der Plugin-Installation.');
        }
        if (repo && repo !== ziel) return fehler('Öffne für ein anderes Projekt eine neue Sitzung.');
        repo = ziel;
        ablage ??= erstelleAblage(ziel);
      }
      if (!ablage) return fehler('Projektordner fehlt.');
      const gewaehlt = await ablage.oeffnen(args.vorhaben, args.idee);
      if (laufend && laufend.vorhaben !== gewaehlt) {
        return fehler(
          `Runde ${laufend.daten.runde} von „${laufend.vorhaben.stand.vorhaben}“ wartet noch auf der Seite. Erst ihr Ergebnis abwarten, dann ein anderes Vorhaben öffnen.`,
        );
      }
      vorhaben = gewaehlt;
      let gestartet: Seite;
      try {
        gestartet = await seiteStarten(gewaehlt);
      } catch (grund) {
        return fehler(`Das Studio startet nicht: ${startfehler(grund, port)}. Führe das Grilling als Text im Chat weiter.`);
      }
      aktualisieren();
      if (args.standardbrowser !== false && !gestartet.verbunden()) imBrowserOeffnen?.(gestartet.url);
      const { url } = gestartet;
      const { stand } = gewaehlt;
      return json(stand.runden.length ? { url, fortgesetzt: true, stand } : { url, fortgesetzt: false });
    },
  );

  mcp.registerTool(
    'studio_round',
    {
      title: 'Runde stellen',
      description:
        'Zeigt eine Runde als Fragekarten auf der Studio-Seite und wartet, bis die Nutzer:in sie dort abgeschickt hat. ' +
        'Gibt das Rundenergebnis zurück: je Entscheidung `option`, `eigeneAntwort` (Freitext) oder `spaeter: true` (zurückgestellt); ' +
        '`offeneFragen` nennt alle Entscheidungen des Vorhabens, die zweimal zurückgestellt wurden. ' +
        '`wiedergeoeffnet` nennt, was die Nutzer:in während der Runde wieder geöffnet hat: wieder offen, neu stellen. ' +
        '`zuPruefen` nennt alle Entscheidungen, deren Voraussetzung seither wieder geöffnet wurde: Stell jede neu, sobald ihre ' +
        'Voraussetzungen wieder entschieden und selbst nicht Zu prüfen sind, mit der alten Antwort in `vormarkiert`; vorher lehnt das Studio die Runde ab. ' +
        'Eine Entscheidung mit `blatt: "gestaltung"` zeigt ihre Optionen als Bildkacheln; `entwurf.gestaltung` trägt dazu die sieben Gestaltungswerte (Skill, „Gestaltung“). ' +
        'Ist die Frontier leer und nichts mehr Zu prüfen, eine Abschluss-Runde stellen (`abschluss: true`, keine Entscheidungen): Sie endet mit ' +
        '`art: "passtSo"`, sobald blueprint.html und steckbrief.md geschrieben sind (`dateien`), oder sofort mit einer wieder geöffneten Entscheidung.',
      inputSchema: rundendatenSchema,
    },
    async (daten, extra) => {
      const { signal } = extra;
      if (!start || !vorhaben) return fehler('Das Studio ist noch nicht geöffnet. Zuerst studio_open aufrufen.');
      const vorhabenDerRunde = vorhaben;
      await start;
      if (laufend) {
        return fehler(`Runde ${laufend.daten.runde} wartet noch auf der Seite. Erst ihr Ergebnis abwarten.`);
      }
      const { stand } = vorhabenDerRunde;
      const probleme = zuPruefenProbleme(daten, baumAus(stand, { daten, wiedergeoeffnet: [] }), verlaufAus(gestellteRunden(stand, undefined)));
      if (probleme.length) return fehler(probleme.join('\n'));
      const aufhoeren = fortschrittMelden(extra, `Runde ${daten.runde} wartet auf Antworten im Studio`, fortschrittAlleMs);
      const ergebnis = await new Promise<Rundenergebnis>((beenden, abbrechen) => {
        const runde: LaufendeRunde = {
          id: randomUUID(), daten, wiedergeoeffnet: [], vorhaben: vorhabenDerRunde, beenden, schreibt: false,
        };
        laufend = runde;
        aktualisieren();
        signal.addEventListener(
          'abort',
          () => {
            if (laufend !== runde) return;
            laufend = undefined;
            aktualisieren();
            abbrechen(new Error(`Runde ${daten.runde} wurde abgebrochen`));
          },
          { once: true },
        );
      }).finally(aufhoeren);
      // Scheitert das Speichern, gehen die Antworten trotzdem an Claude. Der Stand bleibt im Speicher,
      // das Speichern nach der nächsten Runde holt ihn nach.
      try {
        await ablage!.speichern(vorhabenDerRunde);
      } catch (grund) {
        return json({ ...ergebnis, speicherfehler: (grund as Error).message });
      }
      return json(ergebnis);
    },
  );

  function abschicken(eingabe: unknown): Rueckmeldung {
    const abgabe = abgabeSchema.safeParse(eingabe);
    if (!abgabe.success) return { status: 400, meldung: 'Erwartet: { runde, antworten: [{ entscheidung, option | eigeneAntwort | spaeter: true }] }' };
    const runde = wartendeRunde(abgabe.data.runde, 'abschicken');
    if ('status' in runde) return runde;
    const geprueft = antwortenPruefen(runde.daten, abgabe.data.antworten);
    if ('problem' in geprueft) return { status: 400, meldung: geprueft.problem };
    return mitAntwortenBeenden(runde, geprueft.antworten);
  }

  /**
   * Eine Entscheidung wieder öffnen. Während einer Runde mit Fragekarten sammelt das Studio sie, die Seite sieht sie
   * sofort wieder offen, und das Rundenergebnis meldet sie mit dem Abschicken. In der Abschluss-Runde, statt „Passt so“,
   * endet der wartende Aufruf sofort, und es geht zurück in die Runden. Das Rundenergebnis nennt sie unter
   * `wiedergeoeffnet`, nicht mehr unter den Offenen Fragen, denn Claude stellt sie neu.
   */
  function wiederoeffnen(eingabe: unknown): Rueckmeldung {
    const abgabe = wiederoeffnenSchema.safeParse(eingabe);
    if (!abgabe.success) return { status: 400, meldung: 'Erwartet: { runde, entscheidung }' };
    const runde = wartendeRunde(abgabe.data.runde, 'wiederoeffnen');
    if ('status' in runde) return runde;
    const { entscheidung } = abgabe.data;
    const { stand } = runde.vorhaben;
    if (runde.daten.entscheidungen.some((e) => e.id === entscheidung)) {
      return { status: 409, meldung: `Entscheidung ${entscheidung} wird gerade gefragt` };
    }
    if (!stand.runden.some((r) => r.daten.entscheidungen.some((e) => e.id === entscheidung))) {
      return { status: 400, meldung: `Entscheidung ${entscheidung} wurde in diesem Vorhaben nie gestellt` };
    }
    const eintrag = zustand(runde.vorhaben).gliederung.find((e) => e.id === entscheidung);
    if (!eintrag) return { status: 409, meldung: `Entscheidung ${entscheidung} ist gegenstandslos` };
    if (!WIEDEROEFFENBAR.has(eintrag.zustand)) return { status: 409, meldung: `Entscheidung ${entscheidung} ist nicht entschieden` };
    runde.wiedergeoeffnet.push(entscheidung);
    if (runde.daten.abschluss) return mitAntwortenBeenden(runde, []);
    aktualisieren();
    return { status: 204 };
  }

  /**
   * „Passt so“ in der Abschluss-Runde: Erst entstehen blueprint.html und steckbrief.md mit dem Blueprint, wie die Seite
   * ihn danach zeigt, dann endet der wartende Aufruf mit `passtSo`. Scheitert das Schreiben, wartet die Runde weiter
   * und die Seite meldet den Grund; ein zweiter Klick versucht es erneut.
   */
  async function passtSo(eingabe: unknown): Promise<Rueckmeldung> {
    const abgabe = passtSoSchema.safeParse(eingabe);
    if (!abgabe.success) return { status: 400, meldung: 'Erwartet: { runde }' };
    const runde = wartendeRunde(abgabe.data.runde, 'passtSo');
    if ('status' in runde) return runde;
    runde.schreibt = true;
    const { ordner, stand } = runde.vorhaben;
    const dateien = EXPORTDATEIEN.map((datei) => relative(repo!, join(ordner, datei)).split(sep).join('/'));
    const ergebnis: Rundenergebnis = { art: 'passtSo', dateien };
    try {
      const danach = { ...stand, runden: [...stand.runden, { daten: runde.daten, ergebnis }] };
      await blueprintExportieren(ordner, zustandAus(danach, undefined), repo!);
    } catch (grund) {
      runde.schreibt = false;
      return { status: 500, meldung: `Blueprint nicht geschrieben: ${(grund as Error).message}` };
    }
    if (laufend !== runde) return { status: 409, meldung: `Runde ${runde.daten.runde} wurde abgebrochen` };
    return mitErgebnisBeenden(runde, ergebnis);
  }

  /**
   * Die Runde, auf die studio_round gerade wartet, sofern sie die Nummer aus der Meldung der Seite trägt und zur
   * Meldung passt: Antworten gehören zu einer Runde mit Fragekarten, „Passt so“ zur Abschluss-Runde, Wiederöffnen zu
   * beiden. Sonst die Rückmeldung, warum nicht.
   */
  function wartendeRunde(nummer: number, meldung: keyof Ereignisse): LaufendeRunde | Rueckmeldung {
    const runde = laufend;
    if (!runde) return { status: 409, meldung: 'Gerade läuft keine Runde' };
    if (nummer !== runde.daten.runde) return { status: 409, meldung: `Gerade läuft Runde ${runde.daten.runde}, nicht Runde ${nummer}` };
    if (meldung === 'passtSo' && !runde.daten.abschluss) return { status: 409, meldung: 'Gerade läuft keine Abschluss-Runde' };
    if (meldung === 'abschicken' && runde.daten.abschluss) return { status: 409, meldung: 'Die Abschluss-Runde endet mit „Passt so“' };
    if (runde.schreibt) return { status: 409, meldung: 'Der Blueprint wird gerade geschrieben' };
    return runde;
  }

  /**
   * Beendet die wartende Runde mit diesen Antworten und allem, was während ihr wieder geöffnet wurde. Das Rundenergebnis
   * nennt dazu, was danach Zu prüfen ist und welche Entscheidungen Offene Fragen sind, beides für das ganze Vorhaben.
   */
  function mitAntwortenBeenden(runde: LaufendeRunde, antworten: Antwort[]): Rueckmeldung {
    const { stand } = runde.vorhaben;
    const vorlaeufig = { art: 'antworten' as const, antworten, wiedergeoeffnet: [...runde.wiedergeoeffnet], zuPruefen: [], offeneFragen: [] };
    const danach: Stand = { ...stand, runden: [...stand.runden, { daten: runde.daten, ergebnis: vorlaeufig }] };
    const verlauf = verlaufAus(gestellteRunden(danach, undefined));
    const zuPruefen = zuPruefenIn(verlauf, baumAus(danach, undefined));
    return mitErgebnisBeenden(runde, { ...vorlaeufig, zuPruefen, offeneFragen: verlauf.offeneFragen });
  }

  /** Beendet die wartende Runde: Sie kommt mit ihrem Ergebnis in den Stand, die Seite sieht es, studio_round antwortet. */
  function mitErgebnisBeenden(runde: LaufendeRunde, ergebnis: Rundenergebnis): Rueckmeldung {
    runde.vorhaben.stand.runden.push({ daten: runde.daten, ergebnis });
    laufend = undefined;
    aktualisieren();
    runde.beenden(ergebnis);
    return { status: 204 };
  }

  return {
    mcp,
    async schliessen() {
      await seite?.schliessen();
    },
  };
}

/**
 * Meldet im Abstand `alleMs` Fortschritt zum laufenden Aufruf, sofern der Client ihn mit einem Token
 * angefordert hat (MCP-Spezifikation). Liefert die Funktion, die damit aufhört.
 */
function fortschrittMelden(
  aufruf: RequestHandlerExtra<ServerRequest, ServerNotification>,
  message: string,
  alleMs: number,
): () => void {
  const progressToken = aufruf._meta?.progressToken;
  if (progressToken === undefined) return () => {};
  let progress = 0;
  const takt = setInterval(() => {
    const params = { progressToken, progress: ++progress, message };
    aufruf.sendNotification({ method: 'notifications/progress', params }).catch(() => {});
  }, alleMs);
  return () => clearInterval(takt);
}

/** Warum die Seite nicht startet, in Worten für Claude und Nutzer:in. */
function startfehler(grund: unknown, port: number): string {
  if ((grund as NodeJS.ErrnoException | undefined)?.code === 'EADDRINUSE') {
    return port ? `Port ${port} ist belegt` : 'kein Port ist frei';
  }
  return grund instanceof Error ? grund.message : String(grund);
}

// Die Gliederung links auf der Seite: der Entscheidungsbaum, den Claude mit jeder Runde schickt, eingerückt nach
// Abhängigkeit und mit dem Zustand jeder Entscheidung. Abgeleitet aus dem Stand des Vorhabens und der laufenden Runde;
// weil die Rundendaten im gespeicherten Stand liegen, ist sie beim Fortsetzen von selbst wieder da.
import { geformtVon, ohneEntscheidungen } from '../seite/aenderung.js';
import type { BaumEintrag, Rundendaten } from './rundendaten.js';
import type { Skizze } from './seite.js';
import { gestellteRunden, type GestellteRunde, type Laufend, type Stand } from './stand.js';
import { antwortInWorten, wartetAuf, type Verlauf } from './verlauf.js';

/**
 * Die Zustände einer Entscheidung (GLOSSARY.md), soweit das Studio sie kennt, und die Offene Frage: Sie ist im Glossar
 * kein Zustand, sondern eine zweimal zurückgestellte Entscheidung, steht in der Gliederung aber wie einer.
 */
export type Entscheidungszustand = 'offen' | 'anDerFrontier' | 'entschieden' | 'zuPruefen' | 'zurueckgestellt' | 'offeneFrage';

/**
 * Eine Zeile der Gliederung; `tiefe` ist die Zahl der Abhängigkeitsstufen über ihr. Eine entschiedene Entscheidung,
 * auch eine, die Zu prüfen ist, nennt in `antwort` den Namen der gewählten Option oder den Text der eigenen Antwort.
 * Eine offene oder Zu-prüfen-Entscheidung nennt in `wartetAuf` die Kurznamen ihrer Voraussetzungen, die noch nicht
 * feststehen; das Feld fehlt, wenn sie auf nichts wartet.
 */
export type GliederungsEintrag = {
  id: string;
  kurz: string;
  tiefe: number;
  zustand: Entscheidungszustand;
  antwort?: string;
  wartetAuf?: string[];
};

/**
 * Die aktiven Entscheidungen des Baums (aus `baumAus`), flach nach Tiefe geordnet (wie Variante B des Prototyps):
 * erst alle ohne Voraussetzungen, dann die eine Stufe darunter und so fort; innerhalb einer Stufe in der Reihenfolge
 * des Baums. Was in der laufenden Runde gefragt ist, steht an der Frontier, auch wenn es früher schon beantwortet war;
 * nur Zu prüfen bleibt es, bis es neu beantwortet ist (wie im Prototyp).
 */
export function gliederungAus(baum: BaumEintrag[], verlauf: Verlauf, laufend: Rundendaten | undefined): GliederungsEintrag[] {
  const tiefe = tiefen(baum);
  const gefragt = new Set(laufend?.entscheidungen.map((e) => e.id));
  const zuPruefen = new Set(verlauf.zuPruefen);
  const warten = (id: string) => {
    const kurz = wartetAuf(id, baum, verlauf, gefragt).map((e) => e.kurz);
    return kurz.length ? { wartetAuf: kurz } : {};
  };
  const zustand = (id: string): Omit<GliederungsEintrag, 'id' | 'kurz' | 'tiefe'> => {
    const antwort = antwortInWorten(verlauf, id);
    if (zuPruefen.has(id)) return { zustand: 'zuPruefen', antwort, ...warten(id) };
    if (gefragt.has(id)) return { zustand: 'anDerFrontier' };
    if (verlauf.offeneFragen.includes(id)) return { zustand: 'offeneFrage' };
    if (verlauf.zurueckgestellt.includes(id)) return { zustand: 'zurueckgestellt' };
    return antwort === undefined ? { zustand: 'offen', ...warten(id) } : { zustand: 'entschieden', antwort };
  };
  return baum
    .filter((e) => e.aktiv)
    .map((e): GliederungsEintrag => ({ id: e.id, kurz: e.kurz, tiefe: tiefe(e.id), ...zustand(e.id) }))
    .sort((a, b) => a.tiefe - b.tiefe);
}

/**
 * Der Entscheidungsbaum der letzten Runde, die einen mitbrachte. Runden ohne Baum (ältere Dateien oder ohne `baum`
 * gestellt) tragen danach ihre Entscheidungen als aktiv bei, damit jede gestellte Entscheidung in der Gliederung steht.
 * Macht eine seither gewählte Option eine Entscheidung gegenstandslos (`aenderung.gegenstandslos`), gilt sie als
 * gegenstandslos, bis der nächste Baum etwas anderes sagt: So verschwindet sie gleich nach dem Abschicken, wie ihre Teile
 * in der Skizze. Was die laufende Runde fragt, bleibt aktiv.
 */
export function baumAus(stand: Stand, laufend: Laufend | undefined): BaumEintrag[] {
  const runden = gestellteRunden(stand, laufend);
  let letzte = runden.length - 1;
  while (letzte >= 0 && !runden[letzte]?.daten.baum) letzte--;
  const baum = new Map((runden[letzte]?.daten.baum ?? []).map((e) => [e.id, e]));
  for (const { daten } of runden.slice(letzte + 1)) {
    for (const { id, kurz, voraussetzungen } of daten.entscheidungen) {
      if (!baum.has(id)) baum.set(id, { id, kurz, voraussetzungen, aktiv: true });
    }
  }
  const gefragt = new Set(laufend?.daten.entscheidungen.map((e) => e.id));
  for (const id of durchAntwortenGegenstandslos(runden.slice(Math.max(letzte, 0)))) {
    const eintrag = baum.get(id);
    if (eintrag && !gefragt.has(id)) baum.set(id, { ...eintrag, aktiv: false });
  }
  return [...baum.values()];
}

/** Was die letzte Antwort jeder Entscheidung dieser Runden gegenstandslos macht; eine spätere Antwort ersetzt eine frühere. */
function durchAntwortenGegenstandslos(runden: GestellteRunde[]): Set<string> {
  const jeEntscheidung = new Map<string, string[]>();
  for (const { daten, antworten } of runden) {
    for (const a of antworten) {
      const option = 'option' in a ? daten.entscheidungen.find((e) => e.id === a.entscheidung)?.optionen.find((o) => o.key === a.option) : undefined;
      jeEntscheidung.set(a.entscheidung, option?.aenderung?.gegenstandslos ?? []);
    }
  }
  return new Set([...jeEntscheidung.values()].flat());
}

/** Die IDs der Entscheidungen, die der Baum als gegenstandslos führt (`aktiv: false`). */
export const gegenstandsloseIn = (baum: BaumEintrag[]) => new Set(baum.filter((e) => !e.aktiv).map((e) => e.id));

/**
 * Die Skizze ohne die Teile gegenstandsloser Entscheidungen: Bausteine und Steckbrief-Zeilen, die eine davon geformt
 * hat, verschwinden, bis eine Runde sie wieder als aktiv meldet.
 */
export function ohneGegenstandslose(skizze: Skizze, gegenstandslos: Set<string>): Skizze {
  if (!gegenstandslos.size) return skizze;
  const faelltWeg = geformtVon(gegenstandslos);
  const { entwurf } = skizze;
  return {
    ...skizze,
    entwurf: {
      ...entwurf,
      bausteine: ohneEntscheidungen(entwurf.bausteine, gegenstandslos),
      steckbrief: entwurf.steckbrief.filter((zeile) => !faelltWeg(zeile)),
    },
  };
}

/**
 * Tiefe einer Entscheidung: 0 ohne Voraussetzungen im Baum, sonst eins mehr als ihre tiefste Voraussetzung.
 * Ein Kreis in den Voraussetzungen bricht dort ab, statt endlos zu laufen.
 */
function tiefen(baum: BaumEintrag[]): (id: string) => number {
  const voraussetzungen = new Map(baum.map((e) => [e.id, e.voraussetzungen]));
  const bekannt = new Map<string, number>();
  const tiefe = (id: string, unterwegs: Set<string>): number => {
    const schon = bekannt.get(id);
    if (schon !== undefined) return schon;
    unterwegs.add(id);
    const darueber = (voraussetzungen.get(id) ?? []).filter((v) => voraussetzungen.has(v) && !unterwegs.has(v));
    const ergebnis = darueber.length ? 1 + Math.max(...darueber.map((v) => tiefe(v, unterwegs))) : 0;
    unterwegs.delete(id);
    bekannt.set(id, ergebnis);
    return ergebnis;
  };
  return (id) => tiefe(id, new Set());
}

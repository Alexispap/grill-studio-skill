// Was aus den Klicks auf der Seite folgt (Spec #1, „Zuständigkeiten“): Aus allen Runden eines Vorhabens leitet das Studio
// ab, welche Antwort jede Entscheidung gerade hat, was zurückgestellt, eine Offene Frage oder Zu prüfen ist. Jede Runde
// wirkt in dieser Reihenfolge: erst ihre Antworten, dann die Entscheidungen, die während ihr wieder geöffnet wurden. So
// wird auch eine Antwort Zu prüfen, die in derselben Runde auf etwas Wiedergeöffnetem aufbaut. Weil Antworten und
// Wiederöffnungen in den gespeicherten Rundenergebnissen liegen, kommt alles beim Fortsetzen von selbst wieder.
import { imEntwurf } from '../seite/aenderung.js';
import type { Antwort, BaumEintrag, Rundendaten } from './rundendaten.js';
import type { GestellteRunde } from './stand.js';

export type Verlauf = {
  /**
   * Je entschiedener Entscheidung ihre gültige Antwort (eine Option oder eine eigene) und die Rundendaten, in denen sie
   * fiel. Auch eine Entscheidung, die Zu prüfen ist, hat ihre alte Antwort noch.
   */
  antworten: Map<string, { antwort: Antwort; daten: Rundendaten }>;
  /** Einmal mit „Später“ zurückgestellt. */
  zurueckgestellt: string[];
  /** Zweimal zurückgestellt: Offene Fragen. */
  offeneFragen: string[];
  /** Ausdrücklich wieder geöffnet, seither weder beantwortet noch zweimal zurückgestellt. */
  wiederOffen: Set<string>;
  /** Entschiedene Entscheidungen, von denen eine Voraussetzung seit ihrer Antwort wieder geöffnet wurde, auch gegenstandslose. */
  zuPruefen: string[];
};

/**
 * Der Verlauf nach diesen Runden. Ein „Später“ stellt zurück, ein weiteres macht eine Offene Frage daraus, jede andere
 * Antwort entscheidet. Wiederöffnen nimmt die Antwort zurück, eine Offene Frage wird wieder offen, und alle entschiedenen
 * Nachfolger werden Zu prüfen, transitiv über die Voraussetzungen, wie die Runden sie bis dahin genannt haben. Zu prüfen
 * bleibt eine Entscheidung, bis sie neu beantwortet oder selbst wieder geöffnet wird.
 */
export function verlaufAus(runden: GestellteRunde[]): Verlauf {
  const antworten: Verlauf['antworten'] = new Map();
  const verschoben = new Map<string, 'zurueckgestellt' | 'offeneFrage'>();
  const zuPruefen = new Set<string>();
  const wiederOffen = new Set<string>();
  /** Die Voraussetzungen jeder Entscheidung, in der Reihenfolge, in der die Runden sie zuerst nennen; die jüngste Nennung gilt. */
  const voraussetzungen = new Map<string, string[]>();
  for (const { daten, antworten: gegeben, wiedergeoeffnet } of runden) {
    for (const e of [...(daten.baum ?? []), ...daten.entscheidungen]) voraussetzungen.set(e.id, e.voraussetzungen);
    for (const a of gegeben) {
      zuPruefen.delete(a.entscheidung);
      if ('spaeter' in a) {
        antworten.delete(a.entscheidung);
        verschoben.set(a.entscheidung, verschoben.has(a.entscheidung) ? 'offeneFrage' : 'zurueckgestellt');
      } else {
        antworten.set(a.entscheidung, { antwort: a, daten });
        verschoben.delete(a.entscheidung);
      }
      if (verschoben.get(a.entscheidung) !== 'zurueckgestellt') wiederOffen.delete(a.entscheidung);
    }
    for (const id of wiedergeoeffnet) {
      wiederOffen.add(id);
      antworten.delete(id);
      verschoben.delete(id);
      zuPruefen.delete(id);
      for (const n of nachfolger(id, voraussetzungen)) if (antworten.has(n)) zuPruefen.add(n);
    }
  }
  const als = (art: 'zurueckgestellt' | 'offeneFrage') => [...verschoben].filter(([, a]) => a === art).map(([id]) => id);
  return {
    antworten,
    wiederOffen,
    zurueckgestellt: als('zurueckgestellt'),
    offeneFragen: als('offeneFrage'),
    zuPruefen: [...voraussetzungen.keys()].filter((id) => zuPruefen.has(id)),
  };
}

/**
 * Worauf eine Entscheidung noch wartet: ihre aktiven Voraussetzungen im Baum, die nicht feststehen. Fest steht, was
 * entschieden, nicht Zu prüfen und nicht gerade `gefragt` ist, und eine Offene Frage: Sie bleibt unentschieden, das
 * Grilling geht trotzdem weiter. Gegenstandsloses hält nichts auf.
 */
export function wartetAuf(id: string, baum: BaumEintrag[], verlauf: Verlauf, gefragt: ReadonlySet<string>): BaumEintrag[] {
  const nachId = new Map(baum.map((e) => [e.id, e]));
  const steht = (v: string) =>
    (verlauf.antworten.has(v) && !verlauf.zuPruefen.includes(v) && !gefragt.has(v)) || verlauf.offeneFragen.includes(v);
  return (nachId.get(id)?.voraussetzungen ?? []).flatMap((v) => {
    const eintrag = nachId.get(v);
    return eintrag?.aktiv && !steht(v) ? [eintrag] : [];
  });
}

/**
 * Was davon zählt: Gegenstandsloses (`aktiv: false` im Baum) stellt Claude nicht. Gilt es wieder, ist es wieder Zu
 * prüfen, denn der Verlauf behält es.
 */
export function zuPruefenIn(verlauf: Verlauf, baum: BaumEintrag[]): string[] {
  const gegenstandslos = new Set(baum.filter((e) => !e.aktiv).map((e) => e.id));
  return verlauf.zuPruefen.filter((id) => !gegenstandslos.has(id));
}

/** Die gültige Antwort einer Entscheidung in Worten: der Name der gewählten Option oder der Text der eigenen Antwort. */
export function antwortInWorten(verlauf: Verlauf, id: string): string | undefined {
  const gegeben = verlauf.antworten.get(id);
  if (!gegeben) return undefined;
  const { antwort, daten } = gegeben;
  if ('eigeneAntwort' in antwort) return antwort.eigeneAntwort;
  if (!('option' in antwort)) return undefined;
  return daten.entscheidungen.find((e) => e.id === id)?.optionen.find((o) => o.key === antwort.option)?.name ?? antwort.option;
}

/**
 * Was an einer neuen Runde nicht zu dem passt, was Zu prüfen ist, in Worten für Claude: Eine Entscheidung, die Zu prüfen
 * ist, kommt erst, wenn sie bereit ist, also nichts mehr auf sie wartet (`wartetAuf`). Ihre Fragekarte markiert die alte
 * Antwort vor, sofern sie noch eine ihrer Optionen ist; mit ihr ist dann auch der Entwurf aufgelöst. `vormarkiert` gibt
 * es nur bei Zu prüfen. Die Abschluss-Runde kommt erst, wenn nichts mehr Zu prüfen ist.
 */
export function zuPruefenProbleme(daten: Rundendaten, baum: BaumEintrag[], verlauf: Verlauf): string[] {
  if (daten.abschluss) {
    const offen = zuPruefenIn(verlauf, baum);
    if (offen.length) {
      const kurz = new Map(baum.map((e) => [e.id, e.kurz]));
      const genannt = offen.map((id) => `${id} (${kurz.get(id) ?? id})`).join(', ');
      return [`Die Abschluss-Runde kommt erst, wenn nichts mehr Zu prüfen ist. Noch Zu prüfen: ${genannt}`];
    }
    return baum
      .filter((e) => e.aktiv && verlauf.wiederOffen.has(e.id))
      .map((e) => `${e.id} (${e.kurz}) wurde wieder geöffnet. Stell die Frage vor dem Abschluss erneut.`);
  }
  const gefragt = new Set(daten.entscheidungen.map((e) => e.id));
  return daten.entscheidungen.flatMap((e) => {
    if (!verlauf.zuPruefen.includes(e.id)) {
      return e.vormarkiert === undefined ? [] : [`Entscheidung ${e.id} ist nicht Zu prüfen; vormarkiert gibt es nur dort.`];
    }
    const probleme: string[] = [];
    const wartend = wartetAuf(e.id, baum, verlauf, gefragt);
    if (wartend.length) {
      probleme.push(
        `Entscheidung ${e.id} ist Zu prüfen und wartet noch auf ${wartend.map((v) => `${v.id} (${v.kurz})`).join(', ')}. ` +
          'Stell sie erst, wenn ihre Voraussetzungen wieder entschieden und selbst nicht Zu prüfen sind.',
      );
    }
    const alt = verlauf.antworten.get(e.id)?.antwort;
    const option = alt && 'option' in alt ? e.optionen.find((o) => o.key === alt.option) : undefined;
    if (option && option.key !== imEntwurf(e)) {
      probleme.push(
        `Entscheidung ${e.id} ist Zu prüfen; ihre alte Antwort ${option.key} (${option.name}) gehört in vormarkiert. ` +
          'Der Entwurf zeigt sie: Sie hat keine aenderung, die Empfehlung braucht eine.',
      );
    }
    return probleme;
  });
}

/** Alle Entscheidungen, die direkt oder über andere von `id` abhängen; ein Kreis in den Voraussetzungen endet dort. */
function nachfolger(id: string, voraussetzungen: Map<string, string[]>): Set<string> {
  const gefunden = new Set<string>();
  const offen = [id];
  for (let x; (x = offen.pop()) !== undefined; ) {
    for (const [n, vor] of voraussetzungen) {
      if (n === id || gefunden.has(n) || !vor.includes(x)) continue;
      gefunden.add(n);
      offen.push(n);
    }
  }
  return gefunden;
}
